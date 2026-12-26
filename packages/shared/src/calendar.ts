import type { Drive } from "./schema";

function escapeIcsText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsCompactDate(iso: string): string {
  return iso.replace(/-/g, "");
}

function nextIsoDateCompact(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(dt.getUTCDate()).padStart(2, "0");
  return `${ny}${nm}${nd}`;
}

/**
 * Builds a pre-filled Google Calendar event URL (zero OAuth required).
 */
export function buildGoogleCalendarUrl(
  drive: {
    company: string;
    title: string;
    date: string;
    deadline?: string;
    category: string;
    status: string;
    ctc?: string;
    eligibility?: string;
    link?: string;
    notes?: string;
  },
  mode: "drive" | "deadline" = "drive"
): string {
  const useDeadline = mode === "deadline" && Boolean(drive.deadline);
  const targetDate = useDeadline ? drive.deadline! : drive.date;
  const [y, m, d] = targetDate.split("-").map(Number);

  // All-day Google Calendar events use exclusive end date (start + 1 day) in UTC
  const start = `${y}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`;
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  const end = `${next.getUTCFullYear()}${String(next.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}${String(next.getUTCDate()).padStart(2, "0")}`;

  const text = useDeadline
    ? `[Apply Deadline] ${drive.company} — ${drive.title}`
    : `[UNFAIR 2027] ${drive.company} — ${drive.title}`;

  const details = [
    `Status: ${drive.status} · Category: ${drive.category}`,
    drive.ctc ? `CTC: ${drive.ctc}` : null,
    drive.eligibility ? `Eligibility: ${drive.eligibility}` : null,
    drive.deadline ? `Apply-By Deadline: ${drive.deadline}` : null,
    drive.notes ? `Notes: ${drive.notes}` : null,
    drive.link ? `Official Link: ${drive.link}` : null,
    `Source: UNFAIR 2027 Placement Index`,
  ]
    .filter(Boolean)
    .join("\n");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text,
    dates: `${start}/${end}`,
    details,
    trp: "false",
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Pure RFC 5545 .ics calendar generator for one or more 2027 placement drives.
 */
export function generateIcsContent(drives: Drive[]): string {
  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UNFAIR//2027 Placement Index//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:UNFAIR — 2027 Placement Index",
  ];

  for (const drive of drives) {
    const dtStart = toIcsCompactDate(drive.date);
    const dtEnd = nextIsoDateCompact(drive.date);
    const summary = `${drive.company} — ${drive.title} [${drive.status}]`;

    const descParts = [
      `Company: ${drive.company}`,
      `Role/Drive: ${drive.title}`,
      `Category: ${drive.category}`,
      `Status: ${drive.status}`,
      drive.ctc ? `CTC: ${drive.ctc}` : "",
      drive.eligibility ? `Eligibility: ${drive.eligibility}` : "",
      drive.deadline ? `Apply-By Deadline: ${drive.deadline}` : "",
      drive.link ? `Official Link: ${drive.link}` : "",
      drive.notes ? `Notes: ${drive.notes}` : "",
    ].filter(Boolean);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${drive.id}@unfair-2027`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`);
    if (drive.link) {
      lines.push(`URL:${drive.link}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadIcsFile(filename: string, drives: Drive[]): void {
  const content = generateIcsContent(drives);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Formats a clean plain-text schedule for WhatsApp / Telegram / Notes sharing.
 */
export function formatPlainTextSchedule(drives: Drive[]): string {
  if (drives.length === 0) {
    return "UNFAIR 2027 Placement Index — No drives matching current filters.";
  }

  const header = `UNFAIR — 2027 PLACEMENT INDEX (${drives.length} ${
    drives.length === 1 ? "drive" : "drives"
  })`;
  const divider = "----------------------------------------";

  const items = drives.map((d) => {
    const parts = [
      `${d.date} | ${d.company} — ${d.title}`,
      `Status: ${d.status} | Category: ${d.category}${
        d.ctc ? ` | CTC: ${d.ctc}` : ""
      }`,
      d.deadline ? `Apply by: ${d.deadline}` : "",
      d.eligibility ? `Eligibility: ${d.eligibility}` : "",
      d.link ? `Link: ${d.link}` : "",
    ].filter(Boolean);
    return parts.join("\n");
  });

  return [header, divider, ...items].join("\n\n");
}
