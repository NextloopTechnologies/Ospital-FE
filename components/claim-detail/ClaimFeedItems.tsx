import { File as FileIcon, FileSpreadsheet, FileText, Image as ImageIcon, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { fileKind, type FileKind } from "@/lib/commentAttachments";
import { formatFeedTime, initialsOf, type FeedRow } from "@/lib/feed";
import type { CommentFeedItem, FeedAttachment, HistoryFeedItem } from "@/types/claimFeed";

// The pieces of the Comments and history feed. They only draw what they are given (no data fetching).

/** Read-only system line: "Who · What happened · Channel". */
export function HistoryBar({ item }: { item: HistoryFeedItem }) {
  const time = formatFeedTime(item.createdAt);
  return (
    <p className="w-full break-words rounded-md bg-neutral-bg px-3 py-2 text-center text-xs text-foreground sm:text-sm">
      <strong className="font-semibold">{item.sender.name}</strong>
      {" · "}
      {item.eventDescription}
      {item.channel ? ` · ${item.channel}` : ""}
      {/* the line's own time, so it is clear when it happened even inside a long group */}
      {time && (
        <time dateTime={item.createdAt} className="text-muted-foreground">
          {" · "}
          {time}
        </time>
      )}
    </p>
  );
}

/** Small centred date and time between groups, e.g. "24-Oct-2026 10:00 PM". */
export function DateSeparator({ date, time }: { date: string; time: string }) {
  return (
    <p className="text-center text-xs text-muted-foreground">
      <strong className="font-semibold text-foreground">{date}</strong> {time}
    </p>
  );
}

const FILE_ICONS: Record<FileKind, typeof FileIcon> = { image: ImageIcon, pdf: FileText, word: FileText, excel: FileSpreadsheet, file: FileIcon };

/** A file in a comment (or chosen for one). Opens when `onOpen` is given; shows a remove button when `onRemove` is given. */
export function FileChip({
  attachment,
  onOpen,
  onRemove,
  tone = "light",
}: {
  attachment: Pick<FeedAttachment, "fileName">;
  onOpen?: () => void;
  onRemove?: () => void;
  tone?: "light" | "dark";
}) {
  const Icon = FILE_ICONS[fileKind(attachment.fileName)];
  const colours = tone === "dark" ? "bg-primary-foreground/15 text-primary-foreground" : "border bg-card text-foreground";
  const body = (
    <>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 truncate">{attachment.fileName}</span>
    </>
  );
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1 rounded-lg text-xs font-medium", colours)}>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          title={attachment.fileName}
          aria-label={`Open ${attachment.fileName}`}
          className="focus-ring flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1.5 outline-none hover:underline pointer-coarse:min-h-11"
        >
          {body}
        </button>
      ) : (
        <span title={attachment.fileName} className="flex min-w-0 items-center gap-1.5 px-2 py-1.5">
          {body}
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${attachment.fileName}`}
          className="focus-ring mr-1 flex size-6 shrink-0 items-center justify-center rounded-full outline-none hover:bg-primary/10 pointer-coarse:size-8"
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </span>
  );
}

function Avatar({ comment }: { comment: CommentFeedItem }) {
  const assistant = comment.sender.role === "assistant";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
        assistant ? "bg-primary text-primary-foreground" : "bg-primary-tint text-primary-pressed",
      )}
    >
      {assistant ? <Sparkles className="size-4" /> : initialsOf(comment.sender.name)}
    </span>
  );
}

/** Other people (and the assistant) on the left in a light bubble; the current user on the right in dark teal. */
export function CommentBubble({ comment, onOpenAttachment }: { comment: CommentFeedItem; onOpenAttachment: (attachment: FeedAttachment) => void }) {
  const mine = comment.isCurrentUser;
  const time = formatFeedTime(comment.createdAt);
  return (
    <div className={cn("flex w-full items-end gap-2", mine ? "justify-end" : "justify-start")}>
      {!mine && <Avatar comment={comment} />}
      <div className={cn("flex min-w-0 max-w-[85%] flex-col gap-1 sm:max-w-[75%]", mine ? "items-end" : "items-start")}>
        <div
          className={cn(
            "min-w-0 max-w-full space-y-2 break-words rounded-2xl px-4 py-2.5 text-sm",
            mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-primary-tint text-foreground",
          )}
        >
          <span className="sr-only">{mine ? "You" : comment.sender.name}: </span>
          {comment.message && <p className="whitespace-pre-wrap break-words">{comment.message}</p>}
          {comment.attachments.length > 0 && (
            <ul className="flex flex-col items-start gap-1.5">
              {comment.attachments.map((attachment) => (
                <li key={attachment.id} className="max-w-full">
                  <FileChip attachment={attachment} tone={mine ? "dark" : "light"} onOpen={() => onOpenAttachment(attachment)} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="max-w-full break-words px-1 text-[11px] text-muted-foreground">
          {mine ? "You" : comment.sender.name}
          {time ? ` · ${time}` : ""}
        </p>
      </div>
    </div>
  );
}

/** Draws every row by its type, so history lines, separators and comments come from the same data. */
export function FeedList({ rows, onOpenAttachment }: { rows: FeedRow[]; onOpenAttachment: (attachment: FeedAttachment) => void }) {
  return (
    <ol className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.key}>
          {row.kind === "separator" ? (
            <DateSeparator date={row.date} time={row.time} />
          ) : row.item.type === "history" ? (
            <HistoryBar item={row.item} />
          ) : (
            <CommentBubble comment={row.item} onOpenAttachment={onOpenAttachment} />
          )}
        </li>
      ))}
    </ol>
  );
}
