"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";
import { AlertCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AttachIcon, MicIcon } from "@/components/claim-chat/ComposerIcons";
import { useSpeechRecognition } from "@/components/claim-chat/useSpeechRecognition";
import { FileChip } from "./ClaimFeedItems";
import { COMMENT_FILE_ACCEPT, canSendComment, checkCommentFiles, commentKeyAction } from "@/lib/commentAttachments";
import { getCommentDraft, restoreCommentAfterFailedSend, saveCommentDraft, subscribeCommentDraft, takeCommentForSend } from "@/lib/commentDraft";
import type { NewComment } from "@/types/claimFeed";

export const COMMENT_PLACEHOLDER = "Add a comment for the hospital or the claims team...";
const MAX_TEXTAREA_PX = 136;

type Props = {
  /** the claim the comment belongs to; its unsent text and files are kept while the user is on another tab */
  claimId: string;
  sending: boolean;
  /** Saves the comment; resolves true when saved. What was sent leaves the box only then. */
  onSend: (comment: NewComment) => Promise<boolean>;
};

/**
 * Longest wait for the last spoken words before a comment is sent anyway (a slow connection can take a few seconds).
 * Words that arrive after that are dropped, so they never refill the box.
 */
const VOICE_FINISH_TIMEOUT_MS = 6000;

/** True when Enter should send: with a keyboard. On a touch screen Enter adds a line (the Send button sends). */
function useEnterSends(): boolean {
  const [enterSends, setEnterSends] = useState(true); // the same on the server and the first client render
  useEffect(() => {
    const query = window.matchMedia("(pointer: coarse)");
    const update = () => setEnterSends(!query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return enterSends;
}

export default function CommentComposer({ claimId, sending, onSend }: Props) {
  const [text, setText] = useState(() => getCommentDraft(claimId).text);
  const [files, setFiles] = useState<File[]>(() => getCommentDraft(claimId).files);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [sendFailed, setSendFailed] = useState(false);
  const [finishingVoice, setFinishingVoice] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const enterSends = useEnterSends();
  /** the text that was in the box when recording started; what is heard is added after it */
  const spokenBase = useRef("");
  /** set when the user types while recording: words heard after that are dropped so they cannot overwrite the typing */
  const ignoreSpeech = useRef(false);
  /** set when Send was pressed while recording: the comment goes out once the last words have been added */
  const sendAfterVoice = useRef(false);
  const voiceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // the latest values, for code that runs after an await or from an effect
  const textRef = useRef(text);
  textRef.current = text;
  const filesRef = useRef(files);
  filesRef.current = files;
  const sendingRef = useRef(sending);
  sendingRef.current = sending;

  const speech = useSpeechRecognition({
    lang: "en-IN",
    onTranscript: (transcript) => {
      if (ignoreSpeech.current) return;
      setText(spokenBase.current ? `${spokenBase.current} ${transcript}` : transcript);
    },
  });

  // keep the draft, so it is still here after a visit to another tab
  useEffect(() => saveCommentDraft(claimId, { text, files }), [claimId, text, files]);
  // the draft was changed from outside the box: a send started or failed (also while the box was on another tab), or logout
  useEffect(
    () =>
      subscribeCommentDraft(claimId, (draft) => {
        setText(draft.text);
        setFiles(draft.files);
      }),
    [claimId],
  );
  useEffect(() => () => {
    if (voiceTimer.current) clearTimeout(voiceTimer.current);
  }, []);

  // grow with the text, up to a limit, then scroll
  useEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_PX)}px`;
  }, [text]);

  const canSend = canSendComment({ text, fileCount: files.length, sending: sending || finishingVoice });

  /**
   * Sends what is in the box now. The comment leaves the box as soon as it is sent off, and is put back if the send
   * fails. So nothing typed while sending is ever touched, and the sent text cannot reappear (tab switch, voice).
   */
  const doSend = async () => {
    const current = { text: textRef.current, files: filesRef.current };
    if (!canSendComment({ text: current.text, fileCount: current.files.length, sending: sendingRef.current })) return;
    setSendFailed(false);
    setFileErrors([]);
    const sent = takeCommentForSend(claimId, current);
    // words still arriving from a recording belong to the comment that was just sent: they must not refill the box
    ignoreSpeech.current = true;
    const saved = await onSend({ message: sent.text.trim(), attachments: sent.files });
    if (!saved) {
      restoreCommentAfterFailedSend(claimId, sent); // text and files come back so the user can try again
      setSendFailed(true);
    }
  };
  const doSendRef = useRef(doSend);
  doSendRef.current = doSend;

  const submit = () => {
    if (speech.listening) {
      // the last spoken words are still being turned into text: stop, wait for them, then send
      sendAfterVoice.current = true;
      setFinishingVoice(true);
      speech.stop();
      voiceTimer.current = setTimeout(() => finishVoiceSend(), VOICE_FINISH_TIMEOUT_MS);
      return;
    }
    void doSend();
  };

  const finishVoiceSend = () => {
    if (!sendAfterVoice.current) return;
    sendAfterVoice.current = false;
    if (voiceTimer.current) clearTimeout(voiceTimer.current);
    setFinishingVoice(false);
    void doSendRef.current();
  };

  // recording has ended, so every word is in the box
  useEffect(() => {
    if (!speech.listening) finishVoiceSend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.listening]);

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const action = commentKeyAction({ key: event.key, shiftKey: event.shiftKey, isComposing: event.nativeEvent.isComposing, enterSends });
    if (action === "send") {
      event.preventDefault();
      submit();
    } // "newline": the textarea adds the line itself
  };

  const onTextChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    if (speech.listening) {
      // typing ends the recording, and words still on their way are dropped, so they cannot overwrite what was typed
      ignoreSpeech.current = true;
      speech.stop();
    }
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
    ignoreSpeech.current = false;
    speech.start();
  };

  const onFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSend) submit();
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
          enterKeyHint={enterSends ? "send" : "enter"}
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

        <Button type="submit" size="icon" className="shrink-0 rounded-full" aria-label="Send comment" loading={sending || finishingVoice} disabled={!canSend}>
          <Send aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
