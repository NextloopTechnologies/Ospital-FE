import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Meta, StoryObj } from "./types";

const meta: Meta = {
  title: "Feedback/Dialog",
  component: Dialog,
  description: "Header, body and footer layout. size = sm | md | lg | xl; close with Esc, the X button, or Cancel.",
};
export default meta;

function Demo({ size, label }: { size: "sm" | "md" | "lg" | "xl"; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size={size}>
          <DialogHeader>
            <DialogTitle>Add query reply</DialogTitle>
            <DialogDescription>The TPA will see this reply on the claim.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Field label="Reply" id={`reply-${size}`} required>
              <Input placeholder="Type the reply" />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setOpen(false)}>Send reply</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export const Sizes: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Demo size="sm" label="Small" />
      <Demo size="md" label="Medium" />
      <Demo size="lg" label="Large" />
    </div>
  ),
  note: "On a phone or tablet the dialog fills the width minus a margin and scrolls if it is taller than the screen.",
};
