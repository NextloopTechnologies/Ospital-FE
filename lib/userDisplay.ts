/** "Hemant Rajput" -> "HR", "Super Admin" -> "SA", "madonna" -> "M". */
export const initialsOf = (name?: string | null) => {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
};

/** "SUPER_ADMIN" -> "Super Admin" */
export const roleLabel = (role?: string | null) =>
  role ? role.replace(/_/g, " ").toLowerCase().replace(/(^|\s)\w/g, (c) => c.toUpperCase()) : "";

/** "Showing 1–8 of 8 claims"; "" when there is nothing to show. */
export const showingRange = (page: number, pageSize: number, shown: number, total: number, noun = "claims") => {
  if (!total || !shown) return "";
  const from = (page - 1) * pageSize + 1;
  return `Showing ${from}–${from + shown - 1} of ${total} ${noun}`;
};
