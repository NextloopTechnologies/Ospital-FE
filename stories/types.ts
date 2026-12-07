import type { ComponentType, ReactNode } from "react";

// Minimal Component Story Format (CSF 3) types. Story files are written so they work unchanged with
// Storybook (replace this import with `Meta`/`StoryObj` from "@storybook/react") and are rendered today
// by the in-app gallery at /design-system (development only), so no extra dependency is needed.
export type Meta<P = any> = {
  title: string;
  component: ComponentType<P>;
  /** One sentence for other developers: when to use the component and what to pass. */
  description?: string;
  args?: Partial<P>;
};

export type StoryObj<P = any> = {
  name?: string;
  args?: Partial<P>;
  /** Called as a React component, so stories may use hooks for local state. */
  render?: (args: P) => ReactNode;
  /** What the story demonstrates (shown under the preview in the gallery). */
  note?: string;
};

export type StoryModule = {
  default: Meta;
  [story: string]: any;
};
