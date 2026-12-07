import { useState } from "react";
import { Tabs } from "@/components/Tabs";
import type { Meta, StoryObj } from "./types";

const meta: Meta<React.ComponentProps<typeof Tabs>> = {
  title: "Navigation/Tabs",
  component: Tabs,
  description: "Claim workspace tab strip. Arrow keys, Home and End move between tabs; disabled tabs are skipped.",
};
export default meta;

const LABELS = ["Patient details", "Documents", "Query", "Settlement"];

export const Default: StoryObj = {
  render: () => {
    const [active, setActive] = useState(0);
    return (
      <div>
        <Tabs labels={LABELS} activeTab={active} onTabChange={setActive} />
        <p className="p-4 text-sm text-muted-foreground">Showing: {LABELS[active]}</p>
      </div>
    );
  },
};

export const WithDisabledTab: StoryObj = {
  render: () => {
    const [active, setActive] = useState(0);
    return <Tabs labels={LABELS} activeTab={active} onTabChange={setActive} disabledTabs={[2]} />;
  },
  note: "Settlement stays unavailable until the claim reaches that stage.",
};

export const Narrow: StoryObj = {
  render: () => {
    const [active, setActive] = useState(0);
    return (
      <div className="w-72 rounded-lg border">
        <Tabs labels={LABELS} activeTab={active} onTabChange={setActive} />
      </div>
    );
  },
  note: "In a narrow container the strip scrolls sideways instead of wrapping.",
};
