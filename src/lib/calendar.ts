import type { Item } from '@/types';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toUtcStamp(iso: string): string {
  const date = new Date(iso);
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(
    date.getUTCHours(),
  )}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

/** Escape special characters per RFC 5545. */
function escapeIcs(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function foldLine(line: string): string {
  // ICS lines should be at most 75 octets; simple character folding is enough here.
  const chunks: string[] = [];
  let rest = line;
  while (rest.length > 73) {
    chunks.push(`${rest.slice(0, 73)}`);
    rest = ` ${rest.slice(73)}`;
  }
  chunks.push(rest);
  return chunks.join('\r\n');
}

/** Builds a downloadable .ics event for calendar apps. */
export function buildIcs(item: Item): string | null {
  const details = item.eventDetails;
  if (!details) return null;
  const start = new Date(details.startsAt);
  const end = details.endsAt
    ? new Date(details.endsAt)
    : new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const description = [item.description.es, item.sourceUrl ? `Fuente: ${item.sourceUrl}` : '']
    .filter(Boolean)
    .join('\n\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//QuePlan//Events//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${item.id}@queplan.app`,
    `DTSTAMP:${toUtcStamp(new Date().toISOString())}`,
    `DTSTART:${toUtcStamp(start.toISOString())}`,
    `DTEND:${toUtcStamp(end.toISOString())}`,
    foldLine(`SUMMARY:${escapeIcs(item.name.es)}`),
    foldLine(`DESCRIPTION:${escapeIcs(description)}`),
    foldLine(`LOCATION:${escapeIcs([details.venueName, item.address].filter(Boolean).join(', '))}`),
    item.sourceUrl ? foldLine(`URL:${escapeIcs(item.sourceUrl)}`) : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  return `${lines.join('\r\n')}\r\n`;
}

export function downloadIcs(item: Item): boolean {
  const content = buildIcs(item);
  if (!content) return false;
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${item.slug}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
