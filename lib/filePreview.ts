import { getFileIconType } from "@/lib/utils";
import { isMissing } from "@/lib/format";

/** How a stored file opens: images in the preview window, other files in a new tab, nothing when there is no link. */
export function fileOpenMode(file: { fileName: string; url?: string | null }): "image" | "tab" | "unavailable" {
  if (isMissing(file.url)) return "unavailable";
  return getFileIconType(file.fileName) === "image" ? "image" : "tab";
}
