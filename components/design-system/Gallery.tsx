"use client";
import { createElement } from "react";
import { STORY_MODULES } from "@/stories";
import { colors, contrastPairs, contrastRatio } from "@/theme/tokens";
import type { StoryObj } from "@/stories/types";

const words = (name: string) => name.replace(/([a-z])([A-Z])/g, "$1 $2");

function StoryPreview({ story, baseArgs, component }: { story: StoryObj; baseArgs: object; component: any }) {
  const args = { ...baseArgs, ...story.args };
  return story.render ? createElement(story.render as any, args) : createElement(component, args);
}

function Tokens() {
  const light = colors.light;
  return (
    <section className="space-y-4" aria-labelledby="ds-tokens">
      <h2 id="ds-tokens" className="text-xl font-bold">
        Colour tokens and contrast
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {Object.entries(light).map(([name, hex]) => (
          <div key={name} className="rounded-lg border bg-card p-2 text-xs">
            <div className="mb-2 h-10 rounded border" style={{ backgroundColor: hex }} />
            <div className="font-semibold">{name}</div>
            <div className="text-muted-foreground">{hex}</div>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <caption className="p-3 text-left font-semibold">WCAG AA contrast (light theme)</caption>
          <thead>
            <tr className="bg-primary text-primary-foreground">
              <th className="px-3 py-2 text-left">Pair</th>
              <th className="px-3 py-2 text-left">Ratio</th>
              <th className="px-3 py-2 text-left">Needs</th>
              <th className="px-3 py-2 text-left">Result</th>
            </tr>
          </thead>
          <tbody>
            {contrastPairs.map((pair) => {
              const ratio = contrastRatio(light[pair.fg], light[pair.bg]);
              const pass = ratio >= pair.min;
              return (
                <tr key={pair.name} className="border-t">
                  <td className="px-3 py-2">{pair.name}</td>
                  <td className="px-3 py-2">{ratio.toFixed(2)}:1</td>
                  <td className="px-3 py-2">{pair.min}:1</td>
                  <td className="px-3 py-2 font-semibold">{pass ? "Pass" : "Fail"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Gallery() {
  return (
    <div className="mx-auto max-w-5xl space-y-10 p-4 md:p-6">
      <header>
        <h1 className="text-[28px] font-bold leading-tight">Design system</h1>
        <p className="text-sm text-muted-foreground">
          Shared components and tokens. Tab through the controls to check the focus ring; resize to 768px for tablet.
        </p>
      </header>
      <Tokens />
      {STORY_MODULES.map((mod) => {
        const stories = (Object.entries(mod).filter(([key]) => key !== "default") as [string, StoryObj][]).sort(([a], [b]) =>
          a === "Default" ? -1 : b === "Default" ? 1 : a.localeCompare(b)
        );
        return (
          <section key={mod.default.title} className="space-y-4" aria-label={mod.default.title}>
            <div>
              <h2 className="text-xl font-bold">{mod.default.title}</h2>
              {mod.default.description && <p className="text-sm text-muted-foreground">{mod.default.description}</p>}
            </div>
            {stories.map(([key, story]) => (
              <div key={key} className="rounded-xl border bg-card p-4 shadow-card">
                <h3 className="mb-3 text-sm font-semibold">{story.name ?? words(key)}</h3>
                <StoryPreview story={story} baseArgs={mod.default.args ?? {}} component={mod.default.component} />
                {story.note && <p className="mt-3 text-xs text-muted-foreground">{story.note}</p>}
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
