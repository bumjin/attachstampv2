'use client';

import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

let workerConfigured = false;
let pdfjsModule: typeof import('pdfjs-dist/legacy/build/pdf.mjs') | null = null;

async function getPdfJs() {
  if (!pdfjsModule) {
    pdfjsModule = await import('pdfjs-dist/legacy/build/pdf.mjs');
  }
  if (!workerConfigured && typeof window !== 'undefined') {
    pdfjsModule.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    workerConfigured = true;
  }
  return pdfjsModule;
}

export async function loadPdfDocument(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  const pdfjs = await getPdfJs();
  return pdfjs.getDocument({ data: data.slice(0) }).promise;
}

export async function renderPdfPage(
  pdf: PDFDocumentProxy,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  previewWidth: number
) {
  const page = await pdf.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale: 1 });
  const scale = previewWidth / viewport.width;
  const scaledViewport = page.getViewport({ scale });
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Canvas context를 생성하지 못했습니다.');
  }

  canvas.width = scaledViewport.width;
  canvas.height = scaledViewport.height;
  await page.render({ canvas, canvasContext: context, viewport: scaledViewport }).promise;

  return {
    pageWidth: viewport.width,
    pageHeight: viewport.height,
    scale
  };
}

export async function renderGapPages(
  pdf: PDFDocumentProxy,
  pageIndex: number,
  topCanvas: HTMLCanvasElement,
  bottomCanvas: HTMLCanvasElement,
  previewWidth: number
) {
  const top = await renderPdfPage(pdf, pageIndex, topCanvas, previewWidth);
  await renderPdfPage(pdf, pageIndex + 1, bottomCanvas, previewWidth);
  return {
    pageWidth: top.pageWidth,
    pageHeight: top.pageHeight,
    scale: top.scale,
    topCanvasHeight: topCanvas.height,
    bottomCanvasHeight: bottomCanvas.height
  };
}
