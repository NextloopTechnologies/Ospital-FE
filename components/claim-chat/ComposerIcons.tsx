import { micIcon, uploadFileIcon } from "@/assets";
import { cn } from "@/lib/utils";

// The attach and microphone icons from the design (teal artwork in /assets), used in the round buttons
// of the AI Chat box and the Comments and history box. They are 16-20px images, so a plain <img> is enough.

export function AttachIcon() {
  return <img src={uploadFileIcon.src} alt="" width={20} height={20} className="pointer-events-none size-5" />;
}

/** `active` (recording): the button is red, so the teal artwork is turned white to stay visible. */
export function MicIcon({ active = false }: { active?: boolean }) {
  return <img src={micIcon.src} alt="" width={16} height={16} className={cn("pointer-events-none size-4", active && "brightness-0 invert")} />;
}
