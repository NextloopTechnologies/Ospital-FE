// Claim parsing service used by the AI Chat tab. The UI only talks to `claimParser`, so replacing the mock with
// the real backend means implementing `ClaimParser` once and changing the single assignment at the bottom.
import type { DraftKey, ExtractedFields } from "@/lib/claimDraft";
import { mockClaimParser } from "@/services/claimParser.mock";

export type ChatLanguage = "en" | "hi" | "mr";

export const CHAT_LANGUAGES: { value: ChatLanguage; label: string; name: string; speechLang: string }[] = [
  { value: "en", label: "EN", name: "English", speechLang: "en-IN" },
  { value: "hi", label: "HI", name: "Hindi", speechLang: "hi-IN" },
  { value: "mr", label: "MR", name: "Marathi", speechLang: "mr-IN" },
];

/** File details only. The file itself is not sent and its contents are not read. */
export type ParseAttachment = { name: string; size: number; type: string };

export type ClaimParseRequest = {
  message: string;
  language: ChatLanguage;
  attachment?: ParseAttachment;
  /** fields already captured, so a backend can ask for what is missing */
  knownFields?: ExtractedFields;
};

export type ClaimParseResponse = {
  success: boolean;
  /** short reply shown in the chat */
  message: string;
  /** only the fields that were identified (partial results are normal) */
  extractedFields: ExtractedFields;
  /** fields the parser could not find, optional: the UI also derives this from the form state */
  missingFields?: DraftKey[];
};

export interface ClaimParser {
  parse(request: ClaimParseRequest, options?: { signal?: AbortSignal }): Promise<ClaimParseResponse>;
}

/**
 * The parser the app uses. This is the mock. To integrate the backend, add an implementation of ClaimParser
 * (POST the request, return the response in the shape above) and assign it here.
 */
export const claimParser: ClaimParser = mockClaimParser;
