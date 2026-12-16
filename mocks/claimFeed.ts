// MOCK comments and history for the Claim Detail page. Replace by mapping the Claim API response into FeedItem[].
import type { CommentFeedItem, CommentSenderRole, FeedAttachment, FeedItem, HistoryFeedItem } from "@/types/claimFeed";

const history = (id: string, createdAt: string, sender: string, eventDescription: string, channel: string | null = null): HistoryFeedItem => ({
  id,
  type: "history",
  createdAt,
  sender: { name: sender },
  eventDescription,
  channel,
});

const comment = (
  id: string,
  createdAt: string,
  sender: string,
  role: CommentSenderRole,
  message: string,
  options: { mine?: boolean; files?: string[] } = {},
): CommentFeedItem => ({
  id,
  type: "comment",
  createdAt,
  sender: { name: sender, role },
  message,
  attachments: (options.files ?? []).map((fileName, i): FeedAttachment => ({ id: `${id}-f${i + 1}`, fileName })),
  isCurrentUser: !!options.mine,
});

/** 26 items over several days, oldest first, so the feed has more than one page. */
export function buildDemoFeed(): FeedItem[] {
  return [
    history("f01", "2026-10-22T09:05:00", "Hemant R. (HD)", "Case opened via Hospital desk", "Web"),
    comment("f02", "2026-10-22T09:12:00", "Hemant R. (HD)", "hospital", "Patient admitted this morning with acute abdominal pain. Pre-auth request is ready.", { mine: true }),
    history("f03", "2026-10-22T09:40:00", "Hemant R. (HD)", "Documents added via Web"),
    comment("f04", "2026-10-22T10:02:00", "Asha Verma", "claims_team", "Thanks, received. I am checking the documents now.", { files: ["pre-auth-checklist.pdf"] }),
    history("f05", "2026-10-22T10:30:00", "Claims team", "Assignee changed via Web"),
    history("f06", "2026-10-22T11:15:00", "Claims team", "Status: Pre-auth sent via Web"),
    comment("f07", "2026-10-23T09:20:00", "Asha Verma", "claims_team", "TPA has asked for the ultrasound report and the doctor's notes. Please upload them.", {}),
    comment("f08", "2026-10-23T09:45:00", "Hemant R. (HD)", "hospital", "Uploading the ultrasound report now.", { mine: true, files: ["ultrasound-report.jpg", "doctor-notes.docx"] }),
    history("f09", "2026-10-23T09:46:00", "Hemant R. (HD)", "Documents added via Web"),
    comment("f10", "2026-10-23T14:05:00", "Dr. Rajesh Panda", "hospital", "Diagnosis is cholelithiasis. Surgery is planned within two days if approved."),
    history("f11", "2026-10-23T16:30:00", "Claims team", "Status: Query raised via Web"),
    comment("f12", "2026-10-23T16:41:00", "Asha Verma", "claims_team", "The TPA query is about the previous admission history. Can you confirm there was none?"),
    comment("f13", "2026-10-24T08:50:00", "Hemant R. (HD)", "hospital", "Confirmed, there is no earlier admission. Reply attached.", { mine: true, files: ["no-previous-admission-declaration.pdf"] }),
    history("f14", "2026-10-24T09:00:00", "Claims team", "Status: Query reply sent via Web"),
    comment("f15", "2026-10-24T11:20:00", "Assistant", "assistant", "Reminder: the payer decision time limit is close. I will let you know when the TPA responds."),
    history("f16", "2026-10-24T21:55:00", "Claims team", "Status: Rejected via Web"),
    history("f17", "2026-10-24T22:00:00", "Hemant R. (HD)", "Case opened via Hospital desk", "Web"),
    comment("f18", "2026-10-24T22:01:00", "Assistant", "assistant", "Hi! Tell me about the claim"),
    comment("f19", "2026-10-24T22:02:00", "Hemant R. (HD)", "hospital", "Hyy", { mine: true }),
    comment("f20", "2026-10-26T10:10:00", "Asha Verma", "claims_team", "The rejection reason is incomplete investigation reports. Please send the blood report and the clinic paper again, with a clear scan.\nSecond line: use the file names from the list."),
    comment("f21", "2026-10-26T10:35:00", "Hemant R. (HD)", "hospital", "", { mine: true, files: ["blood-report-with-a-very-long-file-name-for-testing-the-layout-of-the-bubble-2026-10-26.pdf"] }),
    history("f22", "2026-10-26T10:36:00", "Hemant R. (HD)", "Documents added via Web"),
    history("f23", "2026-10-27T09:00:00", "Claims team", "Status: Pre-auth sent via Web"),
    comment("f24", "2026-10-30T15:25:00", "Asha Verma", "claims_team", "TPA One has approved the pre-auth for ₹1,80,000.", { files: ["approval-letter.pdf"] }),
    history("f25", "2026-10-30T15:26:00", "Claims team", "Status: Approved via Web"),
    comment("f26", "2026-11-02T08:15:00", "Hemant R. (HD)", "hospital", "Thank you. Patient will be admitted tomorrow.", { mine: true }),
  ];
}
