// The comment being written, kept per claim outside the comment box. Switching to another tab removes the box from
// the page, but the text and the chosen files are still here when the user comes back (until the page is reloaded).

export type CommentDraft = { text: string; files: File[] };

const drafts = new Map<string, CommentDraft>();

export const getCommentDraft = (claimId: string): CommentDraft => {
  const draft = drafts.get(claimId);
  return draft ? { text: draft.text, files: [...draft.files] } : { text: "", files: [] };
};

/** Keeps the draft; an empty one is forgotten. */
export function saveCommentDraft(claimId: string, draft: CommentDraft) {
  if (draft.text === "" && draft.files.length === 0) drafts.delete(claimId);
  else drafts.set(claimId, { text: draft.text, files: [...draft.files] });
}

/**
 * What stays in the box after a comment was sent. The sent text goes; anything typed after Send was pressed stays.
 * If the user added to the end of the sent text, only the addition remains; otherwise the box is left as it is.
 */
export function textAfterSend(current: string, sent: string): string {
  if (current === sent) return "";
  if (sent !== "" && current.startsWith(sent)) return current.slice(sent.length).replace(/^\s+/, "");
  return current;
}

/** The files that were sent are removed; files added after Send was pressed stay. */
export const filesAfterSend = (current: File[], sent: File[]): File[] => current.filter((file) => !sent.includes(file));
