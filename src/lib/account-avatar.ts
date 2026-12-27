/**
 * One visible initial for a signed-in account avatar.
 * Prefers the display name; falls back to the email local part.
 */
export function accountAvatarInitial(label: string): string {
  const clean = label.trim();
  if (!clean) return "";
  const namePart = clean.includes("@") ? (clean.split("@")[0] ?? "") : clean;
  const source = namePart.trim() || clean;
  const first = Array.from(source)[0];
  return first ? first.toLocaleUpperCase() : "";
}
