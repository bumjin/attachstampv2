export const DEFAULT_SEAL_WIDTH = 120;
export const DEFAULT_SEAL_HEIGHT = 120;
export const DEFAULT_SEAL_X = 100;
export const DEFAULT_SEAL_Y = 100;

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface PdfPlacement {
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function pdfToScreen(
  pdfX: number,
  pdfY: number,
  sealWidth: number,
  sealHeight: number,
  pageWidth: number,
  pageHeight: number,
  scale: number
): ScreenPoint {
  return {
    x: pdfX * scale,
    y: (pageHeight - pdfY - sealHeight) * scale
  };
}

export function screenToPdf(
  screenX: number,
  screenY: number,
  sealWidth: number,
  sealHeight: number,
  pageWidth: number,
  pageHeight: number,
  scale: number
): { x: number; y: number } {
  const pdfX = screenX / scale;
  const pdfY = pageHeight - screenY / scale - sealHeight;
  return {
    x: clamp(pdfX, 0, Math.max(0, pageWidth - sealWidth)),
    y: clamp(pdfY, 0, Math.max(0, pageHeight - sealHeight))
  };
}

export function clampSealOnScreen(
  x: number,
  y: number,
  sealWidth: number,
  sealHeight: number,
  canvasWidth: number,
  canvasHeight: number
): ScreenPoint {
  return {
    x: clamp(x, 0, Math.max(0, canvasWidth - sealWidth)),
    y: clamp(y, 0, Math.max(0, canvasHeight - sealHeight))
  };
}

export function clampSealXOnScreen(
  x: number,
  sealWidth: number,
  canvasWidth: number
): number {
  return clamp(x, 0, Math.max(0, canvasWidth - sealWidth));
}

export function gapSealScreenY(topCanvasHeight: number, sealHeight: number) {
  return topCanvasHeight - sealHeight / 2;
}

export function screenToGapPdfX(
  screenX: number,
  sealWidth: number,
  pageWidth: number,
  scale: number
) {
  const pdfX = screenX / scale;
  return clamp(pdfX, 0, Math.max(0, pageWidth - sealWidth));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
