import type { ChatEvent } from "@/types/group";

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const now = () => Math.floor(Date.now() / 1000);

export function display(t: number, zone = localZone()) {
  return new Date(t * 1000).toLocaleString("en-US", {
    timeZone: zone, weekday: "short", month: "short", day: "numeric",
    year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
  }).toLowerCase();
}

export function wall(t: number, zone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone, dateStyle: "short", timeStyle: "medium",
  }).format(t * 1000).replace(" ", "T");
}

export function hostRange(start: number, end: number, zone: string) {
  const crossesDate = wall(start, zone).slice(0, 10) !== wall(end, zone).slice(0, 10);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    weekday: "short",
    ...(crossesDate ? { month: "short", day: "numeric" } as const : {}),
    hour: "numeric",
    minute: "2-digit",
  });
  return formatter.formatRange(start * 1000, end * 1000)
    .replace(/\s+/g, " ")
    .toLowerCase();
}

// Resolve a datetime-local in the chosen zone. Reject skipped wall times.
export function unix(value: string, zone: string, original?: number) {
  if (!value) return NaN;
  const target = Date.parse(value + "Z") / 1000;
  if (!Number.isFinite(target)) return NaN;
  let t = original ?? target;
  for (let i = 0; i < 5; i++) {
    const delta = target - Date.parse(wall(t, zone) + "Z") / 1000;
    if (!delta) return t;
    t += delta;
  }
  return NaN;
}

function stamp(t: number) {
  return new Date(t * 1000).toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
}

function escapeText(value: string) {
  return value.replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");
}

function fold(line: string) {
  let out = "", bytes = 0;
  for (const char of Array.from(line)) {
    const cp = char.codePointAt(0)!;
    const size = cp < 128 ? 1 : cp < 2048 ? 2 : cp < 65536 ? 3 : 4;
    if (bytes + size > 75) {
      out += "\r\n ";
      bytes = 1;
    }
    out += char;
    bytes += size;
  }
  return out;
}

export function calendar(id: number, event: ChatEvent) {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RadShift//Group chats//EN",
    "BEGIN:VEVENT", "UID:group-event-" + id + "@radshift",
    "DTSTAMP:" + stamp(now()), "DTSTART:" + stamp(event.starts_at),
    "DTEND:" + stamp(event.ends_at), "SUMMARY:" + escapeText(event.title),
    ...(event.location ? ["LOCATION:" + escapeText(event.location)] : []),
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}

export function download(id: number, event: ChatEvent) {
  const blob = new Blob([calendar(id, event)], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "event-" + id + ".ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
