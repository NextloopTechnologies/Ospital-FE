"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";
import { AlertCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AttachIcon, MicIcon } from "@/components/claim-chat/ComposerIcons";
import { useSpeechRecognition } from "@/components/claim-chat/useSpeechRecognition";
import { FileChip } from "./ClaimFeedItems";
import { COMMENT_FILE_ACCEPT, canSendComment, checkCommentFiles, commentKeyAction } from "@/lib/commentAttachments";
import type { NewComment } from "@/types/claimFeed";

export const COMMENT_PLACEHOLDER = "Add a comment for the hospital or the claims team...";
const MAX_TEXTAREA_PX = 136;

type Props = {
  sending: boolean;
  /** Saves the comment; resolves true when saved. The box is cleared only then. */
  onSend: (comment: NewComment) => Promise<boolean>;
};

export default function CommentComposer({ sending, onSend }: Props) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [sendFailed, setSendFailed] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  /** the text that was in the box when recording started; what is heard is added after it */
  const spokenBase = useRef("");

  const speech = useSpeechRecognition({
    lang: "en-IN",
    onTranscript: (transcript) => setText(spokenBase.current ? `${spokenBase.current} ${transcript}` : transcript),
  });

  // grow with the text, up to a limit, then scroll
  useEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_PX)}px`;
  }, [text]);

  const canSend = canSendComment({ text, fileCount: files.length, sending });

  const submit = async () => {
    if (!canSend) return;
    if (speech.listening) speech.stop(); // never send while the microphone is still adding words
    setSendFailed(false);
    const saved = await onSend({ message: text.trim(), attachments: files });
    if (saved) {
      setText("");
      setFiles([]);
      setFileErrors([]);
    } else {
      setSendFailed(true); // text and files stay in the box so the user can try again
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const action = commentKeyAction({ key: event.key, shiftKey: event.shiftKey, isComposing: event.nativeEvent.isComposing });
    if (action === "send") {
      event.preventDefault();
      void submit();
    } // "newline": the textarea adds the line itself
  };

  const onTextChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    // typing while recording would be overwritten by the next words heard, so recording ends
    if (speech.listening) speech.stop();
    setText(event.target.value);
  };

  const onPickFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = ""; // lets the same file be chosen again after removing it
    if (chosen.length === 0) return;
    const { accepted, errors } = checkCommentFiles(chosen, files);
    setFileErrors(errors);
    if (accepted.length > 0) setFiles((current) => [...current, ...accepted]);
  };

  const toggleVoice = () => {
    if (speech.listening) return speech.stop();
    spokenBase.current = text.trim();
    speech.start();
  };

  const onFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  return (
    <form onSubmit={onFormSubmit} className="shrink-0 border-t bg-card p-3 md:p-4">
      <div className="min-h-5 text-xs" aria-live="polite">
        {speech.listening ? (
          <p className="mb-2 flex items-center gap-2 font-bold text-critical-text">
            <span className="flex h-3 items-end gap-0.5" aria-hidden="true">
              {[2, 3, 1.5, 3, 2].map((h, i) => (
                <span key={i} className="w-0.5 animate-pulse rounded bg-critical" style={{ height: `${h * 4}px`, animationDelay: `${i * 120}px` }} />
              ))}
            </span>
            Listening... speak now
          </p>
        ) : speech.error ? (
          <p role="alert" className="mb-2 flex items-start gap-1.5 text-critical-text">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {speech.error}
          </p>
        ) : null}
      </div>

      {files.length > 0 && (
        <ul aria-label="Files to send" className="mb-2 flex flex-wrap gap-2">
          {files.map((file, i) => (
            <li key={`${file.name}-${file.size}-${file.lastModified}`} className="max-w-full">
              <FileChip attachment={{ fileName: file.name }} onRemove={() => setFiles((current) => current.filter((_, index) => index !== i))} />
            </li>
          ))}
        </ul>
      )}

      {fileErrors.length > 0 && (
        <ul role="alert" className="mb-2 space-y-0.5 text-xs text-critical-text">
          {fileErrors.map((message) => (
            <li key={message} className="break-words">
              {message}
            </li>
          ))}
        </ul>
      )}

      {sendFailed && (
        <p role="alert" className="mb-2 flex items-start gap-1.5 text-xs text-critical-text">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          The comment could not be sent. Your text and files are still here, so you can try again.
        </p>
      )}

      <div className="flex items-end gap-2">
        <input ref={fileInput} type="file" multiple accept={COMMENT_FILE_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onPickFiles} />
        <Button type="button" variant="outline" size="icon" className="shrink-0 rounded-full" aria-label="Upload files" disabled={sending} onClick={() => fileInput.current?.click()}>
          <AttachIcon />
        </Button>

        <label htmlFor="comment-input" className="sr-only">
          Add a comment
        </label>
        <textarea
          id="comment-input"
          ref={textarea}
          rows={1}
          value={text}
          onChange={onTextChange}
          onKeyDown={onKeyDown}
          placeholder={COMMENT_PLACEHOLDER}
          className="focus-ring max-h-[8.5rem] min-h-10 min-w-0 flex-1 resize-none rounded-2xl border bg-background px-4 py-2 text-sm outline-none placeholder:text-muted-foreground"
        />

        <Button
          type="button"
          variant={speech.listening ? "destructive" : "outline"}
          size="icon"
          className="shrink-0 rounded-full"
          aria-label={speech.listening ? "Stop voice input" : "Start voice input"}
          aria-pressed={speech.listening}
          onClick={toggleVoice}
        >
          <MicIcon active={speech.listening} />
        </Button>

        <Button type="submit" size="icon" className="shrink-0 rounded-full" aria-label="Send comment" loading={sending} disabled={!canSend}>
          <Send aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
