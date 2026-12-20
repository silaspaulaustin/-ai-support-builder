/**
 * Limits and file types for the knowledge base. Shared by the browser (early,
 * friendly errors) and the server. The database and the storage bucket
 * enforce the same limits (see the knowledge_sources migration).
 */

export const FILE_MAX_BYTES = 10 * 1024 * 1024;
export const TITLE_MAX = 300;
/** Text the owner types in by hand. */
export const TYPED_TEXT_MAX = 20_000;
/** Text read from one file or web page. */
export const CONTENT_MAX = 500_000;

export const FILE_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
} as const;

/** For <input type="file" accept>. */
export const FILE_ACCEPT = Object.keys(FILE_TYPES)
  .map((extension) => `.${extension}`)
  .join(",");

export type FileCheck =
  { ok: true; title: string; mimeType: string } | { ok: false; error: string };

/**
 * Checks a file's name and size. The type comes from the extension because
 * browsers report it unreliably; the contents are verified when the file is
 * read (see extract.ts).
 */
export function checkFile(name: string, size: number): FileCheck {
  const title = name
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(-TITLE_MAX);
  const extension = /\.([a-z]+)$/i.exec(title)?.[1]?.toLowerCase() ?? "";
  const mimeType = new Map<string, string>(Object.entries(FILE_TYPES)).get(
    extension,
  );
  if (!mimeType) {
    return {
      ok: false,
      error:
        extension === "doc"
          ? "Older Word files (.doc) can't be read. Open the file in Word, save it as .docx and try again."
          : "Choose a PDF, Word (.docx) or text (.txt) file.",
    };
  }
  if (!Number.isInteger(size) || size <= 0) {
    return { ok: false, error: "This file is empty." };
  }
  if (size > FILE_MAX_BYTES) {
    return { ok: false, error: "This file is too big. The limit is 10 MB." };
  }
  return { ok: true, title, mimeType };
}
