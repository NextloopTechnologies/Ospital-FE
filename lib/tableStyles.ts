// Shared look for the list tables (claims, settlements, users): teal header, light row dividers.
export const TABLE_WRAPPER = "overflow-x-auto rounded-xl border bg-card";
export const TH_STYLE = {
  position: "sticky" as const,
  top: 0,
  backgroundColor: "var(--primary)",
  color: "var(--primary-foreground)",
  zIndex: 10,
};
export const TH = "border-b py-3 px-2.5 text-left text-sm font-semibold whitespace-nowrap";
export const TH_CENTER = "border-b py-3 px-2.5 text-center text-sm font-semibold whitespace-nowrap";
export const TD = "border-b py-3 px-2.5 text-sm";
export const TD_NOWRAP = `${TD} whitespace-nowrap`;
/** boxed icon button used for the row actions (view / edit / delete) */
export const ROW_ICON_BUTTON = "inline-flex size-8 items-center justify-center rounded-md border";
