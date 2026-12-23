import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { NOT_SET, formatHistoryTime } from "@/lib/format";
import {
  FEED_PAGE_SIZE,
  anchoredScrollTop,
  buildFeedRows,
  formatFeedTime,
  initialsOf,
  isNearBottom,
  mergeFeed,
  needsMoreToFill,
  shouldLoadOlder,
  sortFeed,
} from "@/lib/feed";
import { canSendComment, checkCommentFiles, commentKeyAction, fileKind } from "@/lib/commentAttachments";
import {
  clearAllCommentDrafts,
  getCommentDraft,
  restoreCommentAfterFailedSend,
  saveCommentDraft,
  subscribeCommentDraft,
  takeCommentForSend,
} from "@/lib/commentDraft";
import { logout } from "@/services/auth";
import { pushMockFeedItem } from "@/services/claimFeed.mock";
import { fileOpenMode } from "@/lib/filePreview";
import { buildDemoFeed } from "@/mocks/claimFeed";
import { claimFeedService } from "@/services/claimFeed";
import { CommentBubble, DateSeparator, FeedList, FileChip, HistoryBar } from "@/components/claim-detail/ClaimFeedItems";
import ClaimHistoryTab, { EMPTY_FEED_MESSAGE } from "@/components/claim-detail/ClaimHistoryTab";
import CommentComposer, { COMMENT_PLACEHOLDER } from "@/components/claim-detail/CommentComposer";
import ClaimDetailPage, { HISTORY_TAB } from "@/components/claim-detail/ClaimDetailPage";
import { speechErrorMessage, UNSUPPORTED_SPEECH_MESSAGE } from "@/components/claim-chat/useSpeechRecognition";
import type { CommentFeedItem, FeedItem, HistoryFeedItem } from "@/types/claimFeed";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

const file = (name: string, size = 1000) => new File([new Uint8Array(size)], name, { lastModified: 1 });
const history = (id: string, at: string, over: Partial<HistoryFeedItem> = {}): HistoryFeedItem => ({
  id, type: "history", createdAt: at, sender: { name: "Claims team" }, eventDescription: "Status: Rejected via Web", channel: null, ...over,
});
const comment = (id: string, at: string, over: Partial<CommentFeedItem> = {}): CommentFeedItem => ({
  id, type: "comment", createdAt: at, sender: { name: "Asha Verma", role: "claims_team" }, message: "Hello", attachments: [], isCurrentUser: false, ...over,
});

describe("time formats", () => {
  it("formats the date and time as DD-Mon-YYYY hh:mm AM/PM", () => {
    assert.equal(formatHistoryTime("2026-10-24T22:00:00"), "24-Oct-2026 10:00 PM");
    assert.equal(formatHistoryTime("2026-10-24T00:05:00"), "24-Oct-2026 12:05 AM");
    assert.equal(formatHistoryTime(null), NOT_SET);
  });
  it("formats the time of day for a comment", () => {
    assert.equal(formatFeedTime("2026-10-24T22:02:00"), "10:02 PM");
    assert.equal(formatFeedTime("nope"), "");
  });
  it("makes initials from a name, ignoring brackets", () => {
    assert.equal(initialsOf("Hemant R. (HD)"), "HR");
    assert.equal(initialsOf("Asha Verma"), "AV");
    assert.equal(initialsOf("Assistant"), "A");
    assert.equal(initialsOf(""), "?");
  });
});

describe("order and merging", () => {
  it("shows the oldest first and keeps the order of equal times", () => {
    const sorted = sortFeed([history("b", "2026-10-24T10:00:00"), history("a", "2026-10-23T10:00:00"), history("c", "2026-10-24T10:00:00")]);
    assert.deepEqual(sorted.map((i) => i.id), ["a", "b", "c"]);
  });
  it("puts an item with an unusable time last", () => {
    assert.deepEqual(sortFeed([history("x", "bad"), history("y", "2026-10-24T10:00:00")]).map((i) => i.id), ["y", "x"]);
  });
  it("never shows the same item twice when a page is merged", () => {
    const a = comment("1", "2026-10-24T10:00:00");
    const merged = mergeFeed([a], [a, comment("2", "2026-10-24T11:00:00")]);
    assert.deepEqual(merged.map((i) => i.id), ["1", "2"]);
  });
  it("puts older items before the ones already shown", () => {
    const merged = mergeFeed([comment("3", "2026-10-25T10:00:00")], [comment("1", "2026-10-23T10:00:00"), comment("2", "2026-10-24T10:00:00")]);
    assert.deepEqual(merged.map((i) => i.id), ["1", "2", "3"]);
  });
});

describe("date and time separators", () => {
  it("starts with the date of the first item, and adds one when the day changes", () => {
    const rows = buildFeedRows([comment("1", "2026-10-24T22:00:00"), comment("2", "2026-10-25T09:00:00")]);
    assert.deepEqual(rows.map((r) => r.kind), ["separator", "item", "separator", "item"]);
    const first = rows[0];
    assert.ok(first.kind === "separator");
    assert.equal(first.date, "24-Oct-2026");
    assert.equal(first.time, "10:00 PM");
    const second = rows[2];
    assert.ok(second.kind === "separator");
    assert.equal(second.date, "25-Oct-2026");
    assert.equal(second.time, "09:00 AM");
  });
  it("shows the date for a claim handled in a single day", () => {
    const rows = buildFeedRows([comment("1", "2026-10-24T09:00:00"), history("2", "2026-10-24T09:20:00")]);
    assert.deepEqual(rows.map((r) => r.kind), ["separator", "item", "item"]);
  });
  it("adds one after a gap of more than an hour on the same day", () => {
    const rows = buildFeedRows([comment("1", "2026-10-24T09:00:00"), comment("2", "2026-10-24T10:30:00")]);
    assert.deepEqual(rows.map((r) => r.kind), ["separator", "item", "separator", "item"]);
  });
  it("does not repeat a separator for items close together", () => {
    const rows = buildFeedRows([comment("1", "2026-10-24T09:00:00"), history("2", "2026-10-24T09:20:00"), comment("3", "2026-10-24T09:50:00")]);
    assert.equal(rows.filter((r) => r.kind === "separator").length, 1);
  });
  it("adds no separator for an item whose time cannot be read", () => {
    assert.deepEqual(buildFeedRows([comment("1", "bad")]).map((r) => r.kind), ["item"]);
  });
  it("shows a history line's own time", () => {
    const out = render(h(HistoryBar, { item: history("1", "2026-10-24T22:30:00") }));
    assert.match(out, /<time dateTime="2026-10-24T22:30:00" class="text-muted-foreground"> · 10:30 PM<\/time>/);
  });
  it("gives the demo feed several separators across days", () => {
    const rows = buildFeedRows(sortFeed(buildDemoFeed()));
    assert.ok(rows.filter((r) => r.kind === "separator").length >= 5);
  });
  it("renders the date in bold with the time after it", () => {
    assert.match(render(h(DateSeparator, { date: "24-Oct-2026", time: "10:00 PM" })), /<strong class="font-semibold text-foreground">24-Oct-2026<\/strong> 10:00 PM/);
  });
});

describe("feed items", () => {
  it("shows a history line as who, what happened and channel", () => {
    const out = render(h(HistoryBar, { item: history("1", "2026-10-24T10:00:00", { sender: { name: "Hemant R. (HD)" }, eventDescription: "Case opened via Hospital desk", channel: "Web" }) }));
    assert.match(out, /<strong class="font-semibold">Hemant R\. \(HD\)<\/strong> · Case opened via Hospital desk · Web/);
    assert.match(out, /bg-neutral-bg/);
    assert.match(out, /text-center/);
    assert.doesNotMatch(out, /<button/); // read-only
  });
  it("leaves out the channel when there is none", () => {
    assert.doesNotMatch(render(h(HistoryBar, { item: history("1", "2026-10-24T10:00:00") })), /· Web/);
  });
  it("puts other people's comments on the left in a light bubble with an avatar", () => {
    const out = render(h(CommentBubble, { comment: comment("1", "2026-10-24T22:00:00"), onOpenAttachment: () => {} }));
    assert.match(out, /justify-start/);
    assert.match(out, /bg-primary-tint/);
    assert.match(out, />AV</);
    assert.match(out, /Asha Verma · 10:00 PM/);
    assert.doesNotMatch(out, /justify-end/);
  });
  it("shows the assistant with an icon instead of initials", () => {
    const out = render(h(CommentBubble, { comment: comment("1", "2026-10-24T22:00:00", { sender: { name: "Assistant", role: "assistant" } }), onOpenAttachment: () => {} }));
    assert.match(out, /<svg/);
    assert.doesNotMatch(out, />A</);
  });
  it("puts the current user's comments on the right in dark teal with white text", () => {
    const out = render(h(CommentBubble, { comment: comment("1", "2026-10-24T22:02:00", { isCurrentUser: true, sender: { name: "You", role: "hospital" } }), onOpenAttachment: () => {} }));
    assert.match(out, /justify-end/);
    assert.match(out, /bg-primary text-primary-foreground/);
    assert.match(out, /You · 10:02 PM/);
    assert.doesNotMatch(out, /justify-start/);
  });
  it("keeps line breaks and wraps long text", () => {
    const out = render(h(CommentBubble, { comment: comment("1", "2026-10-24T22:00:00", { message: "line one\nline two" }), onOpenAttachment: () => {} }));
    assert.match(out, /whitespace-pre-wrap break-words/);
    assert.match(out, /line one\nline two/);
  });
  it("shows attachments as file chips and a comment with only files has no empty text line", () => {
    const out = render(h(CommentBubble, { comment: comment("1", "2026-10-24T22:00:00", { message: "", attachments: [{ id: "a", fileName: "report.pdf" }] }), onOpenAttachment: () => {} }));
    assert.match(out, /aria-label="Open report\.pdf"/);
    assert.match(out, /truncate/);
    assert.doesNotMatch(out, /<p class="whitespace-pre-wrap/);
  });
  it("tells screen readers who wrote each comment", () => {
    const out = render(h(CommentBubble, { comment: comment("1", "2026-10-24T22:00:00"), onOpenAttachment: () => {} }));
    assert.match(out, /<span class="sr-only">Asha Verma: <\/span>/);
  });
  it("draws history lines, separators and comments from one list by type", () => {
    const rows = buildFeedRows([history("h", "2026-10-24T10:00:00"), comment("c", "2026-10-25T10:00:00")]);
    const out = render(h(FeedList, { rows, onOpenAttachment: () => {} }));
    assert.match(out, /Status: Rejected via Web/);
    assert.match(out, /25-Oct-2026/);
    assert.match(out, /Hello/);
  });
  it("shows a remove button on a chip only when removing is possible", () => {
    assert.match(render(h(FileChip, { attachment: { fileName: "a.pdf" }, onRemove: () => {} })), /aria-label="Remove a\.pdf"/);
    assert.doesNotMatch(render(h(FileChip, { attachment: { fileName: "a.pdf" } })), /<button/);
  });
});

describe("opening an attachment", () => {
  it("opens images in the preview, other files in a new tab, and says so when there is no link", () => {
    assert.equal(fileOpenMode({ fileName: "scan.JPG", url: "blob:x" }), "image");
    assert.equal(fileOpenMode({ fileName: "report.pdf", url: "https://x/y" }), "tab");
    assert.equal(fileOpenMode({ fileName: "report.pdf", url: null }), "unavailable");
  });
  it("uses the existing preview window and not a new one (source)", () => {
    const src = read("components/claim-detail/ClaimHistoryTab.tsx");
    assert.match(src, /import ImagePreview from "@\/components\/ImagePreview"/);
    assert.match(src, /setPreview\(\{ url: attachment\.url as string/);
  });
  it("picks an icon by file type", () => {
    assert.deepEqual(["a.png", "a.pdf", "a.xlsx", "a.docx", "a.zip"].map(fileKind), ["image", "pdf", "excel", "word", "file"]);
  });
});

describe("scrolling", () => {
  it("scrolls to the newest item when the feed opens and after the user sends (source)", () => {
    const src = read("components/claim-detail/ClaimHistoryTab.tsx");
    assert.match(src, /change\.kind === "initial" \|\| change\.kind === "own"\) \{\s+el\.scrollTop = el\.scrollHeight/);
  });
  it("asks for older items only at the top, with more to load and nothing loading", () => {
    assert.equal(shouldLoadOlder({ scrollTop: 0, hasMore: true, loading: false }), true);
    assert.equal(shouldLoadOlder({ scrollTop: 300, hasMore: true, loading: false }), false);
    assert.equal(shouldLoadOlder({ scrollTop: 0, hasMore: false, loading: false }), false);
    assert.equal(shouldLoadOlder({ scrollTop: 0, hasMore: true, loading: true }), false);
  });
  it("keeps the same item in view after older items are added above", () => {
    // the user was 10px from the top of a 1000px list; 400px of older items arrive
    assert.equal(anchoredScrollTop({ prevScrollTop: 10, prevScrollHeight: 1000, nextScrollHeight: 1400 }), 410);
    assert.equal(anchoredScrollTop({ prevScrollTop: 0, prevScrollHeight: 500, nextScrollHeight: 500 }), 0);
  });
  it("loads earlier items on its own when the feed is too short to scroll", () => {
    assert.equal(needsMoreToFill({ scrollHeight: 300, clientHeight: 500, hasMore: true, loading: false }), true);
    assert.equal(needsMoreToFill({ scrollHeight: 900, clientHeight: 500, hasMore: true, loading: false }), false);
    assert.equal(needsMoreToFill({ scrollHeight: 300, clientHeight: 500, hasMore: false, loading: false }), false);
  });
  it("does not move a reader who has scrolled up when a new comment arrives (source)", () => {
    assert.match(read("components/claim-detail/ClaimHistoryTab.tsx"), /if \(nearBottom\.current\) el\.scrollTop = el\.scrollHeight;\s+else setHasUnseen\(true\)/);
    assert.equal(isNearBottom({ scrollTop: 0, clientHeight: 500, scrollHeight: 2000 }), false);
    assert.equal(isNearBottom({ scrollTop: 1450, clientHeight: 500, scrollHeight: 2000 }), true);
  });
});

describe("mock feed service", () => {
  it("returns the newest page, oldest first, with a cursor for earlier items", async () => {
    const page = await claimFeedService.getLatest("feed-1");
    assert.equal(page.items.length, FEED_PAGE_SIZE);
    assert.ok(page.nextCursor);
    assert.equal(page.items.at(-1)?.id, "f26");
    assert.deepEqual(page.items.map((i) => i.id), sortFeed(page.items).map((i) => i.id));
  });
  it("pages back through the whole feed without gaps or repeats", async () => {
    let page = await claimFeedService.getLatest("feed-2");
    let all: FeedItem[] = page.items;
    while (page.nextCursor) {
      page = await claimFeedService.getOlder("feed-2", page.nextCursor);
      all = mergeFeed(all, page.items);
    }
    assert.deepEqual(all.map((i) => i.id), buildDemoFeed().map((i) => i.id));
  });
  it("has history, hospital, claims team and current-user comments, with and without files, across days", () => {
    const feed = buildDemoFeed();
    assert.ok(feed.some((i) => i.type === "history"));
    const comments = feed.filter((i): i is CommentFeedItem => i.type === "comment");
    assert.ok(comments.some((c) => c.sender.role === "hospital" && !c.isCurrentUser));
    assert.ok(comments.some((c) => c.sender.role === "claims_team"));
    assert.ok(comments.some((c) => c.isCurrentUser));
    assert.ok(comments.some((c) => c.attachments.length > 0) && comments.some((c) => c.attachments.length === 0));
    assert.ok(new Set(feed.map((i) => i.createdAt.slice(0, 10))).size >= 5);
  });
  it("adds a text comment and an attachment-only comment as the current user", async () => {
    await claimFeedService.getLatest("feed-3");
    const text = await claimFeedService.addComment("feed-3", { message: "  Please check  ", attachments: [] });
    assert.equal(text.isCurrentUser, true);
    assert.equal(text.message, "Please check");
    const onlyFile = await claimFeedService.addComment("feed-3", { message: "", attachments: [file("scan.png")] });
    assert.equal(onlyFile.message, "");
    assert.equal(onlyFile.attachments[0].fileName, "scan.png");
    const latest = await claimFeedService.getLatest("feed-3");
    assert.deepEqual(latest.items.slice(-2).map((i) => i.id), [text.id, onlyFile.id]);
  });
  it("refuses an empty comment and fails on the error scenarios", async () => {
    await assert.rejects(claimFeedService.addComment("feed-4", { message: "  ", attachments: [] }), /text or a file/);
    await assert.rejects(claimFeedService.addComment("scenario-send-error", { message: "hi", attachments: [] }), /could not be saved/);
    await assert.rejects(claimFeedService.getLatest("scenario-error-1"), /did not respond/);
    const page = await claimFeedService.getLatest("scenario-older-error");
    await assert.rejects(claimFeedService.getOlder("scenario-older-error", page.nextCursor as string), /could not be loaded/);
  });
  it("returns an empty feed and stops when aborted", async () => {
    assert.deepEqual((await claimFeedService.getLatest("scenario-empty-1")).items, []);
    const controller = new AbortController();
    const pending = claimFeedService.getLatest("feed-5", { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
  });
  it("still finds a comment written just before the user's own, which is the last item on screen", async () => {
    const page = await claimFeedService.getLatest("race-1");
    const lastFromServer = page.items.at(-1)?.id as string;
    // someone else comments, then the user sends: the server order is theirs, then the user's
    pushMockFeedItem("race-1", comment("theirs", "2026-11-03T10:00:00"));
    const own = await claimFeedService.addComment("race-1", { message: "mine", attachments: [] });
    // asking after the last item the server GAVE (not the user's own) returns both
    const fresh = await claimFeedService.getNewer("race-1", lastFromServer);
    assert.deepEqual(fresh.map((i) => i.id), ["theirs", own.id]);
    // asking after the last item ON SCREEN (the own comment) is what used to lose it
    assert.deepEqual(await claimFeedService.getNewer("race-1", own.id), []);
  });
  it("asks for new items after the server's last item, not the last one on screen, and right after sending (source)", () => {
    const src = read("components/claim-detail/useClaimFeed.ts");
    assert.match(src, /service\.getNewer\(claimId, lastServerId\.current/);
    assert.doesNotMatch(src, /itemsRef\.current\.at\(-1\)/);
    assert.match(src, /lastServerId\.current = page\.items\.at\(-1\)\?\.id \?\? null/);
    assert.match(src, /mark\("own"\);[^}]*void refresh\(\);/s);
  });
  it("gives new items from other people when refreshed, only once", async () => {
    const page = await claimFeedService.getLatest("scenario-live-1");
    const last = page.items.at(-1)?.id as string;
    const fresh = await claimFeedService.getNewer("scenario-live-1", last);
    assert.equal(fresh.length, 1);
    assert.equal(fresh[0].type, "comment");
    assert.deepEqual(await claimFeedService.getNewer("scenario-live-1", fresh[0].id), []);
  });
});

describe("comment box", () => {
  const out = render(h(CommentComposer, { sending: false, onSend: async () => true }));

  it("has upload, multiline text, mic and send", () => {
    assert.match(out, /<textarea[^>]*placeholder="Add a comment for the hospital or the claims team\.\.\."/);
    assert.equal(COMMENT_PLACEHOLDER, "Add a comment for the hospital or the claims team...");
    assert.match(out, /aria-label="Upload files"/);
    assert.match(out, /aria-label="Start voice input"/);
    assert.match(out, /aria-label="Send comment"/);
    assert.match(out, /<label for="comment-input" class="sr-only">/);
  });
  it("accepts several PDF, image, Word and Excel files", () => {
    assert.match(out, /<input[^>]*type="file"[^>]*multiple=""[^>]*accept="\.pdf,\.jpg,\.jpeg,\.png,\.doc,\.docx,\.xls,\.xlsx"/);
  });
  it("starts with Send disabled", () => {
    assert.match(out, /<button[^>]*disabled=""[^>]*aria-label="Send comment"|<button[^>]*aria-label="Send comment"[^>]*disabled=""/);
  });
  it("enables Send for text or for a file, and never while sending", () => {
    assert.equal(canSendComment({ text: "", fileCount: 0, sending: false }), false);
    assert.equal(canSendComment({ text: "   ", fileCount: 0, sending: false }), false);
    assert.equal(canSendComment({ text: "hi", fileCount: 0, sending: false }), true);
    assert.equal(canSendComment({ text: "", fileCount: 1, sending: false }), true); // attachment-only
    assert.equal(canSendComment({ text: "hi", fileCount: 1, sending: true }), false);
  });
  it("sends on Enter, adds a line on Shift+Enter, and ignores Enter while composing text", () => {
    assert.equal(commentKeyAction({ key: "Enter", shiftKey: false }), "send");
    assert.equal(commentKeyAction({ key: "Enter", shiftKey: true }), "newline");
    assert.equal(commentKeyAction({ key: "Enter", shiftKey: false, isComposing: true }), "none");
    assert.equal(commentKeyAction({ key: "a", shiftKey: false }), "none");
  });
  it("clears the box only after a successful send and keeps everything after a failure (source)", () => {
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /restoreCommentAfterFailedSend\(claimId, sent\);[^}]*setSendFailed\(true\)/s);
    assert.match(src, /preventDefault/);
  });
  it("lets Enter add a line on a touch screen, where the Send button sends", () => {
    assert.equal(commentKeyAction({ key: "Enter", shiftKey: false, enterSends: false }), "newline");
    assert.equal(commentKeyAction({ key: "Enter", shiftKey: false, enterSends: true }), "send");
    assert.equal(commentKeyAction({ key: "Enter", shiftKey: true, enterSends: true }), "newline");
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /matchMedia\("\(pointer: coarse\)"\)/);
    assert.match(src, /enterKeyHint=\{enterSends \? "send" : "enter"\}/);
  });
  it("starts with Enter sending, so the server and the first client render match", () => {
    assert.match(render(h(CommentComposer, { claimId: "ssr-1", sending: false, onSend: async () => true })), /enterKeyHint="send"/);
  });
});

describe("an unsent comment is not lost", () => {
  it("keeps the text and files of a claim after the box is removed, and restores them", () => {
    const f = file("a.pdf");
    saveCommentDraft("draft-1", { text: "half written", files: [f] });
    const restored = getCommentDraft("draft-1");
    assert.equal(restored.text, "half written");
    assert.deepEqual(restored.files, [f]);
    assert.deepEqual(getCommentDraft("draft-2"), { text: "", files: [] }); // another claim has its own
  });
  it("forgets an empty draft", () => {
    saveCommentDraft("draft-3", { text: "x", files: [] });
    saveCommentDraft("draft-3", { text: "", files: [] });
    assert.deepEqual(getCommentDraft("draft-3"), { text: "", files: [] });
  });
  it("shows a saved draft when the box comes back", () => {
    saveCommentDraft("draft-4", { text: "Please check the blood report", files: [file("scan.png")] });
    const out = render(h(CommentComposer, { claimId: "draft-4", sending: false, onSend: async () => true }));
    assert.match(out, /Please check the blood report<\/textarea>/);
    assert.match(out, /scan\.png/);
    assert.doesNotMatch(out, /<button[^>]*disabled=""[^>]*aria-label="Send comment"/); // it can be sent
    saveCommentDraft("draft-4", { text: "", files: [] });
  });
  it("saves the draft on every change (source)", () => {
    assert.match(read("components/claim-detail/CommentComposer.tsx"), /useEffect\(\(\) => saveCommentDraft\(claimId, \{ text, files \}\), \[claimId, text, files\]\)/);
  });
  it("saves the draft on every change (source)", () => {
    assert.match(read("components/claim-detail/CommentComposer.tsx"), /useEffect\(\(\) => saveCommentDraft\(claimId, \{ text, files \}\), \[claimId, text, files\]\)/);
  });
});

describe("sending a comment never cuts, repeats or loses text", () => {
  it("takes the comment out of the draft when Send is pressed, so a box opened during the send is empty", () => {
    const f = file("a.pdf");
    saveCommentDraft("send-1", { text: "ok", files: [f] });
    const sent = takeCommentForSend("send-1", { text: "ok", files: [f] });
    assert.deepEqual(sent, { text: "ok", files: [f] });
    // the user switches tabs and comes straight back while the comment is being sent
    assert.deepEqual(getCommentDraft("send-1"), { text: "", files: [] });
  });
  it("lets the user write the next comment during the send, and leaves it untouched when the send works", () => {
    takeCommentForSend("send-2", { text: "ok", files: [] });
    saveCommentDraft("send-2", { text: "okay, sending…", files: [] }); // rewritten while sending: "ok" is a prefix of it
    // a successful send does nothing more to the draft: the first letters are not cut
    assert.equal(getCommentDraft("send-2").text, "okay, sending…");
  });
  it("puts the comment back in front of newer text when the send fails", () => {
    const [a, b] = [file("a.pdf"), file("b.pdf")];
    const sent = takeCommentForSend("send-3", { text: "first", files: [a] });
    saveCommentDraft("send-3", { text: "second", files: [b] });
    restoreCommentAfterFailedSend("send-3", sent);
    assert.deepEqual(getCommentDraft("send-3"), { text: "first\nsecond", files: [a, b] });
  });
  it("restores a failed comment into an empty box exactly as it was", () => {
    const sent = takeCommentForSend("send-4", { text: "only this", files: [] });
    restoreCommentAfterFailedSend("send-4", sent);
    assert.deepEqual(getCommentDraft("send-4"), { text: "only this", files: [] });
  });
  it("tells a box that is showing when a send starts or fails", () => {
    const seen: string[] = [];
    const stop = subscribeCommentDraft("send-5", (draft) => seen.push(draft.text));
    const sent = takeCommentForSend("send-5", { text: "hello", files: [] });
    restoreCommentAfterFailedSend("send-5", sent);
    stop();
    takeCommentForSend("send-5", { text: "later", files: [] }); // nobody listens any more
    assert.deepEqual(seen, ["", "hello"]);
  });
  it("sends from the text on screen and puts it back on failure (source)", () => {
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /const sent = takeCommentForSend\(claimId, current\);/);
    assert.match(src, /onSend\(\{ message: sent\.text\.trim\(\), attachments: sent\.files \}\)/);
    assert.match(src, /if \(!saved\) \{\s+restoreCommentAfterFailedSend\(claimId, sent\);/);
    assert.doesNotMatch(src, /textAfterSend|filesAfterSend|startsWith/); // no guessing which part of the text was sent
  });
  it("shows what changed from outside while the box is on the page (source)", () => {
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /subscribeCommentDraft\(claimId, \(draft\) => \{\s+setText\(draft\.text\);\s+setFiles\(draft\.files\);/);
  });
});

describe("voice and sending", () => {
  it("does not let words from a recording refill the box after the comment was sent (source)", () => {
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /const sent = takeCommentForSend\(claimId, current\);\s+\/\/[^\n]*\n\s+ignoreSpeech\.current = true;/);
    assert.match(src, /ignoreSpeech\.current = false;\s+speech\.start\(\)/); // a new recording starts from the empty box
  });
  it("waits a few seconds for the last words on a slow connection, and drops later words (source)", () => {
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /VOICE_FINISH_TIMEOUT_MS = 6000/);
    assert.match(src, /Words that arrive after that are dropped/);
  });
});

describe("logout", () => {
  it("clears every unsent comment, so the next person on the same PC cannot see it", () => {
    saveCommentDraft("out-1", { text: "patient details", files: [file("scan.png")] });
    saveCommentDraft("out-2", { text: "more", files: [] });
    clearAllCommentDrafts();
    assert.deepEqual(getCommentDraft("out-1"), { text: "", files: [] });
    assert.deepEqual(getCommentDraft("out-2"), { text: "", files: [] });
  });
  it("empties a comment box that is still on the page", () => {
    const seen: string[] = [];
    const stop = subscribeCommentDraft("out-3", (draft) => seen.push(draft.text));
    saveCommentDraft("out-3", { text: "secret", files: [] });
    clearAllCommentDrafts();
    stop();
    assert.deepEqual(seen, [""]);
  });
  it("is done by logout(), which the shell and the 401 handler both call (source)", () => {
    assert.match(read("services/auth.ts"), /export const logout = \(\) => \{[^}]*clearAllCommentDrafts\(\);/s);
    assert.equal(typeof logout, "function");
  });
});

describe("attachments", () => {
  it("accepts PDF, JPG, JPEG, PNG, Word and Excel files", () => {
    const names = ["a.pdf", "a.jpg", "a.JPEG", "a.png", "a.doc", "a.docx", "a.xls", "a.xlsx"];
    const { accepted, errors } = checkCommentFiles(names.map((n) => file(n)));
    assert.equal(accepted.length, names.length);
    assert.deepEqual(errors, []);
  });
  it("reports a bad file by name and still accepts the others", () => {
    const { accepted, errors } = checkCommentFiles([file("virus.exe"), file("ok.pdf"), file("big.pdf", 11 * 1024 * 1024), file("empty.pdf", 0)]);
    assert.deepEqual(accepted.map((f) => f.name), ["ok.pdf"]);
    assert.equal(errors.length, 3);
    assert.match(errors[0], /virus\.exe: this file type is not supported/);
    assert.match(errors[1], /larger than 10 MB/);
    assert.match(errors[2], /empty/);
  });
  it("skips a file that is already attached and limits how many can be attached", () => {
    const a = file("a.pdf");
    assert.deepEqual(checkCommentFiles([a], [a]), { accepted: [], errors: [] });
    const many = Array.from({ length: 21 }, (_, i) => file(`f${i}.pdf`, 10 + i));
    const result = checkCommentFiles(many);
    assert.equal(result.accepted.length, 20);
    assert.equal(result.errors.length, 1);
  });
});

describe("voice input", () => {
  it("shows a clear listening state, the red mic, and stops at the next click (source)", () => {
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /Listening\.\.\. speak now/);
    assert.match(src, /variant=\{speech\.listening \? "destructive" : "outline"\}/);
    assert.match(src, /if \(speech\.listening\) return speech\.stop\(\)/);
  });
  it("puts what is heard in the box for editing and never sends by itself (source)", () => {
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /onTranscript: \(transcript\) => \{\s+if \(ignoreSpeech\.current\) return;\s+setText\(/);
    assert.doesNotMatch(src.split("onTranscript")[1].split("setText")[0], /submit|onSend|doSend/);
  });
  it("drops words that arrive after the user typed, so typing is not overwritten (source)", () => {
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /if \(speech\.listening\) \{[^}]*ignoreSpeech\.current = true;\s+speech\.stop\(\);\s+\}\s+setText\(event\.target\.value\)/s);
    assert.match(src, /ignoreSpeech\.current = false;\s+speech\.start\(\)/); // a new recording listens again
  });
  it("waits for the last spoken words before sending while recording (source)", () => {
    const src = read("components/claim-detail/CommentComposer.tsx");
    assert.match(src, /if \(speech\.listening\) \{[^}]*sendAfterVoice\.current = true;[^}]*speech\.stop\(\);[^}]*return;\s+\}\s+void doSend\(\)/s);
    assert.match(src, /useEffect\(\(\) => \{\s+if \(!speech\.listening\) finishVoiceSend\(\)/);
    assert.match(src, /VOICE_FINISH_TIMEOUT_MS = 6000/); // never waits for ever
    assert.match(src, /const current = \{ text: textRef\.current, files: filesRef\.current \}/); // read when it is sent, after the words arrived
  });
  it("reuses the AI Chat speech hook, which releases the microphone when the tab closes", () => {
    assert.match(read("components/claim-detail/CommentComposer.tsx"), /from "@\/components\/claim-chat\/useSpeechRecognition"/);
    assert.match(read("components/claim-chat/useSpeechRecognition.ts"), /useEffect\(\(\) => release, \[release\]\)/);
  });
  it("has plain messages for a blocked microphone and an unsupported browser", () => {
    assert.match(speechErrorMessage("not-allowed"), /Microphone access was blocked/);
    assert.match(UNSUPPORTED_SPEECH_MESSAGE, /not supported in this browser/);
    assert.match(read("components/claim-detail/CommentComposer.tsx"), /speech\.error/);
  });
});

describe("tab states", () => {
  it("shows a loading state first", () => {
    assert.match(render(h(ClaimHistoryTab, { claimId: "c1" })), /role="status" aria-label="Loading comments"/);
  });
  it("keeps the comment box while the feed loads", () => {
    assert.match(render(h(ClaimHistoryTab, { claimId: "c1" })), /aria-label="Send comment"/);
  });
  it("has the empty, error, and older-items messages (source)", () => {
    const src = read("components/claim-detail/ClaimHistoryTab.tsx");
    assert.equal(EMPTY_FEED_MESSAGE, "No comments yet");
    assert.match(src, /<TabErrorState tabName="Comments and history" onRetry=\{feed\.reload\} \/>/);
    assert.match(src, /Loading earlier comments\.\.\./);
    assert.match(src, /Earlier comments could not be loaded\./);
  });
  it("makes only the feed scroll, so the comment box stays at the bottom (source)", () => {
    const src = read("components/claim-detail/ClaimHistoryTab.tsx");
    assert.match(src, /flex h-\[min\(70vh,44rem\)\][^"]*flex-col overflow-hidden/);
    assert.match(src, /min-h-0 flex-1 overflow-y-auto/);
    assert.match(read("components/claim-detail/CommentComposer.tsx"), /className="shrink-0 border-t/);
  });
});

describe("sending and live updates (hook source)", () => {
  const src = read("components/claim-detail/useClaimFeed.ts");
  it("ignores a second send while one is in progress", () => {
    assert.match(src, /if \(sendingRef\.current\) return false;/);
    assert.match(src, /sendingRef\.current = false;\s+setSending\(false\)/);
  });
  it("adds a sent comment to the bottom straight away and does not duplicate it", () => {
    assert.match(src, /setItems\(\(current\) => mergeFeed\(current, \[saved\]\)\)/);
    assert.match(src, /mark\("own"\)/);
  });
  it("checks for new items on a timer, pausing while sending, and stops on unmount", () => {
    assert.match(src, /setInterval\(/);
    assert.match(src, /if \(sendingRef\.current \|\| olderRef\.current\) return;/);
    assert.match(src, /clearInterval\(timer\);\s+controller\.abort\(\)/);
  });
  it("asks for only one page of older items at a time", () => {
    assert.match(src, /if \(!at \|\| olderRef\.current\) return;/);
  });
});

describe("page wiring", () => {
  it("opens from the second tab and keeps the back link", () => {
    assert.equal(HISTORY_TAB, 1);
    const src = read("components/claim-detail/ClaimDetailPage.tsx");
    assert.match(src, /activeTab === HISTORY_TAB && <ClaimHistoryTab claimId=\{claim\.id\} \/>/);
    assert.match(render(h(ClaimDetailPage, { claimId: "c1" })), /<a [^>]*href="\/claims"[^>]*>(?:(?!<\/a>).)*Back to claims/s);
  });
  it("keeps mock data and hex colours out of the components", () => {
    for (const name of readdirSync(new URL("../components/claim-detail/", import.meta.url))) {
      const src = read(`components/claim-detail/${name}`);
      assert.doesNotMatch(src, /@\/mocks|claimFeed\.mock|buildDemoFeed/, name);
      assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, name);
    }
    assert.match(read("services/claimFeed.ts"), /export const claimFeedService: ClaimFeedService = mockClaimFeedService/);
  });
});
