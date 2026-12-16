import { MAX_FILES_PER_UPLOAD } from "@/services/files";

// Files that can be attached to a comment: PDF, JPG/JPEG, PNG, Word and Excel.
export const COMMENT_FILE_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".doc", ".docx", ".xls", ".xlsx"];
export const COMMENT_FILE_ACCEPT = COMMENT_FILE_EXTENSIONS.join(",");
export const COMMENT_MAX_FILES = MAX_FILES_PER_UPLOAD;
export const COMMENT_MAX_FILE_BYTES = 10 * 1024 * 1024;

export type FileKind = "image" | "pdf" | "excel" | "word" | "file";

const extensionOf = (fileName: string) => {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot).toLowerCase();
};

export function fileKind(fileName: string): FileKind {
  const ext = extensionOf(fileName);
  if ([".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)) return "image";
  if (ext === ".pdf") return "pdf";
  if ([".xls", ".xlsx", ".csv"].includes(ext)) return "excel";
  if ([".doc", ".docx"].includes(ext)) return "word";
  return "file";
}

export type FileCheck = { accepted: File[]; errors: string[] };

/**
 * Checks files chosen for a comment. Good files are accepted and bad ones are reported by name, so one bad file
 * never throws away the rest. `current` is what is already attached (duplicates are skipped, the count is limited).
 */
export function checkCommentFiles(chosen: File[], current: File[] = []): FileCheck {
  const accepted: File[] = [];
  const errors: string[] = [];
  const same = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
  for (const file of chosen) {
    if (!COMMENT_FILE_EXTENSIONS.includes(extensionOf(file.name))) {
      errors.push(`${file.name}: this file type is not supported. Use PDF, JPG, PNG, Word or Excel files.`);
    } else if (file.size > COMMENT_MAX_FILE_BYTES) {
      errors.push(`${file.name}: the file is larger than ${COMMENT_MAX_FILE_BYTES / (1024 * 1024)} MB.`);
    } else if (file.size === 0) {
      errors.push(`${file.name}: the file is empty.`);
    } else if ([...current, ...accepted].some((f) => same(f, file))) {
      // already attached: skip without an error
    } else if (current.length + accepted.length >= COMMENT_MAX_FILES) {
      errors.push(`${file.name}: a comment can have at most ${COMMENT_MAX_FILES} files.`);
    } else {
      accepted.push(file);
    }
  }
  return { accepted, errors };
}

/** Send is possible with text or with at least one file, and never while a comment is being sent. */
export const canSendComment = (o: { text: string; fileCount: number; sending: boolean; disabled?: boolean }) =>
  !o.sending && !o.disabled && (o.text.trim() !== "" || o.fileCount > 0);

/**
 * What a key press in the comment box does. With a keyboard, Enter sends and Shift+Enter adds a line. On a touch screen
 * (`enterSends: false`) Enter always adds a line and the Send button sends, since there is no Shift key to hand.
 * Enter inside an IME composition is left alone.
 */
export function commentKeyAction(event: { key: string; shiftKey: boolean; isComposing?: boolean; enterSends?: boolean }): "send" | "newline" | "none" {
  if (event.key !== "Enter" || event.isComposing) return "none";
  if (event.enterSends === false) return "newline";
  return event.shiftKey ? "newline" : "send";
}
