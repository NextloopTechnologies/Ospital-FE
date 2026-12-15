"use client";

import { useEffect, useRef } from "react";
import { Paperclip, Send, Sparkles, X } from "lucide-react";
import { AttachIcon, MicIcon } from "./ComposerIcons";
import { Button } from "@/components/ui/button";
import { CHAT_LANGUAGES, type ChatLanguage } from "@/services/claimParser";
import { DOCUMENT_FILE_ACCEPT } from "@/services/files";
import { cn } from "@/lib/utils";
import { EXAMPLE_PROMPT, PMJAY_PROMPT, type ChatMessage, type useClaimChat } from "./useClaimChat";
import { useSpeechRecognition } from "./useSpeechRecognition";

type Chat = ReturnType<typeof useClaimChat>;

const CHIP = "focus-ring rounded-full border border-primary bg-card px-3 py-1.5 text-xs font-bold text-primary-pressed outline-none transition-colors hover:bg-primary-tint disabled:cursor-not-allowed disabled:opacity-60 pointer-coarse:min-h-11";

function Bubble({ message }: { message: ChatMessage }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-primary px-4 py-3 text-sm text-primary-foreground">
          {message.text}
          {message.attachmentName && (
            <p className="mt-2 flex items-center gap-1.5 border-t border-primary-foreground/30 pt-2 text-xs">
              <Paperclip className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">{message.attachmentName}</span>
            </p>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-3">
      <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground" aria-hidden="true">
        <Sparkles className="size-4" />
      </span>
      <div
        className={cn(
          "max-w-[85%] break-words rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-foreground",
          message.tone === "error" ? "border border-critical bg-critical-bg text-critical-text" : "bg-primary-tint",
        )}
      >
        <span className="sr-only">Assistant: </span>
        <p className="whitespace-pre-wrap">{message.text}</p>
        {message.fields && (
          <ul className="mt-1 space-y-0.5">
            {message.fields.map((f) => (
              <li key={f.label} className="flex gap-1.5">
                <span aria-hidden="true">•</span>
                <span>
                  {f.label}: {f.value}
                </span>
              </li>
            ))}
          </ul>
        )}
        {message.footer && <p className="mt-3 whitespace-pre-wrap">{message.footer}</p>}
      </div>
    </div>
  );
}

export default function AiChatPanel({ chat, className }: { chat: Chat; className?: string }) {
  const { messages, input, setInput, language, setLanguage, attachment, attachmentError, attachFile, removeAttachment, pending, send } = chat;
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const voiceBase = useRef("");

  const speechLang = CHAT_LANGUAGES.find((l) => l.value === language)?.speechLang ?? "en-IN";
  const speech = useSpeechRecognition({
    lang: speechLang,
    // recognised text goes into the box so it can be edited before sending
    onTranscript: (transcript) => setInput([voiceBase.current, transcript].filter(Boolean).join(" ")),
  });

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages, pending]);

  const startVoice = () => {
    voiceBase.current = input.trim();
    speech.start();
    inputRef.current?.focus();
  };
  const toggleVoice = () => {
    if (speech.listening) return speech.stop();
    startVoice();
  };

  const canSend = input.trim() !== "" && !pending;
  const submit = () => {
    if (!canSend) return;
    if (speech.listening) speech.stop();
    void send();
  };

  const voiceMessage = speech.error;

  return (
    <section aria-label="AI Chat" className={cn("flex min-h-0 flex-col overflow-hidden rounded-xl bg-card shadow-card", className)}>
      <div role="log" aria-live="polite" aria-label="Conversation" className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((m) => (
          <Bubble key={m.id} message={m} />
        ))}
        {pending && (
          <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground" aria-hidden="true">
              <Sparkles className="size-4" />
            </span>
            Reading your message…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t px-4 pt-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={CHIP} disabled={pending} onClick={() => void send(EXAMPLE_PROMPT)}>
            Try an example
          </button>
          <button type="button" className={CHIP} disabled={pending} onClick={() => void send(PMJAY_PROMPT)}>
            PM-JAY planned admission
          </button>
          <button type="button" className={CHIP} disabled={pending || speech.listening} onClick={startVoice}>
            Add details by voice
          </button>
        </div>

        <div className="mt-2 min-h-5 text-xs" aria-live="polite">
          {speech.listening ? (
            <p className="flex items-center gap-2 font-bold text-critical-text">
              <span className="flex h-3 items-end gap-0.5" aria-hidden="true">
                {[2, 3, 1.5, 3, 2].map((h, i) => (
                  <span key={i} className="w-0.5 animate-pulse rounded bg-critical" style={{ height: `${h * 4}px`, animationDelay: `${i * 120}px` }} />
                ))}
              </span>
              Listening... speak now
            </p>
          ) : voiceMessage ? (
            <p role="alert" className="font-semibold text-critical-text">
              {voiceMessage}
            </p>
          ) : null}
          {attachmentError && (
            <p role="alert" className="font-semibold text-critical-text">
              {attachmentError}
            </p>
          )}
        </div>

        {attachment && (
          <p className="mt-1 inline-flex max-w-full items-center gap-2 rounded-full bg-primary-tint py-1 pl-3 pr-1 text-xs font-semibold text-primary-pressed">
            <Paperclip className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{attachment.name}</span>
            <button
              type="button"
              onClick={removeAttachment}
              aria-label={`Remove attachment ${attachment.name}`}
              className="focus-ring flex size-6 shrink-0 items-center justify-center rounded-full outline-none hover:bg-primary/10 pointer-coarse:size-8"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </p>
        )}

        <form
          className="flex items-end gap-2 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label className="sr-only" htmlFor="chat-language">
            Language
          </label>
          <select
            id="chat-language"
            value={language}
            onChange={(event) => {
              if (speech.listening) speech.stop();
              setLanguage(event.target.value as ChatLanguage);
            }}
            className="focus-ring h-10 shrink-0 rounded-lg border border-primary bg-primary-tint px-2 text-sm font-semibold text-foreground outline-none pointer-coarse:h-11"
          >
            {CHAT_LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label} · {l.name}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="chat-input">
            Describe the claim
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends, Shift+Enter adds a line; ignore Enter that confirms an input-method composition
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
            placeholder="Type or tap the mic to speak..."
            className="focus-ring max-h-32 min-h-10 min-w-0 flex-1 resize-none rounded-lg border border-primary bg-neutral-bg px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground pointer-coarse:min-h-11"
          />

          <input
            ref={fileRef}
            type="file"
            hidden
            accept={DOCUMENT_FILE_ACCEPT}
            aria-label="Attach a document"
            onChange={(event) => {
              attachFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
          <Button type="button" variant="outline" size="icon" className="shrink-0 rounded-full" aria-label="Attach a document" onClick={() => fileRef.current?.click()}>
            <AttachIcon />
          </Button>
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
          <Button type="submit" size="icon" className="shrink-0 rounded-full" aria-label="Send message" disabled={!canSend}>
            <Send aria-hidden="true" />
          </Button>
        </form>
      </div>
    </section>
  );
}
