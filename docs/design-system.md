# Design system

Teal clinical theme (CareOS design system) shared by every Claim Desk screen.

## Where things live

| What | Where |
| --- | --- |
| Token values (colours, type, spacing, radius, shadow, sizes) and the WCAG contrast helper | `theme/tokens.ts` |
| The same colours as CSS variables, mapped to Tailwind classes (`bg-primary`, `text-success-text`, ...) | `app/globals.css` (`:root` light, `.dark` night) |
| Shared components | `components/ui/*` (Button, Input, Textarea, Field, Select, Checkbox, RadioGroup, Table, Dialog, Sonner toasts, StatusChip), `components/Tabs.tsx`, `components/StatusPill.tsx` |
| Stories | `stories/*.stories.tsx` (registered in `stories/index.ts`) |
| Gallery (development only) | `/design-system` |
| Tests | `tests/design-system.test.mts` (+ `.snapshot`) |

## Rules

- Use theme classes (`bg-primary`, `text-muted-foreground`, `border-input`, `bg-success-bg`), never hex values. A test fails if a hex appears in `components/ui`.
- Changing a colour: edit `theme/tokens.ts` **and** `app/globals.css`. The tests fail if they differ or if a pair drops below WCAG AA.
- Status always has colour + icon + word: use `StatusChip` (tones: success, pending, progress, completed, failed, warning, inactive, info, neutral). For claim statuses use `StatusPill`; its tone map is `STATUS_TONE` in `lib/claimStatus.ts`.
- Use `Field` for label, helper text and error. Mark required fields with the word "Required".
- Focus: add the `focus-ring` class to custom interactive elements.
- Touch: controls grow to 44px on touch screens via the `pointer-coarse:` variant.

## Stories

Stories use Component Story Format and the local types in `stories/types.ts`. To move to Storybook later, install it and import `Meta`/`StoryObj` from `@storybook/react` in place of `./types`.

## Tests

```
node --no-warnings --import ./tests/register-hooks.mjs --test tests/*.test.mts
```

Update markup snapshots only after reviewing the diff: `--test-update-snapshots`.
