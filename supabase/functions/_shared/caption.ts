/**
 * Heuristic event extraction for manually pasted captions (Instagram, Facebook,
 * WhatsApp forwards). The `extract-event` function prefers an LLM when
 * AI_API_KEY is configured and falls back to this parser.
 */

export interface CaptionEventData {
  name: string;
  description?: string;
  type: 'event';
  categorySlug: string;
  address?: string;
  priceText?: string;
  startsAt?: string;
  endsAt?: string;
  imageUrl?: string;
}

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

/** Bolivia has no DST: La Paz is UTC-4 all year. */
const BOLIVIA_OFFSET_HOURS = 4;

function stripEmoji(value: string): string {
  return value.replace(/[\p{Extended_Pictographic}\u{1F000}-\u{1FAFF}]/gu, '').trim();
}

function firstMeaningfulLine(caption: string): string {
  const lines = caption
    .split('\n')
    .map((line) => stripEmoji(line.replace(/^[•\-*\d.)\s]+/, '')).trim())
    .filter((line) => line.length > 2 && !line.startsWith('#'));
  return (lines[0] ?? 'Evento sin título').slice(0, 200);
}

function parseDate(caption: string): {
  startsAt?: string;
  endsAt?: string;
  dateText?: string;
} {
  const lower = caption.toLowerCase();
  const timeMatch = lower.match(/(\d{1,2})[:.](\d{2})\s*(am|pm|hrs?|horas?)?/);
  const hour = timeMatch ? Number(timeMatch[1]) : 19;
  const minute = timeMatch?.[2] ? Number(timeMatch[2]) : 0;
  const isPm = timeMatch?.[3] === 'pm';
  const normalizedHour = isPm && hour < 12 ? hour + 12 : hour;

  const build = (day: number, month: number, year: number): string =>
    new Date(
      Date.UTC(year, month, day, normalizedHour + BOLIVIA_OFFSET_HOURS, minute),
    ).toISOString();

  // "14 de diciembre", "sábado 14 de diciembre"
  const longMatch = lower.match(/(\d{1,2})\s+de\s+([a-záéíóúñ]+)/);
  if (longMatch) {
    const day = Number(longMatch[1]);
    const monthName = longMatch[2] ?? '';
    const month = MONTHS[monthName];
    if (month != null && day >= 1 && day <= 31) {
      const now = new Date();
      let year = now.getFullYear();
      const candidate = new Date(Date.UTC(year, month, day, normalizedHour, minute));
      if (candidate.getTime() < now.getTime() - 24 * 60 * 60 * 1000) year += 1;
      return { startsAt: build(day, month, year), dateText: longMatch[0] };
    }
  }

  // "14/12/2026", "14-12"
  const numericMatch = lower.match(/(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?/);
  if (numericMatch) {
    const day = Number(numericMatch[1]);
    const month = Number(numericMatch[2]) - 1;
    let year = numericMatch[3] ? Number(numericMatch[3]) : new Date().getFullYear();
    if (year < 100) year += 2000;
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return { startsAt: build(day, month, year), dateText: numericMatch[0] };
    }
  }

  return {};
}

function parsePrice(caption: string): string | undefined {
  const lower = caption.toLowerCase();
  if (/(gratis|entrada libre|free entry)/.test(lower)) return 'Gratis';
  const price = lower.match(/(?:bs\.?|bob|\$)\s?(\d{1,4})/);
  return price ? `Bs ${price[1]}` : undefined;
}

function parseVenue(caption: string): string | undefined {
  const lines = caption.split('\n');
  const pinLine = lines.find((line) => /📍|lugar:|venue:|dirección:|direccion:/i.test(line));
  if (!pinLine) return undefined;
  const cleaned = stripEmoji(
    pinLine.replace(/📍|lugar:|venue:|dirección:|direccion:/gi, ''),
  ).trim();
  return cleaned || undefined;
}

function categoryFor(caption: string): string {
  const lower = caption.toLowerCase();
  if (/(gastronom|comida|mercado|salteñ|food truck|degustaci)/.test(lower)) return 'gastronomy';
  if (/(concierto|música|musica|banda|dj|sinfónic|festival de rock)/.test(lower)) return 'music';
  if (/(carrera|deporte|torneo|fútbol|futbol|maratón|maraton|ciclismo)/.test(lower))
    return 'sports';
  if (/(religios|procesión|procesion|fiesta patronal|misa)/.test(lower)) return 'religious';
  if (/(feria|artesan|expo|bazar)/.test(lower)) return 'fairs';
  if (/(gratis|entrada libre|free entry)/.test(lower)) return 'free-events';
  return 'culture';
}

export function extractEventFromCaption(caption: string): CaptionEventData {
  const { startsAt, dateText } = parseDate(caption);
  const description = caption.trim().slice(0, 1200);

  return {
    name: firstMeaningfulLine(caption),
    description: dateText ? `${description}\n\nFecha detectada: ${dateText}` : description,
    type: 'event',
    categorySlug: categoryFor(caption),
    address: parseVenue(caption),
    priceText: parsePrice(caption),
    startsAt,
  };
}
