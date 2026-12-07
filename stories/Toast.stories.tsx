import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import type { Meta, StoryObj } from "./types";

const meta: Meta = {
  title: "Feedback/Toast",
  component: Toaster,
  description: "Use sonner's toast.success / error / warning / info. The root layout already mounts the Toaster.",
};
export default meta;

export const Types: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Button variant="outline" onClick={() => toast.success("Claim saved")}>
        Success
      </Button>
      <Button variant="outline" onClick={() => toast.error("Could not save the claim")}>
        Error
      </Button>
      <Button variant="outline" onClick={() => toast.warning("Pre-auth timer is past half-way")}>
        Warning
      </Button>
      <Button variant="outline" onClick={() => toast.info("Report is ready")}>
        Info
      </Button>
    </div>
  ),
  note: "Each type has its own icon and a close button; toasts are announced to screen readers.",
};
