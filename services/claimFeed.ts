// Comments and history service for the Claim Detail page. Today it is the mock.
// To use the real API: implement ClaimFeedService (latest page, older pages by cursor, new items since an id,
// and posting a comment with its files) and change the single assignment at the bottom.
import type { CommentFeedItem, FeedItem, FeedPage, NewComment } from "@/types/claimFeed";
import { mockClaimFeedService } from "@/services/claimFeed.mock";

export type FeedServiceOptions = { signal?: AbortSignal };

export interface ClaimFeedService {
  /** The newest items, oldest first, and a cursor for the items before them. */
  getLatest(claimId: string, options?: FeedServiceOptions & { limit?: number }): Promise<FeedPage>;
  /** The page of items just before `cursor` (a cursor from an earlier page). */
  getOlder(claimId: string, cursor: string, options?: FeedServiceOptions & { limit?: number }): Promise<FeedPage>;
  /** Items added after the item with id `afterId`, oldest first (for refreshing an open feed). */
  getNewer(claimId: string, afterId: string | null, options?: FeedServiceOptions): Promise<FeedItem[]>;
  /** Saves the comment (and uploads its files) and returns it as stored. */
  addComment(claimId: string, comment: NewComment, options?: FeedServiceOptions): Promise<CommentFeedItem>;
}

export const claimFeedService: ClaimFeedService = mockClaimFeedService;
