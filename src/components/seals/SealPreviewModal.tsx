'use client';

import { useEffect, useState } from 'react';
import { ApiClient } from '@/lib/api/client';

interface SealPreviewModalProps {
  open: boolean;
  client: ApiClient;
  sealId: string;
  sealName: string;
  onClose: () => void;
}

export function SealPreviewModal({ open, client, sealId, sealName, onClose }: SealPreviewModalProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  useEffect(() => {
    if (!open) {
      setImageUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return '';
      });
      setLoading(true);
      setError('');
      return;
    }

    let cancelled = false;
    let objectUrl = '';

    async function loadImage() {
      setLoading(true);
      setError('');
      try {
        const url = await client.fetchSealImageUrl(sealId);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setImageUrl(url);
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : '관인 이미지를 불러오지 못했습니다.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadImage();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [open, client, sealId]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-panel seal-preview-modal"
        role="dialog"
        aria-modal="true"
        aria-label="관인 미리보기"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2>관인 미리보기</h2>
            <p>{sealName}</p>
          </div>
          <button type="button" className="button-secondary" onClick={onClose}>닫기</button>
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="seal-preview-image-wrap">
          {loading && <p className="muted">관인 이미지를 불러오는 중...</p>}
          {!loading && imageUrl && (
            <img src={imageUrl} alt={sealName} className="seal-preview-image" />
          )}
        </div>
      </div>
    </div>
  );
}
