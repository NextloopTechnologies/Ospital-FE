import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Meta, StoryObj } from "./types";

const meta: Meta<React.ComponentProps<typeof Button>> = {
  title: "Form/Button",
  component: Button,
  description: "Primary action per screen, secondary and outlined for the rest, text for low-emphasis links.",
};
export default meta;

export const Default: StoryObj = { args: { children: "Save details" } };

export const Variants: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Button>Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">Outlined</Button>
      <Button variant="text">Text</Button>
      <Button variant="destructive">Delete</Button>
    </div>
  ),
};

export const Sizes: StoryObj = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm">Small</Button>
      <Button>Default</Button>
      <Button size="lg">Large</Button>
    </div>
  ),
  note: "Touch devices get at least 44px height automatically (pointer: coarse).",
};

export const WithIcon: StoryObj = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>
        <Plus /> New claim
      </Button>
      <Button variant="outline" size="icon" aria-label="Delete claim">
        <Trash2 />
      </Button>
    </div>
  ),
  note: "Icon-only buttons need an aria-label.",
};

export const Disabled: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Button disabled>Primary</Button>
      <Button variant="outline" disabled>
        Outlined
      </Button>
    </div>
  ),
};

export const Loading: StoryObj = {
  render: () => (
    <Button loading aria-live="polite">
      Saving
    </Button>
  ),
  note: "loading disables the button, shows a spinner and sets aria-busy.",
};

export const Focus: StoryObj = {
  render: () => <Button>Press Tab to see the focus ring</Button>,
  note: "Hover and keyboard focus use the shared focus-ring (dark ring with a yellow halo).",
};
