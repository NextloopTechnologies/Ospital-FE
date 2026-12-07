/** Where keyboard focus goes from a tab: arrows wrap, Home/End jump, disabled tabs are skipped. Null = key not handled. */
export function nextEnabledTab(key: string, current: number, count: number, disabled: number[] = []): number | null {
  const enabled = Array.from({ length: count }, (_, i) => i).filter((i) => !disabled.includes(i));
  if (enabled.length === 0) return null;
  if (key === "Home") return enabled[0];
  if (key === "End") return enabled[enabled.length - 1];
  if (key !== "ArrowRight" && key !== "ArrowLeft") return null;
  const step = key === "ArrowRight" ? 1 : -1;
  for (let n = 1; n <= count; n++) {
    const candidate = (current + step * n + count * n) % count;
    if (!disabled.includes(candidate)) return candidate;
  }
  return null;
}
