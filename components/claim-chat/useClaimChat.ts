"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DRAFT_FIELDS,
  applyExtracted,
  formatAdmitted,
  formatEstimate,
  missingRequired,
  STATE_KEY,
  type DraftKey,
} from "@/lib/claimDraft";
import { INSURANCE_COMPANIES, TPA_OPTIONS } from "@/constants/menu";
import { claimParser as defaultParser, type ChatLanguage, type ClaimParser, type ParseAttachment } from "@/services/claimParser";
import { DOCUMENT_FILE_ACCEPT } from "@/services/files";

export type ChatMessage = {
  id: string;
  role: "user" | "ai";
  text: string;
  /** fields the AI filled, shown as a list under the text */
  fields?: { label: string; value: string }[];
  /** closing line, e.g. what is still missing */
  footer?: string;
  attachmentName?: string;
  tone?: "error";
};

export const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "ai",
  text: "Hi! Tell me about the claim in your own words, by typing or with the mic. I'll fill the form as a draft, and you confirm it before Create.",
  footer: "Tip: say the patient, doctor, payer, policy number, admission type and time, diagnosis and estimate.",
};

// Example inputs for the suggestion chips (what a user might type), not parser output.
export const EXAMPLE_PROMPT =
  "Patient Ramesh Kulkarni, Dr. Meera Joshi, Star Health insurance via Medi Assist, policy SH-20481-77, emergency admission today 10 am, diagnosis acute appendicitis, estimate Rs 85,000";
export const PMJAY_PROMPT =
  "Patient Sunita Patil, Dr. Anil Deshmukh, PM-JAY card 2021A-445566, planned admission tomorrow 9 am, diagnosis cataract, estimate Rs 30,000";

const ALLOWED_EXTENSIONS = DOCUMENT_FILE_ACCEPT.split(",");

/** Checks a chosen file against the same file types the claim form accepts. Returns an error message or "". */
export function validateAttachment(file: { name: string }): string {
  const lower = file.name.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))
    ? ""
    : `This file type is not supported. Use ${ALLOWED_EXTENSIONS.join(", ")}.`;
}

type Params = {
  claimInputs: Record<string, any>;
  setClaimInputs: (updater: (prev: any) => any) => void;
  /** Finds the real patient for a name the AI heard. Returns the patient id and display name, or null. */
  resolvePatient: (name: string) => Promise<{ id: string; name: string } | null>;
  /** State keys the user edited by hand; the chat never overwrites them. */
  manualKeys: ReadonlySet<string>;
  parser?: ClaimParser;
};

let messageCounter = 0;
const nextId = () => `m${++messageCounter}`;

/**
 * Chat state for the AI Chat tab. It lives in the component that also holds the form, so the conversation, the typed
 * text and the attachment survive switching between Fill Form and AI Chat. The claim fields themselves are NOT kept
 * here: results are written into the shared form state (`claimInputs`).
 */
export function useClaimChat({ claimInputs, setClaimInputs, resolvePatient, manualKeys, parser = defaultParser }: Params) {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState<ChatLanguage>("en");
  const [attachment, setAttachmentState] = useState<ParseAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState("");
  const [pending, setPending] = useState(false);

  const pendingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const inputsRef = useRef(claimInputs);
  inputsRef.current = claimInputs;

  // stop waiting for the parser when the page is left
  useEffect(() => () => abortRef.current?.abort(), []);

  const attachFile = useCallback((file: File | null) => {
    if (!file) return;
    const error = validateAttachment(file);
    setAttachmentError(error);
    setAttachmentState(error ? null : { name: file.name, size: file.size, type: file.type });
  }, []);

  const removeAttachment = useCallback(() => {
    setAttachmentState(null);
    setAttachmentError("");
  }, []);

  const send = useCallback(
    async (override?: string) => {
      const message = (override ?? input).trim();
      if (!message || pendingRef.current) return;

      pendingRef.current = true;
      setPending(true);
      const sentAttachment = attachment ? { name: attachment.name, size: attachment.size, type: attachment.type } : undefined;
      setMessages((prev) => [...prev, { id: nextId(), role: "user", text: message, attachmentName: sentAttachment?.name }]);
      setInput("");
      setAttachmentState(null);
      setAttachmentError("");

      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const response = await parser.parse(
          { message, language, attachment: sentAttachment },
          { signal: controller.signal },
        );

        const extracted = response.extractedFields ?? {};
        let patient: { id: string; name: string } | null = null;
        if (extracted.patientName && !manualKeys.has("patientId")) {
          try {
            patient = await resolvePatient(extracted.patientName);
          } catch {
            patient = null; // the patient lookup failing must not lose the rest of the details
          }
        }
        const options = {
          manualKeys,
          patientId: patient?.id,
          tpaOptions: TPA_OPTIONS,
          insuranceOptions: INSURANCE_COMPANIES,
        };
        const result = applyExtracted(inputsRef.current, extracted, options);
        setClaimInputs((prev) => applyExtracted(prev, extracted, options).next);

        const fields = result.applied.map((key) => ({
          label: DRAFT_FIELDS.find((f) => f.key === key)!.label,
          value: describeValue(key, result.next, patient?.name),
        }));
        const stillNeeded = missingRequired(result.next).map((f) => f.label);
        const notes: string[] = [];
        if (result.keptManual.length) {
          notes.push(`I kept what you entered yourself for: ${labelList(result.keptManual)}.`);
        }
        if (result.applied.includes("patient") && !patient) {
          notes.push(`I could not find “${extracted.patientName}” in your patient list. Pick or add them in the form.`);
        }
        if (result.unrecognised.length) {
          notes.push(`I could not use the value for: ${labelList(result.unrecognised)}. Please set it in the form.`);
        }
        const closing = fields.length
          ? stillNeeded.length
            ? `Still needed: ${stillNeeded.join(", ")}. Add them here, or tap “Review in form” to fill them in.`
            : "All required details are in. Tap “Review in form”, check every field, then press Create."
          : undefined;

        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            role: "ai",
            text: fields.length ? "Got it. I filled:" : response.message,
            fields: fields.length ? fields : undefined,
            footer: [...notes, closing].filter(Boolean).join("\n\n") || undefined,
            tone: response.success ? undefined : "error",
          },
        ]);
      } catch (error: any) {
        if (error?.name === "AbortError") return;
        // give the text back so the user can send it again
        setInput((current) => current || message);
        setMessages((prev) => [
          ...prev,
          { id: nextId(), role: "ai", tone: "error", text: "Sorry, I could not read that just now. Your message is back in the box, please send it again." },
        ]);
      } finally {
        abortRef.current = null;
        pendingRef.current = false;
        setPending(false);
      }
    },
    [input, attachment, language, parser, resolvePatient, manualKeys, setClaimInputs],
  );

  return {
    messages,
    input,
    setInput,
    language,
    setLanguage,
    attachment,
    attachmentError,
    attachFile,
    removeAttachment,
    pending,
    send,
  };
}

const labelList = (keys: DraftKey[]) => keys.map((k) => DRAFT_FIELDS.find((f) => f.key === k)!.label).join(", ");

function describeValue(key: DraftKey, inputs: Record<string, any>, patientName?: string): string {
  switch (key) {
    case "patient":
      return patientName || inputs.patientNameDraft || "";
    case "admittedOn":
      return formatAdmitted(inputs.dateOfAdmission);
    case "estimate":
      return formatEstimate(inputs.provisionalAmount);
    default:
      return String(inputs[STATE_KEY[key]] ?? "");
  }
}
