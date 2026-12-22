import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ActionDialog,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  type ActionDialogProps,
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

// ---- ActionDialog: the dialog with actions that feature dialogs (OPD Appointments) are built on, confirmations included

function ActionDemo({ label, ...props }: { label: string } & Partial<ActionDialogProps>) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const save = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setOpen(false);
    }, 1500);
  };
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <ActionDialog
        title="Move the 10:20 booking"
        description="Asha Kadam · Dr. Meera Joshi. A reason is required."
        secondaryAction={{ label: "Back", onClick: () => setOpen(false) }}
        primaryAction={{ label: "Move booking", onClick: save }}
        {...props}
        open={open}
        loading={loading}
        onClose={() => setOpen(false)}
      >
        {props.children ?? (
          <Field label="Note" id={`note-${label}`}>
            <Input placeholder="Optional" />
          </Field>
        )}
      </ActionDialog>
    </>
  );
}

export const ActionDialogs: StoryObj = {
  name: "ActionDialog",
  render: () => {
    const [confirmOpen, setConfirmOpen] = useState(false);
    return (
      <div className="flex flex-wrap gap-3">
        <ActionDemo label="Title and content only" primaryAction={undefined} secondaryAction={undefined} />
        <ActionDemo label="Primary and secondary (saves for 1.5 s)" />
        <ActionDemo label="Long form (body scrolls)" size="lg">
          {Array.from({ length: 14 }, (_, i) => (
            <Field key={i} label={`Field ${i + 1}`} id={`long-${i}`}>
              <Input />
            </Field>
          ))}
        </ActionDemo>
        <ActionDemo label="Primary disabled" primaryAction={{ label: "Move booking", onClick: () => {}, disabled: true }} />
        <ActionDemo label="Backdrop and Esc do not close; no X" closeOnBackdrop={false} closeOnEscape={false} showCloseButton={false} />
        <Button variant="outline" onClick={() => setConfirmOpen(true)}>
          Confirmation (size sm, destructive)
        </Button>
        <ActionDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          size="sm"
          title="Remove from the wait list?"
          description="Sunanda Jadhav will no longer be offered a cancelled slot today."
          secondaryAction={{ label: "Back", onClick: () => setConfirmOpen(false) }}
          primaryAction={{ label: "Remove", variant: "destructive", onClick: () => setConfirmOpen(false) }}
        />
      </div>
    );
  },
  note: "Pass the form as children; validation and API calls stay in the feature. While loading the primary action spins, the others are disabled and the dialog cannot be closed. Only the body scrolls, so the actions stay visible.",
};
