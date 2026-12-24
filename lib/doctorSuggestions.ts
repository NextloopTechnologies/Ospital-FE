// Doctor name suggestions for the pre-auth form. Pure functions, no React.

export const MAX_SUGGESTIONS = 8;

/** The name without "Dr." and extra spaces, lower case, so "DR.  Rao" and "Dr. Rao" are the same person. */
const bare = (name: string) => name.trim().replace(/^dr\b\.?\s*/i, "").replace(/\s+/g, " ").toLowerCase();

/** Each doctor once, in the order first seen. Empty values and a lone "Dr." are left out. */
export function uniqueDoctorNames(names: unknown[]): string[] {
  const seen = new Map<string, string>();
  for (const name of names) {
    if (typeof name !== "string" || !bare(name)) continue;
    if (!seen.has(bare(name))) seen.set(bare(name), name.trim().replace(/\s+/g, " "));
  }
  return [...seen.values()];
}

/** Names containing what was typed. Nothing typed (or only "Dr.") suggests nothing. */
export function matchDoctors(names: string[], typed: string): string[] {
  const wanted = bare(typed);
  if (!wanted) return [];
  return names.filter((name) => bare(name).includes(wanted) && name !== typed).slice(0, MAX_SUGGESTIONS);
}
