// Comments and history feed of a claim: one list that holds both system events and comments.
// Components render by `type`, so new kinds of items can be added without changing the feed itself.

export type FeedAttachment = {
  id: string;
  fileName: string;
  /** link to open the file; sample attachments have none */
  url?: string | null;
};

/** Who wrote a comment. The current user's own comments are marked with `isCurrentUser`, not by role. */
export type CommentSenderRole = "hospital" | "claims_team" | "assistant";

type FeedItemBase = {
  id: string;
  /** ISO date-time */
  createdAt: string;
};

/** Read-only line about something that happened to the claim. Shown as "sender · eventDescription · channel". */
export type HistoryFeedItem = FeedItemBase & {
  type: "history";
  /** who did it, e.g. "Claims team" or "Hemant R. (HD)" */
  sender: { name: string };
  /** e.g. "Status: Rejected via Web" or "Case opened via Hospital desk" */
  eventDescription: string;
  /** e.g. "Web"; null when the description already says it */
  channel: string | null;
};

export type CommentFeedItem = FeedItemBase & {
  type: "comment";
  sender: { name: string; role: CommentSenderRole };
  message: string;
  attachments: FeedAttachment[];
  /** true for comments written by the signed-in user (shown on the right) */
  isCurrentUser: boolean;
};

export type FeedItem = HistoryFeedItem | CommentFeedItem;

/** One page of the feed, oldest first. `nextCursor` points at older items; null when there are none. */
export type FeedPage = {
  items: FeedItem[];
  nextCursor: string | null;
};

export type NewComment = {
  message: string;
  /** the files chosen by the user */
  attachments: File[];
};
