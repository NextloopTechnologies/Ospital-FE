// MOCK claim parser for the AI Chat tab. It reads plain English text with simple patterns; it is not an AI model
// and does not read attachments or Hindi/Marathi text. Replace it with the backend through `claimParser`.
import { INSURANCE_COMPANIES, TPA_OPTIONS } from "@/constants/menu";
import { ADMISSION_TYPES, PAYER_TYPES, ROOM_CATEGORIES, type ExtractedFields } from "@/lib/claimDraft";
import type { ClaimParseRequest, ClaimParseResponse, ClaimParser } from "@/services/claimParser";

const MOCK_DELAY_MS = 600;

const tidy = (value: string) => value.replace(/\s+/g, " ").trim();
const titleCase = (value: string) =>
  value === value.toLowerCase() ? value.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : value;

// text up to the next comma, semicolon, full stop at the end of a sentence, line end or one of the given words
const UNTIL = String.raw`(?=\s*(?:,|;|\.\s|\.$|\n|$))`;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Finds the longest option named in the text (whole words, ignoring a trailing "TPA"). */
function findOption(options: string[], text: string): { option: string; start: number; end: number } | undefined {
  for (const option of [...options].sort((a, b) => b.length - a.length)) {
    const name = option.replace(/\s+tpa$/i, "");
    const match = new RegExp(String.raw`\b${escapeRegExp(name)}\b`, "i").exec(text);
    if (match) return { option, start: match.index, end: match.index + match[0].length };
  }
  return undefined;
}

function parseDateTime(text: string, now: Date): string | undefined {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let hasDate = true;

  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  const named = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(\d{4})\b/i);
  const slash = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (iso) day.setFullYear(+iso[1], +iso[2] - 1, +iso[3]);
  else if (named) day.setFullYear(+named[3], MONTHS.indexOf(named[2].toLowerCase()), +named[1]);
  else if (slash) day.setFullYear(+slash[3], +slash[2] - 1, +slash[1]);
  else if (/\byesterday\b/i.test(text)) day.setDate(day.getDate() - 1);
  else if (/\btomorrow\b/i.test(text)) day.setDate(day.getDate() + 1);
  else if (/\b(today|now)\b/i.test(text)) day.setDate(day.getDate());
  else hasDate = false;

  let hours: number | undefined;
  let minutes = 0;
  const meridiem = text.match(/\b(\d{1,2})(?::([0-5]\d))?\s*(am|pm)\b/i);
  const clock = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (meridiem) {
    hours = (+meridiem[1] % 12) + (meridiem[3].toLowerCase() === "pm" ? 12 : 0);
    minutes = meridiem[2] ? +meridiem[2] : 0;
  } else if (clock) {
    hours = +clock[1];
    minutes = +clock[2];
  }

  if (!hasDate && hours === undefined) return undefined;
  if (hours !== undefined) day.setHours(hours, minutes, 0, 0);
  return day.toISOString();
}

function parseEstimate(text: string): string | undefined {
  const match = text.match(
    /(?:estimate[d]?(?:\s+(?:is|of|cost|amount))?|cost|amount|₹|\brs\.?|\binr)\s*[:\-]?\s*(?:rs\.?|₹|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|k)?\b/i,
  );
  if (!match) return undefined;
  let amount = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(amount)) return undefined;
  const unit = match[2]?.toLowerCase();
  if (unit?.startsWith("lakh") || unit?.startsWith("lac")) amount *= 100000;
  else if (unit === "k") amount *= 1000;
  return String(Math.round(amount));
}

/** Pulls claim fields out of free text. Returns only what it found. */
export function extractClaimFields(input: string, now: Date = new Date()): ExtractedFields {
  const text = input.replace(/\r/g, "");
  const out: ExtractedFields = {};

  const patient = text.match(new RegExp(String.raw`\bpatient(?:\s+name)?\s*(?:is\s+|:\s*)?([^,;\n]+?)(?=\s*(?:,|;|\n|$|\s\b(?:dr|doctor|under)\b))`, "i"));
  if (patient && tidy(patient[1])) out.patientName = titleCase(tidy(patient[1]).replace(/\.$/, ""));

  const doctor = text.match(new RegExp(String.raw`\b(?:dr\.?|doctor)\s+([^,;\n]+?)${UNTIL}`, "i"));
  if (doctor && tidy(doctor[1])) out.doctorName = `Dr. ${titleCase(tidy(doctor[1]).replace(/\.$/, ""))}`;

  for (const match of text.matchAll(/\b(?:policy|beneficiary|card)(?:\s*(?:no\.?|number|id))?\s*(?:is\s+|:\s*|#\s*)?([A-Z0-9][A-Z0-9/-]{3,})/gi)) {
    if (/\d/.test(match[1])) {
      out.policyNumber = match[1].toUpperCase();
      break;
    }
  }

  if (/\bemergency\b/i.test(text)) out.admissionType = ADMISSION_TYPES[0];
  else if (/\b(planned|elective|scheduled)\b/i.test(text)) out.admissionType = ADMISSION_TYPES[1];

  const insuranceHit = findOption(INSURANCE_COMPANIES, text);
  const insurance = insuranceHit?.option;
  if (insurance) out.insuranceCompany = insurance;
  // look for the TPA in what is left, so "Star Health insurance" is not read as "Health Insurance TPA"
  const rest = insuranceHit ? text.slice(0, insuranceHit.start) + " ".repeat(insuranceHit.end - insuranceHit.start) + text.slice(insuranceHit.end) : text;
  const tpa = findOption(TPA_OPTIONS, rest)?.option;
  if (tpa) out.tpaName = tpa;

  if (/\bpm-?\s?jay\b|\bayushman\b/i.test(text)) out.payerType = PAYER_TYPES[1];
  else if (/\b(cash|self[- ]?pay)\b/i.test(text)) out.payerType = PAYER_TYPES[2];
  else if (tpa || insurance || /\b(insurance|tpa|mediclaim|cashless)\b/i.test(text)) out.payerType = PAYER_TYPES[0];

  const room = text.match(/\b(general ward|semi[- ]?private|private|icu)\b/i);
  if (room) {
    const name = room[1].toLowerCase().replace(/[- ]/g, "");
    out.roomCategory = ROOM_CATEGORIES.find((r) => r.toLowerCase().replace(/[- ]/g, "") === name);
  }

  const diagnosis = text.match(new RegExp(String.raw`\bdiagnos(?:is|ed(?:\s+with)?)\s*(?:is\s+|:\s*)?([^,;\n]+?)(?=\s*(?:,|;|\.\s|\.$|\n|$|\s\b(?:estimate|estimated|cost)\b))`, "i"));
  if (diagnosis && tidy(diagnosis[1])) out.diagnosis = tidy(diagnosis[1]).replace(/^./, (c) => c.toUpperCase());

  const admitted = parseDateTime(text, now);
  if (admitted) out.admissionDateTime = admitted;

  const estimate = parseEstimate(text);
  if (estimate) out.estimate = estimate;

  for (const key of Object.keys(out) as (keyof ExtractedFields)[]) if (!out[key]) delete out[key];
  return out;
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });

export const mockClaimParser: ClaimParser = {
  async parse(request: ClaimParseRequest, options?: { signal?: AbortSignal }): Promise<ClaimParseResponse> {
    await wait(MOCK_DELAY_MS, options?.signal);
    const extractedFields = extractClaimFields(request.message);
    const count = Object.keys(extractedFields).length;
    const note = request.attachment ? ` I can see you attached "${request.attachment.name}", but this preview cannot read documents.` : "";
    if (count === 0) {
      return {
        success: false,
        extractedFields,
        message:
          `I could not find any claim details in that. Try naming the patient, doctor, payer, policy number, admission type, diagnosis or estimate.` +
          (request.language !== "en" ? " This preview understands English text only." : "") +
          note,
      };
    }
    return { success: true, extractedFields, message: `Got it.${note}` };
  },
};
