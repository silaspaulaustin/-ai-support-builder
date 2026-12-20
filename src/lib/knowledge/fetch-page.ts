import "server-only";

import { lookup as dnsLookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";

import ipaddr from "ipaddr.js";

import { normalizeWebsiteUrl } from "@/lib/org/validation";

import { ReadError } from "./errors";
import { cleanText, decode, htmlText } from "./extract";
import { TITLE_MAX } from "./limits";

/**
 * Downloads one public web page on behalf of a business owner.
 *
 * The danger is "server-side request forgery" (SSRF): someone enters an
 * address that makes OUR server connect to a private system, such as a cloud
 * provider's internal settings service. Defences:
 *   1. Only http/https on the standard ports, real domain names, no raw IPs.
 *   2. The domain's IP address is checked as part of connecting, so the
 *      address that was checked is the one that's used. (Checking first and
 *      connecting later lets an attacker change the domain in between.)
 *   3. Redirects are followed by hand, with every check repeated each time.
 *   4. Limits on time, size and number of redirects.
 */

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 20_000;

const UNREACHABLE =
  "This page couldn't be reached. Check the address and try again.";

class PrivateAddressError extends Error {}

/** True only for ordinary public internet addresses. */
export function isPublicAddress(address: string): boolean {
  // "unicast" excludes private, loopback, link-local, carrier NAT, and IPv6
  // forms that wrap an IPv4 address.
  return ipaddr.isValid(address) && ipaddr.parse(address).range() === "unicast";
}

/** Resolves a name like the system does, but refuses private addresses. */
export const publicOnlyLookup: LookupFunction = (
  hostname,
  options,
  callback,
) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    const first = addresses[0];
    // Refuse if ANY address is private, not only the first.
    if (!first || !addresses.every((a) => isPublicAddress(a.address))) {
      return callback(new PrivateAddressError(), "", 0);
    }
    if (options.all) callback(null, addresses);
    else callback(null, first.address, first.family);
  });
};

/** Replaced only in tests, which need to reach a server on this computer. */
export type FetchOptions = {
  lookup?: LookupFunction;
  allowAnyPort?: boolean;
  timeoutMs?: number;
};

function checkUrl(input: string, allowAnyPort: boolean): URL {
  const normalized = normalizeWebsiteUrl(input);
  const url = normalized ? new URL(normalized) : null;
  // `port` is empty for the standard ports (80 and 443).
  if (!url || (url.port !== "" && !allowAnyPort)) {
    throw new ReadError("This isn't a public web page address.");
  }
  return url;
}

type PageResponse = {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
};

function request(
  url: URL,
  lookup: LookupFunction,
  signal: AbortSignal,
): Promise<PageResponse> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(
      url,
      {
        lookup,
        signal,
        // A fresh connection each time, so one that skipped our address
        // check can never be reused.
        agent: false,
        headers: {
          "User-Agent": "SupportBuilderBot/1.0",
          Accept: "text/html, text/plain;q=0.9",
          "Accept-Encoding": "gzip, br",
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            res.destroy(new ReadError("This page is too big to read."));
          } else {
            chunks.push(chunk);
          }
        });
        res.on("error", reject);
        res.on("end", () =>
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    req.on("error", reject);
  });
}

function decompress(body: Buffer, encoding: string | undefined): Buffer {
  const limit = { maxOutputLength: MAX_BYTES };
  try {
    switch (encoding?.trim().toLowerCase()) {
      case undefined:
      case "":
      case "identity":
        return body;
      case "gzip":
      case "x-gzip":
        return gunzipSync(body, limit);
      case "br":
        return brotliDecompressSync(body, limit);
      case "deflate":
        return inflateSync(body, limit);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE") {
      throw new ReadError("This page is too big to read.");
    }
  }
  throw new ReadError("This page couldn't be read.");
}

function statusMessage(status: number): string {
  if (status === 404 || status === 410) {
    return "This page wasn't found. Check the address.";
  }
  if (status === 401 || status === 403 || status === 429) {
    return "This website doesn't allow the page to be read automatically. Copy the text and add it as a text instead.";
  }
  return `The website returned an error (${status}). Try again later.`;
}

export async function fetchPage(
  address: string,
  options: FetchOptions = {},
): Promise<{ title: string; text: string }> {
  const {
    lookup = publicOnlyLookup,
    allowAnyPort = false,
    timeoutMs = TIMEOUT_MS,
  } = options;
  // One deadline for everything, redirects included.
  const signal = AbortSignal.timeout(timeoutMs);

  let url = checkUrl(address, allowAnyPort);
  let response: PageResponse;
  for (let redirects = 0; ; redirects++) {
    try {
      response = await request(url, lookup, signal);
    } catch (error) {
      if (error instanceof ReadError) throw error;
      if (error instanceof PrivateAddressError) {
        throw new ReadError("This isn't a public web page address.");
      }
      if (signal.aborted) {
        throw new ReadError("This website took too long to answer. Try again.");
      }
      throw new ReadError(UNREACHABLE);
    }
    const { location } = response.headers;
    if (response.status < 300 || response.status >= 400 || !location) break;
    if (redirects >= MAX_REDIRECTS) throw new ReadError(UNREACHABLE);
    if (!URL.canParse(location, url)) throw new ReadError(UNREACHABLE);
    url = checkUrl(new URL(location, url).href, allowAnyPort);
  }

  if (response.status !== 200) {
    throw new ReadError(statusMessage(response.status));
  }

  const contentType = response.headers["content-type"] ?? "";
  const mimeType = contentType.split(";")[0]?.trim().toLowerCase();
  const isHtml =
    mimeType === "text/html" || mimeType === "application/xhtml+xml";
  if (!isHtml && mimeType !== "text/plain") {
    throw new ReadError(
      "This address isn't a web page. If it's a document, download it and upload the file instead.",
    );
  }

  const body = decompress(response.body, response.headers["content-encoding"]);
  const charset =
    /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1] ??
    // Declared inside the page, which must be near the start.
    (isHtml
      ? /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(
          body.toString("latin1", 0, 2048),
        )?.[1]
      : undefined);
  const source = decode(body, charset);
  const page = isHtml
    ? htmlText(source)
    : { title: "", text: cleanText(source) };
  if (!page.text) {
    throw new ReadError(
      "No text was found on this page. Some websites only show their text in a browser. Copy the text and add it as a text instead.",
    );
  }
  return {
    title: (page.title || `${url.hostname}${url.pathname}`).slice(0, TITLE_MAX),
    text: page.text,
  };
}
