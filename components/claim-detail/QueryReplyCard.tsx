"use client";

import { useState } from "react";
import { AlertCircle, Check, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AiBadge } from "./QueryParts";
import { SEND_RULE, checkAdvance, replySteps, type ReplyStepState } from "@/lib/claimQuery";
import { formatReceived } from "@/lib/format";
import type { ActionError, Busy } from "./useClaimQueries";
import type { ClaimQuery } from "@/types/claimQuery";

export const MEDICAL_HELP = "Medical queries go to the medical reviewer first. The reviewer can comment but never change a clinical paper.";

type Props = {
  query: ClaimQuery;
  busy?: Busy;
  error?: ActionError;
  onSave: (text: string) => Promise<boolean>;
  onAdvance: (text: string) => Promise<boolean>;
};

const STEP_CLASSES: Record<ReplyStepState, { dot: string; label: string }> = {
  completed: { dot: "bg-primary text-primary-foreground", label: "text-foreground" },
  current: { dot: "border-2 border-primary bg-card text-primary", label: "font-bold text-primary-pressed" },
  pending: { dot: "border bg-card text-muted-foreground", label: "text-muted-foreground" },
  skipped: { dot: "border border-dashed bg-neutral-bg text-muted-foreground", label: "text-muted-foreground line-through" },
};

/** The four steps, driven by the reply's own state. */
export function ReplyProgress({ query }: { query: Pick<ClaimQuery, "type" | "reply"> }) {
  const steps = replySteps(query);
  return (
    <ol aria-label="Reply progress" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {steps.map((step, index) => (
        <li key={step.key} aria-current={step.state === "current" ? "step" : undefined} data-state={step.state} className="flex min-w-0 items-center gap-2">
          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold", STEP_CLASSES[step.state].dot)}>
            {step.state === "completed" ? <Check className="size-4" aria-hidden="true" /> : index + 1}
          </span>
          <span className="min-w-0">
            <span className={cn("block break-words text-xs sm:text-sm", STEP_CLASSES[step.state].label)}>{step.label}</span>
            {step.state === "skipped" && <span className="block text-[11px] text-muted-foreground">Not needed</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function QueryReplyCard({ query, busy = null, error = null, onSave, onAdvance }: Props) {
  // the reply text being edited. The insurer's text (query.originalText) is never part of it.
  const [text, setText] = useState(query.reply.draftText);
  const [saved, setSaved] = useState(false);
  const readOnly = query.status !== "open";
  const working = busy !== null;
  // the button reflects the text on screen, so what is checked is what would be sent for review
  const check = checkAdvance({ ...query, reply: { ...query.reply, draftText: text } });
  const dirty = text !== query.reply.draftText;
  const shownError = error && (error.action === "save" || error.action === "advance") ? error.message : null;

  const save = async () => setSaved(await onSave(text));
  const advance = async () => {
    const moved = await onAdvance(text);
    if (moved) setSaved(false);
  };

  return (
    <section aria-labelledby="reply-heading" className="rounded-xl border bg-card p-4 shadow-card md:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 id="reply-heading" className="flex items-center gap-2 text-base font-semibold text-foreground">
          Reply to the insurer <AiBadge />
        </h2>
        <p className="text-xs text-muted-foreground">Drafted from the case. A person checks it before it is sent.</p>
      </div>

      <label htmlFor="reply-text" className="sr-only">
        Reply to the insurer
      </label>
      <textarea
        id="reply-text"
        value={text}
        readOnly={readOnly}
        onChange={(event) => {
          setText(event.target.value);
          setSaved(false);
        }}
        rows={7}
        className="focus-ring mt-3 min-h-40 w-full resize-y rounded-lg border bg-background p-3 text-sm outline-none read-only:bg-muted"
      />

      <div className="mt-4">
        <ReplyProgress query={query} />
      </div>

      {!readOnly && (
        <>
          <p className="mt-3 text-xs text-muted-foreground">{MEDICAL_HELP}</p>
          <p className="mt-1 text-xs font-semibold text-foreground">{SEND_RULE}</p>
        </>
      )}

      {readOnly && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-success-text">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Sent to the insurer {formatReceived(query.reply.sentAt)}. This reply can no longer be changed.
        </p>
      )}

      {!readOnly && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" loading={busy?.action === "save"} disabled={working} onClick={() => void save()}>
            Save draft
          </Button>
          <Button type="button" loading={busy?.action === "advance"} disabled={!check.ok || working} onClick={() => void advance()}>
            {check.label ?? "Send"}
          </Button>
          <div aria-live="polite" className="min-w-0 text-xs">
            {check.ok === false && <span className="text-muted-foreground">{check.reason}</span>}
            {saved && !dirty && <span className="ml-2 text-success-text">Draft saved.</span>}
          </div>
        </div>
      )}

      {shownError && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 break-words text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {shownError} Your text is still here.
        </p>
      )}
    </section>
  );
}
