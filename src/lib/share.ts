export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

interface ShareInput {
  title: string;
  text?: string;
  url: string;
}

/** Web Share API with clipboard fallback. Never throws. */
export async function shareLink({ title, text, url }: ShareInput): Promise<ShareResult> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Fall through to clipboard.
    }
  }
  return copyToClipboard(url) ? 'copied' : 'failed';
}

export function copyToClipboard(value: string): boolean {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(value).catch(() => undefined);
    return true;
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function itemShareUrl(slug: string): string {
  return `${window.location.origin}/p/${slug}`;
}
