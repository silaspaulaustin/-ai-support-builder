import { describe, expect, it } from "vitest";

import { cleanText, extractFileText, htmlText } from "@/lib/knowledge/extract";
import { checkFile, FILE_TYPES } from "@/lib/knowledge/limits";
import { parseKnowledgeText } from "@/lib/knowledge/validation";

import { makeDocx, makePdf, makeZip } from "../helpers/documents";

const { pdf, docx, txt } = FILE_TYPES;

describe("extractFileText", () => {
  it("reads a PDF", async () => {
    expect(await extractFileText(makePdf("Open until 6pm"), pdf)).toBe(
      "Open until 6pm",
    );
  });

  it("explains a PDF without text (a scan)", async () => {
    await expect(extractFileText(makePdf(""), pdf)).rejects.toThrow(/scan/);
  });

  it.each([
    ["a fake PDF", Buffer.from("just text"), pdf, "isn't a valid PDF"],
    ["a damaged PDF", Buffer.from("%PDF-1.4 oops"), pdf, "couldn't be opened"],
    ["a fake Word file", Buffer.from("just text"), docx, "couldn't be opened"],
    [
      "a zip that isn't a Word file",
      makeZip("other.txt", Buffer.from("hi")),
      docx,
      "couldn't be opened",
    ],
    [
      "a cut-off Word file",
      makeDocx("<w:p/>").subarray(40),
      docx,
      "couldn't be opened",
    ],
    ["a program named .txt", Buffer.from([77, 90, 0, 0, 1]), txt, "text file"],
    ["an empty text file", Buffer.from(" \n "), txt, "No text was found"],
  ])("rejects %s", async (_name, data, type, message) => {
    await expect(extractFileText(data, type)).rejects.toThrow(message);
  });

  it("reads paragraphs, tabs, tables and entities from Word", async () => {
    const file = makeDocx(
      "<w:p><w:r><w:t>Prices &amp; hours</w:t></w:r></w:p>" +
        "<w:p><w:r><w:t>Cut</w:t><w:tab/><w:t>$30</w:t></w:r></w:p>" +
        "<w:p><w:del><w:r><w:delText>Old price</w:delText></w:r></w:del></w:p>" +
        "<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Mon</w:t></w:r></w:p></w:tc></w:tr></w:tbl>",
    );
    expect(await extractFileText(file, docx)).toBe(
      "Prices & hours\nCut $30\n\nMon",
    );
  });

  it("stops a zip bomb, even if it lies about its size", async () => {
    const bomb = makeZip(
      "word/document.xml",
      Buffer.alloc(60 * 1024 * 1024, "a"),
      10,
    );
    expect(bomb.length).toBeLessThan(100 * 1024);
    await expect(extractFileText(bomb, docx)).rejects.toThrow(
      "too large to read",
    );
  });

  it("reads older Windows and UTF-16 text files", async () => {
    expect(await extractFileText(Buffer.from("Café", "latin1"), txt)).toBe(
      "Café",
    );
    expect(
      await extractFileText(Buffer.from("\ufeffCafé", "utf16le"), txt),
    ).toBe("Café");
  });
});

describe("cleanText", () => {
  it("tidies spaces, lines and characters the database can't store", () => {
    expect(cleanText("  a \t b\r\n\r\n\r\n\r\nc\u0000\ud800 ")).toBe(
      "a b\n\nc\ufffd",
    );
  });
  it("rejects more than 500,000 characters", () => {
    expect(() => cleanText("a".repeat(500_001))).toThrow("too much text");
  });
});

describe("htmlText", () => {
  it("keeps visible text and drops scripts, styles and menus", () => {
    const page = htmlText(`<!doctype html><html><head><title> Acme
      &amp; Sons </title><style>p{}</style></head><body>
      <nav><a href="/">Home</a></nav><h1>Services</h1>
      <script>alert("x")</script>
      <p>We fix
        <b>leaks</b>.</p><ul><li>Drains<li>Taps</ul>
      <footer>Open 9&ndash;5</footer></body></html>`);
    expect(page.title).toBe("Acme & Sons");
    expect(page.text.split(/\n+/)).toEqual([
      "Services",
      "We fix leaks.",
      "- Drains",
      "- Taps",
      "Open 9–5",
    ]);
  });
  it("keeps single line breaks single", () => {
    expect(htmlText("1 Main St<br>Springfield").text).toBe(
      "1 Main St\nSpringfield",
    );
  });
  it("survives broken HTML", () => {
    expect(htmlText("<div><p>Hi<script>x").text).toBe("Hi");
  });
});

describe("checkFile", () => {
  it("accepts supported files by extension", () => {
    expect(checkFile("Price List.PDF", 10)).toEqual({
      ok: true,
      title: "Price List.PDF",
      mimeType: pdf,
    });
  });
  it.each([
    ["menu.exe", 10, "Choose a PDF"],
    ["constructor", 10, "Choose a PDF"],
    ["old.doc", 10, "save it as .docx"],
    ["a.txt", 0, "empty"],
    ["a.txt", NaN, "empty"],
    ["a.txt", 10 * 1024 * 1024 + 1, "too big"],
  ])("rejects %s (%d bytes)", (name, size, message) => {
    const result = checkFile(name, size);
    expect(result.ok ? "" : result.error).toContain(message);
  });
});

describe("parseKnowledgeText", () => {
  const form = (title: string, content: string) => {
    const data = new FormData();
    data.set("title", title);
    data.set("content", content);
    return data;
  };
  it("cleans valid input", () => {
    expect(
      parseKnowledgeText("faq", form(" Do you\n deliver? ", "Yes.\r\nDaily.")),
    ).toEqual({
      ok: true,
      title: "Do you deliver?",
      content: "Yes.\nDaily.",
    });
  });
  it("names each missing field", () => {
    expect(parseKnowledgeText("faq", new FormData())).toEqual({
      ok: false,
      fieldErrors: {
        title: "Enter the question.",
        content: "Enter the answer.",
      },
    });
  });
  it("limits the length", () => {
    expect(parseKnowledgeText("text", form("a", "x".repeat(20_001))).ok).toBe(
      false,
    );
  });
});
