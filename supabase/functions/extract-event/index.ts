/**
 * Caption → event candidate (manual Instagram/Facebook/WhatsApp input).
 *
 * POST { caption: string, sourceUrl?: string, cityId?: string, source?: 'instagram'|'manual' }
 * Admin/editor JWT or x-cron-secret required.
 *
 * If AI_API_KEY is set the caption is parsed with an LLM; otherwise a
 * deterministic Spanish heuristic is used. Either way the result is a pending
 * candidate — never a published item.
 */
import {
  errorResponse,
  handleOptions,
  HttpError,
  json,
  readJson,
  requireMethod,
} from '../_shared/http.ts';
import { requireAdminOrCron, serviceClient } from '../_shared/supabase.ts';
import { insertCandidate } from '../_shared/candidates.ts';
import { extractEventFromCaption, type CaptionEventData } from '../_shared/caption.ts';
import { shortHash } from '../_shared/events.ts';

interface Body {
  caption?: string;
  sourceUrl?: string;
  cityId?: string;
  source?: 'instagram' | 'manual';
}

const CATEGORY_SLUGS = new Set([
  'music',
  'culture',
  'gastronomy',
  'sports',
  'religious',
  'fairs',
  'free-events',
]);

const PROMPT = `Eres un asistente que convierte captions de redes sociales en datos de eventos para QuePlan (Cochabamba, Bolivia).
Devuelve SOLO un objeto JSON válido, sin markdown, con estas claves:
- name: string (título corto del evento, máximo 120 caracteres)
- description: string (resumen en español, máximo 600 caracteres)
- categorySlug: uno de "music", "culture", "gastronomy", "sports", "religious", "fairs", "free-events"
- address: string o null (lugar/dirección si aparece)
- startsAt: string ISO 8601 con offset -04:00 o null si no hay fecha
- endsAt: string ISO 8601 con offset -04:00 o null
- priceText: string o null (por ejemplo "Bs 30", "Gratis")
- imageUrl: string o null (solo si el caption incluye una URL de imagen)
No inventes datos que no estén en el caption. Si no hay fecha, usa null.`;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateAiData(raw: unknown): CaptionEventData | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (!name) return null;

  const text = (key: string): string | undefined => {
    const value = record[key];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  };

  const iso = (key: string): string | undefined => {
    const value = text(key);
    if (!value) return undefined;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  };

  const categorySlug = text('categorySlug') ?? 'culture';
  const imageUrl = text('imageUrl');

  return {
    name: name.slice(0, 200),
    description: text('description')?.slice(0, 1200),
    type: 'event',
    categorySlug: CATEGORY_SLUGS.has(categorySlug) ? categorySlug : 'culture',
    address: text('address')?.slice(0, 300),
    priceText: text('priceText')?.slice(0, 80),
    startsAt: iso('startsAt'),
    endsAt: iso('endsAt'),
    imageUrl: imageUrl && isHttpUrl(imageUrl) ? imageUrl : undefined,
  };
}

async function extractWithAi(caption: string): Promise<CaptionEventData | null> {
  const apiKey = Deno.env.get('AI_API_KEY');
  if (!apiKey) return null;

  const baseUrl = (Deno.env.get('AI_BASE_URL') ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = Deno.env.get('AI_MODEL') ?? 'gpt-4o-mini';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: PROMPT },
          { role: 'user', content: caption.slice(0, 6000) },
        ],
      }),
    });

    if (!response.ok) {
      console.warn('[extract-event] AI provider error', response.status);
      return null;
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return null;
    return validateAiData(JSON.parse(content));
  } catch (error) {
    console.warn('[extract-event] AI extraction failed, using heuristic', error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    requireMethod(req, 'POST');
    const db = serviceClient();
    await requireAdminOrCron(req, db);

    const body = await readJson<Body>(req);
    const caption = body.caption?.trim() ?? '';
    if (caption.length < 20) {
      throw new HttpError('Caption is too short to extract an event', 422);
    }
    if (caption.length > 6000) {
      throw new HttpError('Caption is too long (max 6000 characters)', 413);
    }

    const sourceUrl = body.sourceUrl?.trim();
    if (sourceUrl && !isHttpUrl(sourceUrl)) {
      throw new HttpError('sourceUrl must be an http(s) URL', 422);
    }

    const cityId = body.cityId?.trim() || 'city-cochabamba';
    const source = body.source === 'manual' ? 'manual' : 'instagram';

    const { data: city, error: cityError } = await db
      .from('cities')
      .select('id')
      .eq('id', cityId)
      .maybeSingle();
    if (cityError) throw new HttpError(cityError.message, 500);
    if (!city) throw new HttpError('City not found', 404);

    const aiResult = await extractWithAi(caption);
    const data = aiResult ?? extractEventFromCaption(caption);

    const result = await insertCandidate(db, {
      source,
      sourceRef: `${source}:${shortHash(sourceUrl ? `${sourceUrl}|${caption}` : caption)}`,
      data: {
        ...data,
        sourceUrl,
        raw: { strategy: aiResult ? 'ai' : 'heuristic', caption_length: caption.length },
      },
      cityId,
    });

    return json({
      candidateId: result.id ?? null,
      inserted: result.inserted,
      duplicateSourceRef: result.duplicateSourceRef ?? false,
      usedAi: Boolean(aiResult),
      data,
    });
  } catch (error) {
    return errorResponse(error, 'Caption extraction failed');
  }
});
