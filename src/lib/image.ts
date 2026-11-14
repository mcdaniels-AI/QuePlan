export interface ProcessedImage {
  blob: Blob;
  thumbnail: Blob;
  width: number;
  height: number;
  previewUrl: string;
}

const MAX_EDGE = 1600;
const THUMB_EDGE = 480;

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall back to an <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawToCanvas(
  source: ImageBitmap | HTMLImageElement,
  maxEdge: number,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const sourceWidth = 'width' in source ? source.width : 0;
  const sourceHeight = 'height' in source ? source.height : 0;
  const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return { canvas, width, height };
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode image'));
      },
      'image/webp',
      quality,
    );
  });
}

/**
 * Resizes an upload to WebP (max 1600px) and produces a 480px thumbnail.
 * Keeps the original as fallback if the browser cannot encode WebP.
 */
export async function processImageFile(file: File): Promise<ProcessedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('INVALID_IMAGE_TYPE');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('IMAGE_TOO_LARGE');
  }

  const bitmap = await loadBitmap(file);
  const large = drawToCanvas(bitmap, MAX_EDGE);
  const small = drawToCanvas(bitmap, THUMB_EDGE);

  let blob: Blob;
  let thumbnail: Blob;
  try {
    blob = await canvasToBlob(large.canvas, 0.82);
    thumbnail = await canvasToBlob(small.canvas, 0.7);
  } catch {
    blob = file;
    thumbnail = file;
  }

  if ('close' in bitmap && typeof bitmap.close === 'function') bitmap.close();

  return {
    blob,
    thumbnail,
    width: large.width,
    height: large.height,
    previewUrl: URL.createObjectURL(blob),
  };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(blob);
  });
}
