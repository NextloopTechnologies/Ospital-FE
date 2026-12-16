// The comment being written, kept per claim outside the comment box. Switching to another tab removes the box from
// the page, but the text and the chosen files are still here when the user comes back (until the page is reloaded or
// the user logs out).
//
// When Send is pressed the comment is taken out of the draft at once and held by the send. If the send works, that is
// all. If it fails, the comment is put back in front of anything written meanwhile. The text is never cut or compared,
// so there is no guess about what was sent, and a box that is opened during a send does not show the comment twice.

export type CommentDraft = { text: string; files: File[] };

type Listener = (draft: CommentDraft) => void;

const drafts = new Map<string, CommentDraft>();
const listeners = new Map<string, Set<Listener>>();

const empty = (): CommentDraft => ({ text: "", files: [] });
const copy = (draft: CommentDraft): CommentDraft => ({ text: draft.text, files: [...draft.files] });

export const getCommentDraft = (claimId: string): CommentDraft => {
  const draft = drafts.get(claimId);
  return draft ? copy(draft) : empty();
};

/** Keeps what is in the box; an empty box is forgotten. Does not notify: it is the box itself that calls this. */
export function saveCommentDraft(claimId: string, draft: CommentDraft) {
  if (draft.text === "" && draft.files.length === 0) drafts.delete(claimId);
  else drafts.set(claimId, copy(draft));
}

/** The box shows a draft that was changed from outside (a send started, a send failed, the user logged out). */
export function subscribeCommentDraft(claimId: string, listener: Listener): () => void {
  const set = listeners.get(claimId) ?? new Set<Listener>();
  set.add(listener);
  listeners.set(claimId, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(claimId);
  };
}

const notify = (claimId: string) => {
  const draft = getCommentDraft(claimId);
  listeners.get(claimId)?.forEach((listener) => listener(copy(draft)));
};

/**
 * Send was pressed: the comment (what the box holds now) leaves the draft, so the box is empty and ready for the next
 * comment, also when the user switches tabs and comes back while the comment is being sent.
 */
export function takeCommentForSend(claimId: string, current: CommentDraft): CommentDraft {
  const sent = copy(current);
  drafts.delete(claimId);
  notify(claimId);
  return sent;
}

/** The send failed: the comment comes back, in front of anything written since, and nothing is lost. */
export function restoreCommentAfterFailedSend(claimId: string, sent: CommentDraft) {
  const meanwhile = getCommentDraft(claimId);
  const text = sent.text !== "" && meanwhile.text !== "" ? `${sent.text}\n${meanwhile.text}` : sent.text || meanwhile.text;
  saveCommentDraft(claimId, { text, files: [...sent.files, ...meanwhile.files] });
  notify(claimId);
}

/** Logout: nobody may see what the previous person was writing. */
export function clearAllCommentDrafts() {
  const ids = [...listeners.keys()];
  drafts.clear();
  ids.forEach(notify);
}
