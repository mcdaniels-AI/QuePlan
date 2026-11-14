/**
 * Heuristic extraction for manually pasted Instagram captions.
 * This runs client-side in demo mode as a preview; the optional
 * `extract-event` Edge Function can use an LLM for better accuracy.
 * Nothing is published automatically — results become candidates.
 */
import type { CandidateData } from '@/types';

const MONTHS: Record<string, number> = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  setiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

function stripEmoji(value: string): string {
  return value.replace(/[\p{Extended_Pictographic}\u{1F000}-\u{1FAFF}]/gu, '').trim();
}

function firstMeaningfulLine(caption: string): string {
  const lines = caption
    .split('\n')
    .map((line) => stripEmoji(line.replace(/^[•\-*\d.\s]+/, '')).trim())
    .filter((line) => line.length > 2 && !line.startsWith('#'));
  return lines[0] ?? 'Evento sin título';
}

function parseDate(caption: string): { startsAt?: string; dateText?: string } {
  const lower = caption.toLowerCase();
  const timeMatch = lower.match(/(\d{1,2})[:.](\d{2})\s*(am|pm|hrs?|horas?)?/);
  const hour = timeMatch ? Number(timeMatch[1]) : 19;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;
  const isPm = timeMatch?.[3] === 'pm';
  const normalizedHour = isPm && hour < 12 ? hour + 12 : hour;

  // "14 de diciembre", "sábado 14 de diciembre"
  const longMatch = lower.match(/(\d{1,2})\s+de\s+([a-záéíóú]+)/);
  if (longMatch) {
    const day = Number(longMatch[1]);
    const monthName = longMatch[2] ?? '';
    const month = MONTHS[monthName];
    if (month != null && day >= 1 && day <= 31) {
      const now = new Date();
      let year = now.getFullYear();
      const candidate = new Date(year, month, day, normalizedHour, minute);
      if (candidate.getTime() < now.getTime() - 24 * 60 * 60 * 1000) year += 1;
      return {
        startsAt: new Date(year, month, day, normalizedHour, minute).toISOString(),
        dateText: longMatch[0],
      };
    }
  }

  // "14/12/2026" or "14-12"
  const numericMatch = lower.match(/(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?/);
  if (numericMatch) {
    const day = Number(numericMatch[1]);
    const month = Number(numericMatch[2]) - 1;
    let year = numericMatch[3] ? Number(numericMatch[3]) : new Date().getFullYear();
    if (year < 100) year += 2000;
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return {
        startsAt: new Date(year, month, day, normalizedHour, minute).toISOString(),
        dateText: numericMatch[0],
      };
    }
  }

  return {};
}

function parsePrice(caption: string): string | undefined {
  const lower = caption.toLowerCase();
  if (/(gratis|entrada libre|free)/.test(lower)) return 'Free';
  const price = lower.match(/(?:bs\.?|bob|\$)\s?(\d{1,4})/);
  return price ? `Bs ${price[1]}` : undefined;
}

function parseVenue(caption: string): string | undefined {
  const lines = caption.split('\n');
  const pinLine = lines.find((line) => /📍|lugar:|venue:/i.test(line));
  if (pinLine) return stripEmoji(pinLine.replace(/📍|lugar:|venue:/gi, '')).trim();
  return undefined;
}

export function extractEventFromCaption(caption: string): {
  data: CandidateData;
  dateText?: string;
} {
  const { startsAt, dateText } = parseDate(caption);
  const priceText = parsePrice(caption);
  const venue = parseVenue(caption);
  const lower = caption.toLowerCase();
  const categorySlug = /(gastronom|comida|mercado|salteñ)/.test(lower)
    ? 'gastronomy'
    : /(concierto|música|musica|banda|dj)/.test(lower)
      ? 'music'
      : /(carrera|deporte|torneo|fútbol|futbol)/.test(lower)
        ? 'sports'
        : /(feria|artesan)/.test(lower)
          ? 'fairs'
          : 'culture';

  return {
    dateText,
    data: {
      name: firstMeaningfulLine(caption),
      description: caption.slice(0, 1200),
      type: 'event',
      categorySlug,
      address: venue,
      priceText,
      startsAt,
      sourceUrl: undefined,
    },
  };
}
