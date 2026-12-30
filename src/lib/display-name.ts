/**
 * Splits a display name like "Trung Kiên (Bếp Lạnh)" into a primary name and an
 * optional role so stage UIs can render the name large without truncation.
 */
export function splitDisplayName(raw: string): { main: string; role: string | null } {
  const name = raw.trim();
  const match = name.match(/^(.*?)\s*[(\[]([^)\]]+)[)\]]\s*$/);
  if (match && match[1].trim().length > 0) {
    return { main: match[1].trim(), role: match[2].trim() };
  }
  const dashMatch = name.match(/^(.+?)\s+[-–•|]\s+(.+)$/);
  if (dashMatch) {
    return { main: dashMatch[1].trim(), role: dashMatch[2].trim() };
  }
  return { main: name, role: null };
}
