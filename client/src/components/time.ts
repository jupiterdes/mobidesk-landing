export const PLACE: Record<number, string> = { 1: "First", 2: "Second", 3: "Third" };
export function left(end: string) {
  const h = Math.max(0, Math.ceil((new Date(end).getTime() - Date.now()) / 3_600_000));
  return h >= 48 ? `${Math.floor(h / 24)} days left` : `${h} ${h === 1 ? "hour" : "hours"} left`;
}
