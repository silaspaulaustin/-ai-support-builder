/**
 * Web page reader, against a small web server on this computer. `lookup` is
 * replaced so the made-up name site.test reaches that server; the real
 * address check is tested separately below.
 */
import http from "node:http";
import type { AddressInfo, LookupFunction } from "node:net";
import { gzipSync } from "node:zlib";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  fetchPage,
  isPublicAddress,
  publicOnlyLookup,
} from "@/lib/knowledge/fetch-page";

const PAGE = "<title>Acme</title><p>We fix leaks.</p>";
const html = { "content-type": "text/html; charset=utf-8" };

let base = "";
const server = http.createServer((req, res) => {
  const path = req.url ?? "";
  const send = (status: number, headers: object, body: string | Buffer = "") =>
    res.writeHead(status, { ...headers }).end(body);
  if (path === "/ok") send(200, html, PAGE);
  else if (path === "/gzip")
    send(200, { ...html, "content-encoding": "gzip" }, gzipSync(PAGE));
  else if (path === "/gzip-bomb")
    send(
      200,
      { ...html, "content-encoding": "gzip" },
      gzipSync(Buffer.alloc(20 * 1024 * 1024)),
    );
  else if (path === "/big") send(200, html, "a".repeat(6 * 1024 * 1024));
  else if (path === "/latin1")
    send(
      200,
      { "content-type": "text/html" },
      Buffer.from('<meta charset="iso-8859-1"><p>Café</p>', "latin1"),
    );
  else if (path === "/text")
    send(200, { "content-type": "text/plain" }, "1 < 2\nTwo");
  else if (path === "/pdf")
    send(200, { "content-type": "application/pdf" }, "%PDF");
  else if (path === "/empty") send(200, html, "<script>app()</script>");
  else if (path === "/redirect") send(302, { location: "/ok" });
  else if (path === "/loop") send(302, { location: "/loop" });
  else if (path === "/to-ip")
    send(302, { location: "http://169.254.169.254/latest/meta-data" });
  else if (path === "/to-file") send(302, { location: "file:///etc/passwd" });
  else if (path === "/forbidden") send(403, html, "no");
  else if (path !== "/slow") send(404, html, "missing");
});

const toThisComputer: LookupFunction = (_host, options, callback) => {
  if (options.all) callback(null, [{ address: "127.0.0.1", family: 4 }]);
  else callback(null, "127.0.0.1", 4);
};
const read = (path: string, timeoutMs = 5_000) =>
  fetchPage(base + path, {
    lookup: toThisComputer,
    allowAnyPort: true,
    timeoutMs,
  });

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://site.test:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
});

describe("fetchPage", () => {
  it.each(["/ok", "/gzip", "/redirect"])("reads %s", async (path) => {
    expect(await read(path)).toEqual({ title: "Acme", text: "We fix leaks." });
  });

  it("uses the page's own character set", async () => {
    expect((await read("/latin1")).text).toBe("Café");
  });

  it("reads plain text, titled by its address", async () => {
    expect(await read("/text")).toEqual({
      title: "site.test/text",
      text: "1 < 2\nTwo",
    });
  });

  it.each([
    ["/missing", "wasn't found"],
    ["/forbidden", "doesn't allow"],
    ["/pdf", "isn't a web page"],
    ["/empty", "No text was found"],
    ["/big", "too big"],
    ["/gzip-bomb", "too big"],
    ["/loop", "couldn't be reached"],
    ["/to-ip", "isn't a public web page"],
    ["/to-file", "isn't a public web page"],
  ])("explains why %s can't be read", async (path, message) => {
    await expect(read(path)).rejects.toThrow(message);
  });

  it("gives up on a website that never answers", async () => {
    await expect(read("/slow", 300)).rejects.toThrow("took too long");
  });
});

describe("protection against private addresses (SSRF)", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "::",
    "fc00::1",
    "fe80::1",
    "::ffff:10.0.0.1",
    "64:ff9b::a00:1",
    "not an address",
  ])("treats %s as not public", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(["93.184.215.14", "2606:4700::1111"])(
    "treats %s as public",
    (address) => {
      expect(isPublicAddress(address)).toBe(true);
    },
  );

  it.each([
    "http://127.0.0.1/",
    "http://2130706433/",
    "http://0x7f.1/",
    "http://[::1]/",
    "http://localhost/",
    "https://example.com:8443/",
    "ftp://example.com/",
    "http://user:pass@example.com/",
  ])("refuses %s before connecting", async (address) => {
    await expect(fetchPage(address)).rejects.toThrow("isn't a public web page");
  });

  it.each([true, false])(
    "refuses a name that resolves to a private address (all: %s)",
    async (all) => {
      const error = await new Promise((resolve) =>
        publicOnlyLookup("localhost", { all }, resolve),
      );
      expect(error).toBeInstanceOf(Error);
      // Our refusal, not a failed lookup.
      expect((error as NodeJS.ErrnoException).code).toBeUndefined();
    },
  );
});
