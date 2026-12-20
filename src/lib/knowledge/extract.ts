import "server-only";

import { inflateRawSync } from "node:zlib";

import { Parser } from "htmlparser2";
import { extractText, getDocumentProxy } from "unpdf";

import { ReadError } from "./errors";
import { CONTENT_MAX, FILE_TYPES } from "./limits";

/**
 * Turns uploaded files and web pages into plain text.
 *
 * Everything here is untrusted input. Files are identified by their contents,
 * not their name, and every step that expands data has a limit.
 */

const PDF_MAX_PAGES = 500;
/** Word stores its text as compressed XML; this caps it once unpacked. */
const DOCX_XML_MAX_BYTES = 30 * 1024 * 1024;

/** Tidies whitespace and enforces the length limit. */
export function cleanText(raw: string): string {
  const text = raw
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    // Control characters, incl. NUL (which Postgres can't store).
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\ufeff]/g, "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    // Half of a broken emoji can't be stored either.
    .toWellFormed()
    .trim();
  // Postgres counts characters, not UTF-16 units, so this is never too lax.
  if (text.length > CONTENT_MAX) {
    throw new ReadError(
      "This has too much text to read at once. Split it into smaller parts and add them separately.",
    );
  }
  return text;
}

export async function extractFileText(
  data: Uint8Array,
  mimeType: string,
): Promise<string> {
  let text: string;
  if (mimeType === FILE_TYPES.pdf) text = await pdfText(data);
  else if (mimeType === FILE_TYPES.docx) text = docxText(data);
  else text = plainText(data);

  const cleaned = cleanText(text);
  if (!cleaned) {
    throw new ReadError(
      mimeType === FILE_TYPES.pdf
        ? "No text was found. This PDF may be a scan or only contain pictures. Try a version with text you can select, or type the information in."
        : "No text was found in this file.",
    );
  }
  return cleaned;
}

async function pdfText(data: Uint8Array): Promise<string> {
  const header = Buffer.from(data.subarray(0, 1024)).toString("latin1");
  if (!header.includes("%PDF-")) {
    throw new ReadError("This file isn't a valid PDF.");
  }
  let pdf;
  try {
    // PDF.js takes ownership of the bytes it's given, so pass a copy.
    pdf = await getDocumentProxy(new Uint8Array(data));
  } catch (error) {
    throw new ReadError(
      error instanceof Error && error.name === "PasswordException"
        ? "This PDF is password protected. Remove the password and upload it again."
        : "This PDF couldn't be opened. It may be damaged.",
    );
  }
  try {
    if (pdf.numPages > PDF_MAX_PAGES) {
      throw new ReadError(
        `This PDF has more than ${PDF_MAX_PAGES} pages. Split it into smaller files.`,
      );
    }
    const { text } = await extractText(pdf, { mergePages: false });
    return text.join("\n\n");
  } finally {
    await pdf.loadingTask.destroy();
  }
}

function plainText(data: Uint8Array): string {
  const text = decode(data);
  if (text.includes("\u0000")) {
    throw new ReadError("This doesn't look like a text file.");
  }
  return text;
}

/** Decodes text, using a byte order mark or `charset` if there is one. */
export function decode(data: Uint8Array, charset?: string | null): string {
  if (data[0] === 0xff && data[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(data);
  }
  if (data[0] === 0xfe && data[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(data);
  }
  if (charset) {
    try {
      return new TextDecoder(charset).decode(data);
    } catch {
      // Unknown charset name: guess below.
    }
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    // Not UTF-8: the usual encoding of older Windows files.
    return new TextDecoder("windows-1252").decode(data);
  }
}

/**
 * Reads one entry of a zip file (a .docx is a zip), unpacking at most
 * `maxBytes`. The popular zip libraries unpack without a limit, so a small
 * malicious file could use up all the server's memory.
 */
function readZipEntry(
  data: Uint8Array,
  entryName: string,
  maxBytes: number,
): Buffer | null {
  const zip = Buffer.from(data.buffer, data.byteOffset, data.byteLength);

  // The directory's position is stored near the end of the file.
  const end = zip.lastIndexOf(Buffer.from("PK\u0005\u0006", "latin1"));
  if (end < 0) return null;
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);

  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) return null;
    const method = zip.readUInt16LE(at + 10);
    const compressedSize = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);

    if (name === entryName) {
      const local = zip.readUInt32LE(at + 42);
      const start =
        local +
        30 +
        zip.readUInt16LE(local + 26) +
        zip.readUInt16LE(local + 28);
      const body = zip.subarray(start, start + compressedSize);
      if (method === 0) return body;
      if (method !== 8) return null;
      return inflateRawSync(body, { maxOutputLength: maxBytes });
    }
    at +=
      46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return null;
}

function docxText(data: Uint8Array): string {
  let xml: Buffer | null;
  try {
    xml = readZipEntry(data, "word/document.xml", DOCX_XML_MAX_BYTES);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE") {
      throw new ReadError(
        "This Word file is too large to read. Split it into smaller files.",
      );
    }
    xml = null;
  }
  if (!xml) {
    throw new ReadError(
      "This Word file couldn't be opened. It may be damaged or password protected.",
    );
  }

  let out = "";
  let inText = false;
  const parser = new Parser(
    {
      onopentagname(name) {
        if (name === "w:t") inText = true;
        else if (name === "w:tab") out += " ";
        else if (name === "w:br" || name === "w:cr") out += "\n";
      },
      ontext(text) {
        // Only w:t holds visible text (not deleted text or field codes).
        if (inText) out += text;
      },
      onclosetag(name) {
        if (name === "w:t") inText = false;
        else if (name === "w:p") out += "\n";
        else if (name === "w:tr") out += "\n";
      },
    },
    { xmlMode: true, decodeEntities: true },
  );
  parser.end(xml.toString("utf8"));
  return out;
}

const SKIPPED_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "template",
  "svg",
  "iframe",
  "nav",
  "form",
  "button",
  "select",
]);
const BLOCK_TAGS = new Set(
  "address article aside blockquote body br dd details div dl dt figcaption figure footer h1 h2 h3 h4 h5 h6 header hr li main ol p pre section summary table tr ul".split(
    " ",
  ),
);

/** Reads the title and visible text of a web page. Menus are left out. */
export function htmlText(html: string): { title: string; text: string } {
  let title = "";
  let text = "";
  let inTitle = false;
  // Depth inside skipped tags. Text is kept only when it is 0.
  let skipped = 0;

  const parser = new Parser(
    {
      onopentagname(name) {
        if (name === "title" && !title) inTitle = true;
        if (SKIPPED_TAGS.has(name)) skipped++;
        if (BLOCK_TAGS.has(name)) text += "\n";
        if (name === "li") text += "- ";
        if (name === "td" || name === "th") text += " ";
      },
      ontext(chunk) {
        if (skipped > 0) return;
        if (inTitle) title += chunk;
        // Line breaks in HTML source are just spaces.
        else text += chunk.replace(/\s+/g, " ");
      },
      onclosetag(name) {
        if (name === "title") inTitle = false;
        if (SKIPPED_TAGS.has(name) && skipped > 0) skipped--;
        // <br> has no content, so it only counts once (when it opens).
        if (BLOCK_TAGS.has(name) && name !== "br") text += "\n";
      },
    },
    { decodeEntities: true },
  );
  parser.end(html);
  return {
    title: title.replace(/\s+/g, " ").trim(),
    text: cleanText(text),
  };
}
