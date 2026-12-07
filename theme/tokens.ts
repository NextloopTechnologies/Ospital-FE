// Single source of truth for the design tokens (CareOS clinical design system, teal palette).
// app/globals.css exposes the same values as CSS variables for Tailwind; tests/design-system.test.mts
// fails if the two drift apart, and checks the WCAG contrast of the text/background pairs below.

export const colors = {
  light: {
    primary: "#00687D",
    primaryPressed: "#0E4F5C",
    primaryTint: "#E0F2F4",
    link: "#005EB8",
    page: "#F0F4F5",
    surface: "#FFFFFF",
    text: "#212B32",
    textSecondary: "#4C6272",
    controlBorder: "#4C6272",
    divider: "#D8DDE0",
    focus: "#FFEB3B",
    critical: "#C8241A",
    criticalBg: "#FDECEA",
    criticalText: "#8A1810",
    warning: "#FFB81C",
    warningBg: "#FFF4D6",
    warningText: "#6B3A00",
    info: "#005EB8",
    infoBg: "#E5F0FA",
    infoText: "#003F7D",
    success: "#007F3B",
    successBg: "#E3F4EA",
    successText: "#005A2A",
    neutralBg: "#EDF0F2",
    neutralText: "#3B4A55",
  },
  night: {
    primary: "#5CC8D4",
    primaryPressed: "#38A8B5",
    primaryTint: "#263F45",
    link: "#8AB8F0",
    page: "#121A1F",
    surface: "#1B252B",
    text: "#E6ECEF",
    textSecondary: "#A9B6BE",
    controlBorder: "#7D8D97",
    divider: "#3A4A54",
    focus: "#FFEB3B",
    critical: "#FF8A80",
    criticalBg: "#492B2A",
    criticalText: "#FFB8B0",
    warning: "#FFC94D",
    warningBg: "#463A20",
    warningText: "#FFE0A0",
    info: "#8AB8F0",
    infoBg: "#24384D",
    infoText: "#B8D5F8",
    success: "#5FD08A",
    successBg: "#203D2E",
    successText: "#A4E8BC",
    neutralBg: "#303A40",
    neutralText: "#E1E8EC",
  },
} as const;

export type ColorToken = keyof typeof colors.light;

export const typography = {
  fontFamily: "'Noto Sans', 'Noto Sans Devanagari', system-ui, sans-serif",
  size: { caption: 12, helper: 12, label: 14, body: 14, bodyLarge: 16, h3: 18, h2: 21, h1: 28 },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  lineHeight: { tight: 1.25, snug: 1.3, body: 1.55 },
} as const;

/** 4px base scale, in px. */
export const spacing = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40 } as const;

export const radius = { sm: 6, md: 8, lg: 10, xl: 14, full: 9999 } as const;

export const borderWidth = { thin: 1, thick: 2 } as const;

export const shadow = {
  card: "0 8px 28px rgba(26,49,58,.07)",
  overlay: "0 16px 40px rgba(26,49,58,.18)",
} as const;

/** Component dimensions in px. Touch targets are at least 44 on tablets. */
export const sizes = {
  controlHeight: 40,
  controlHeightSm: 32,
  touchTarget: 44,
  sidebarWidth: 200,
  headerHeight: 56,
} as const;

// Text/background pairs that must meet WCAG AA. min is 4.5 for text, 3 for large text and UI boundaries.
export type ContrastPair = { name: string; fg: ColorToken; bg: ColorToken; min: number };

export const contrastPairs: ContrastPair[] = [
  { name: "body text on surface", fg: "text", bg: "surface", min: 4.5 },
  { name: "body text on page", fg: "text", bg: "page", min: 4.5 },
  { name: "secondary text on surface", fg: "textSecondary", bg: "surface", min: 4.5 },
  { name: "secondary text on page", fg: "textSecondary", bg: "page", min: 4.5 },
  { name: "link on surface", fg: "link", bg: "surface", min: 4.5 },
  { name: "primary text on surface", fg: "primary", bg: "surface", min: 4.5 },
  { name: "primary on primary tint (selected tab/row)", fg: "primary", bg: "primaryTint", min: 4.5 },
  { name: "control border on surface (UI boundary)", fg: "controlBorder", bg: "surface", min: 3 },
  { name: "primary on surface (focus/UI boundary)", fg: "primary", bg: "surface", min: 3 },
  { name: "critical text on critical bg", fg: "criticalText", bg: "criticalBg", min: 4.5 },
  { name: "warning text on warning bg", fg: "warningText", bg: "warningBg", min: 4.5 },
  { name: "info text on info bg", fg: "infoText", bg: "infoBg", min: 4.5 },
  { name: "success text on success bg", fg: "successText", bg: "successBg", min: 4.5 },
  { name: "neutral text on neutral bg", fg: "neutralText", bg: "neutralBg", min: 4.5 },
  { name: "critical on surface (icon/boundary)", fg: "critical", bg: "surface", min: 3 },
  { name: "success on surface (icon/boundary)", fg: "success", bg: "surface", min: 3 },
  { name: "info on surface (icon/boundary)", fg: "info", bg: "surface", min: 3 },
];

/** Light theme only: white text on a solid brand/semantic colour (buttons, banners). The night theme uses dark text on solids (`onSolidNight`). */
export const solidWhitePairs: { name: string; bg: ColorToken; min: number }[] = [
  { name: "white on primary (button)", bg: "primary", min: 4.5 },
  { name: "white on primary-pressed (hover)", bg: "primaryPressed", min: 4.5 },
  { name: "white on critical (destructive button)", bg: "critical", min: 4.5 },
  { name: "white on success (banner)", bg: "success", min: 4.5 },
  { name: "white on info (banner)", bg: "info", min: 4.5 },
];

/** Night theme: text on solid primary/semantic fills. */
export const onSolidNight = "#102126";

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

/** WCAG 2.x contrast ratio between two #rrggbb colours, 1 to 21. */
export const contrastRatio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
