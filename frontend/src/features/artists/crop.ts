/** How a photo sits in its frame. x and y move its centre, in frame widths, so they don't depend on screen size. */
export interface Placement {
  zoom: number;
  x: number;
  y: number;
  /** Quarter turns clockwise. */
  turns: number;
}
export const CENTRED: Placement = { zoom: 1, x: 0, y: 0, turns: 0 };
export const MAX_ZOOM = 4;

/** The photo's drawn size (before turning), in frame widths. Zoom 1 just covers the frame. */
export function drawnSize(img: { width: number; height: number }, aspect: number, p: Placement) {
  const sideways = p.turns % 2 === 1;
  const w = sideways ? img.height : img.width;
  const h = sideways ? img.width : img.height;
  const scale = Math.max(1 / w, 1 / aspect / h) * p.zoom;
  return { width: img.width * scale, height: img.height * scale, spanX: w * scale, spanY: h * scale };
}

/** Keeps the frame fully covered: no empty edges, whatever is dragged, zoomed or turned. */
export function clamp(img: { width: number; height: number }, aspect: number, p: Placement): Placement {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, p.zoom));
  const { spanX, spanY } = drawnSize(img, aspect, { ...p, zoom });
  const maxX = Math.max(0, (spanX - 1) / 2);
  const maxY = Math.max(0, (spanY - 1 / aspect) / 2);
  return { ...p, zoom, x: Math.min(maxX, Math.max(-maxX, p.x)), y: Math.min(maxY, Math.max(-maxY, p.y)) };
}

/** Draws exactly what the frame shows, `width` pixels wide. */
export function cropImage(img: HTMLImageElement, aspect: number, p: Placement, width: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round(width / aspect);
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error("This browser can't edit photos"));
  const size = drawnSize({ width: img.naturalWidth, height: img.naturalHeight }, aspect, p);
  // Transparent pictures get white behind them, as JPEG has no transparency.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(canvas.width / 2 + p.x * width, canvas.height / 2 + p.y * width);
  ctx.rotate((p.turns * Math.PI) / 2);
  ctx.drawImage(img, (-size.width * width) / 2, (-size.height * width) / 2, size.width * width, size.height * width);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't save this photo"))), 'image/jpeg', 0.92));
}
