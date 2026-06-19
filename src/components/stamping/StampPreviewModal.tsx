'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { ApiClient, StampMode, StampPlacement } from '@/lib/api/client';
import { loadPdfDocument, renderGapPages, renderPdfPage } from '@/lib/pdf/load-document';
import {
  DEFAULT_SEAL_HEIGHT,
  DEFAULT_SEAL_WIDTH,
  DEFAULT_SEAL_X,
  DEFAULT_SEAL_Y,
  clampSealOnScreen,
  clampSealXOnScreen,
  gapSealScreenY,
  pdfToScreen,
  screenToGapPdfX,
  screenToPdf
} from './coordinates';

const PREVIEW_WIDTH = 720;

interface StampPreviewModalProps {
  open: boolean;
  client: ApiClient;
  fileId: string;
  sealId: string;
  sealName: string;
  filename: string;
  onConfirm: (placement: StampPlacement) => Promise<void>;
  onClose: () => void;
}

export function StampPreviewModal({
  open,
  client,
  fileId,
  sealId,
  sealName,
  filename,
  onConfirm,
  onClose
}: StampPreviewModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gapTopCanvasRef = useRef<HTMLCanvasElement>(null);
  const gapBottomCanvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pdfDataRef = useRef<ArrayBuffer | null>(null);
  const pdfDocumentRef = useRef<PDFDocumentProxy | null>(null);
  const sealObjectUrlRef = useRef('');
  const draggingRef = useRef(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [stampMode, setStampMode] = useState<StampMode>('normal');
  const [pageNumber, setPageNumber] = useState(0);
  const [gapPageNumber, setGapPageNumber] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const [gapTopCanvasHeight, setGapTopCanvasHeight] = useState(0);
  const [sealImageUrl, setSealImageUrl] = useState('');
  const [sealImageError, setSealImageError] = useState('');
  const [sealScreenSize, setSealScreenSize] = useState({ width: 0, height: 0 });
  const [sealPosition, setSealPosition] = useState({ x: 0, y: 0 });
  const [assetsReady, setAssetsReady] = useState(false);

  const placeNormalSeal = useCallback((rendered: { pageWidth: number; pageHeight: number; scale: number }, canvas: HTMLCanvasElement) => {
    const sealWidth = DEFAULT_SEAL_WIDTH * rendered.scale;
    const sealHeight = DEFAULT_SEAL_HEIGHT * rendered.scale;
    setSealScreenSize({ width: sealWidth, height: sealHeight });

    const initial = pdfToScreen(
      DEFAULT_SEAL_X,
      DEFAULT_SEAL_Y,
      DEFAULT_SEAL_WIDTH,
      DEFAULT_SEAL_HEIGHT,
      rendered.pageWidth,
      rendered.pageHeight,
      rendered.scale
    );
    setSealPosition(
      clampSealOnScreen(initial.x, initial.y, sealWidth, sealHeight, canvas.width, canvas.height)
    );
  }, []);

  const placeGapSeal = useCallback((rendered: { pageWidth: number; scale: number; topCanvasHeight: number }, canvasWidth: number) => {
    const sealWidth = DEFAULT_SEAL_WIDTH * rendered.scale;
    const sealHeight = DEFAULT_SEAL_HEIGHT * rendered.scale;
    setSealScreenSize({ width: sealWidth, height: sealHeight });
    setGapTopCanvasHeight(rendered.topCanvasHeight);
    setSealPosition({
      x: clampSealXOnScreen(DEFAULT_SEAL_X * rendered.scale, sealWidth, canvasWidth),
      y: gapSealScreenY(rendered.topCanvasHeight, sealHeight)
    });
  }, []);

  const renderNormalPage = useCallback(async (pageIndex: number) => {
    const pdf = pdfDocumentRef.current;
    if (!pdf) return;

    const canvas = canvasRef.current;
    if (!canvas) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      if (!canvasRef.current) return;
    }

    setRendering(true);
    try {
      setPageCount(pdf.numPages);
      const rendered = await renderPdfPage(pdf, pageIndex, canvasRef.current!, PREVIEW_WIDTH);
      setPageSize({ width: rendered.pageWidth, height: rendered.pageHeight });
      setScale(rendered.scale);
      placeNormalSeal(rendered, canvasRef.current!);
    } finally {
      setRendering(false);
    }
  }, [placeNormalSeal]);

  const renderGapPreview = useCallback(async (pageIndex: number) => {
    const pdf = pdfDocumentRef.current;
    const topCanvas = gapTopCanvasRef.current;
    const bottomCanvas = gapBottomCanvasRef.current;
    if (!pdf || !topCanvas || !bottomCanvas) return;

    setRendering(true);
    try {
      setPageCount(pdf.numPages);
      const rendered = await renderGapPages(pdf, pageIndex, topCanvas, bottomCanvas, PREVIEW_WIDTH);
      setPageSize({ width: rendered.pageWidth, height: rendered.pageHeight });
      setScale(rendered.scale);
      placeGapSeal(rendered, topCanvas.width);
    } finally {
      setRendering(false);
    }
  }, [placeGapSeal]);

  useEffect(() => {
    if (!open) {
      setAssetsReady(false);
      setLoading(true);
      setSealImageUrl('');
      setSealImageError('');
      setPageNumber(0);
      setGapPageNumber(0);
      setStampMode('normal');
      return;
    }

    let cancelled = false;

    async function loadAssets() {
      setLoading(true);
      setError('');
      setSealImageError('');
      setPageNumber(0);
      setGapPageNumber(0);
      try {
        const [pdfBuffer, imageUrl] = await Promise.all([
          client.fetchOriginalPdf(fileId),
          client.fetchSealImageUrl(sealId)
        ]);
        if (cancelled) {
          URL.revokeObjectURL(imageUrl);
          return;
        }

        if (sealObjectUrlRef.current) {
          URL.revokeObjectURL(sealObjectUrlRef.current);
        }
        sealObjectUrlRef.current = imageUrl;
        pdfDataRef.current = pdfBuffer.slice(0);
        pdfDocumentRef.current?.destroy();
        pdfDocumentRef.current = await loadPdfDocument(pdfDataRef.current);
        setSealImageUrl(imageUrl);
        setAssetsReady(true);
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : '미리보기를 불러오지 못했습니다.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadAssets();

    return () => {
      cancelled = true;
      if (sealObjectUrlRef.current) {
        URL.revokeObjectURL(sealObjectUrlRef.current);
        sealObjectUrlRef.current = '';
      }
      pdfDocumentRef.current?.destroy();
      pdfDocumentRef.current = null;
      pdfDataRef.current = null;
    };
  }, [open, client, fileId, sealId]);

  useEffect(() => {
    if (!open || !assetsReady || !pdfDocumentRef.current) return;
    const task =
      stampMode === 'gap'
        ? renderGapPreview(gapPageNumber)
        : renderNormalPage(pageNumber);
    void task.catch((cause) => {
      setError(cause instanceof Error ? cause.message : 'PDF 페이지를 표시하지 못했습니다.');
    });
  }, [open, assetsReady, stampMode, pageNumber, gapPageNumber, renderGapPreview, renderNormalPage]);

  function beginDrag(event: React.MouseEvent<HTMLImageElement>) {
    event.preventDefault();
    draggingRef.current = true;
    const bounds = wrapRef.current?.getBoundingClientRect();
    if (!bounds) return;
    dragOffsetRef.current = {
      x: event.clientX - bounds.left - sealPosition.x,
      y: event.clientY - bounds.top - sealPosition.y
    };
  }

  function moveDrag(event: React.MouseEvent<HTMLDivElement>) {
    if (!draggingRef.current || !wrapRef.current) return;
    const bounds = wrapRef.current.getBoundingClientRect();
    const nextX = event.clientX - bounds.left - dragOffsetRef.current.x;

    if (stampMode === 'gap') {
      setSealPosition((current) => ({
        x: clampSealXOnScreen(nextX, sealScreenSize.width, bounds.width),
        y: gapSealScreenY(gapTopCanvasHeight, sealScreenSize.height)
      }));
      return;
    }

    const nextY = event.clientY - bounds.top - dragOffsetRef.current.y;
    setSealPosition(
      clampSealOnScreen(
        nextX,
        nextY,
        sealScreenSize.width,
        sealScreenSize.height,
        bounds.width,
        bounds.height
      )
    );
  }

  function endDrag() {
    draggingRef.current = false;
  }

  async function confirm() {
    setSubmitting(true);
    setError('');
    try {
      if (stampMode === 'gap') {
        await onConfirm({
          stampMode: 'gap',
          pageNumber: gapPageNumber,
          x: Math.round(screenToGapPdfX(sealPosition.x, DEFAULT_SEAL_WIDTH, pageSize.width, scale) * 100) / 100,
          y: 0,
          width: DEFAULT_SEAL_WIDTH,
          height: DEFAULT_SEAL_HEIGHT,
          opacity: 1,
          rotation: 0
        });
      } else {
        const pdfPlacement = screenToPdf(
          sealPosition.x,
          sealPosition.y,
          DEFAULT_SEAL_WIDTH,
          DEFAULT_SEAL_HEIGHT,
          pageSize.width,
          pageSize.height,
          scale
        );
        await onConfirm({
          stampMode: 'normal',
          pageNumber,
          x: Math.round(pdfPlacement.x * 100) / 100,
          y: Math.round(pdfPlacement.y * 100) / 100,
          width: DEFAULT_SEAL_WIDTH,
          height: DEFAULT_SEAL_HEIGHT,
          opacity: 1,
          rotation: 0
        });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '날인 처리에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  const busy = loading || rendering;
  const canUseGapMode = pageCount >= 2;

  return (
    <div className="modal-backdrop" role="presentation" onMouseUp={endDrag}>
      <div className="modal-panel stamp-preview-modal" role="dialog" aria-modal="true" aria-label="날인 미리보기">
        <div className="modal-header">
          <div>
            <h2>날인 위치 미리보기</h2>
            <p>{filename} · {sealName}</p>
          </div>
          <button type="button" className="button-secondary" onClick={onClose}>닫기</button>
        </div>

        {error && <p className="form-error">{error}</p>}
        {sealImageError && <p className="form-error">{sealImageError}</p>}

        <div className="stamp-mode-toolbar">
          <button
            type="button"
            className={stampMode === 'normal' ? 'mode-button active' : 'mode-button'}
            disabled={busy || submitting}
            onClick={() => setStampMode('normal')}
          >
            일반 날인
          </button>
          <button
            type="button"
            className={stampMode === 'gap' ? 'mode-button active' : 'mode-button'}
            disabled={busy || submitting || !canUseGapMode}
            onClick={() => setStampMode('gap')}
          >
            간인 (페이지 경계)
          </button>
        </div>

        <div className="stamp-preview-toolbar">
          {stampMode === 'normal' ? (
            <>
              <button
                type="button"
                className="button-secondary"
                disabled={pageNumber <= 0 || busy || submitting}
                onClick={() => setPageNumber((current) => Math.max(0, current - 1))}
              >
                이전 페이지
              </button>
              <span>{pageNumber + 1} / {pageCount}</span>
              <button
                type="button"
                className="button-secondary"
                disabled={pageNumber >= pageCount - 1 || busy || submitting}
                onClick={() => setPageNumber((current) => Math.min(pageCount - 1, current + 1))}
              >
                다음 페이지
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="button-secondary"
                disabled={gapPageNumber <= 0 || busy || submitting}
                onClick={() => setGapPageNumber((current) => Math.max(0, current - 1))}
              >
                이전 간인
              </button>
              <span>{gapPageNumber + 1} ↔ {gapPageNumber + 2} 페이지</span>
              <button
                type="button"
                className="button-secondary"
                disabled={gapPageNumber >= pageCount - 2 || busy || submitting}
                onClick={() => setGapPageNumber((current) => Math.min(pageCount - 2, current + 1))}
              >
                다음 간인
              </button>
            </>
          )}
        </div>

        <div className="stamp-preview-stage">
          <div
            ref={wrapRef}
            className={stampMode === 'gap' ? 'stamp-preview-canvas-wrap gap-preview-wrap' : 'stamp-preview-canvas-wrap'}
            onMouseMove={moveDrag}
            onMouseLeave={endDrag}
          >
            {stampMode === 'gap' ? (
              <div className="gap-preview-stack">
                <canvas ref={gapTopCanvasRef} className="stamp-preview-canvas" />
                <div className="gap-boundary-line" aria-hidden />
                <canvas ref={gapBottomCanvasRef} className="stamp-preview-canvas" />
              </div>
            ) : (
              <canvas ref={canvasRef} className="stamp-preview-canvas" />
            )}
            {sealImageUrl && sealScreenSize.width > 0 && (
              <img
                src={sealImageUrl}
                alt={sealName}
                className={stampMode === 'gap' ? 'stamp-preview-seal gap-seal' : 'stamp-preview-seal'}
                style={{
                  width: sealScreenSize.width,
                  height: sealScreenSize.height,
                  left: sealPosition.x,
                  top: sealPosition.y
                }}
                draggable={false}
                onMouseDown={beginDrag}
                onError={() => setSealImageError('관인 이미지를 표시하지 못했습니다.')}
              />
            )}
            {busy && <div className="stamp-preview-loading">PDF를 불러오는 중...</div>}
          </div>
        </div>

        <p className="stamp-preview-help">
          {stampMode === 'gap'
            ? '간인 모드: 관인 상단은 앞 페이지 하단, 하단은 뒷 페이지 상단에 걸칩니다. 좌우로 드래그해 위치를 조정하세요.'
            : '관인을 드래그해 위치를 조정한 뒤 날인을 적용하세요.'}
        </p>

        <div className="modal-actions">
          <button type="button" className="button-secondary" onClick={onClose} disabled={submitting}>취소</button>
          <button type="button" onClick={() => void confirm()} disabled={busy || submitting || Boolean(sealImageError)}>
            {submitting ? '날인 적용 중...' : stampMode === 'gap' ? '간인 적용' : '날인 적용'}
          </button>
        </div>
      </div>
    </div>
  );
}
