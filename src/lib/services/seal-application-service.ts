import { getDb } from '../db';
import { sha256Hex } from '../sha256';
import { putStorageObject } from '../storage';
import { StampPlacement } from '../types';
import { recordAudit } from './audit-service';
import { getOriginalContent } from './file-service';
import { getSealImageContent } from './seal-service';
import { stampPdf } from './pdf-stamping';

export interface SealApplicationRequest extends StampPlacement {
  fileId: string;
  sealId: string;
  verificationCode?: string;
}

export async function applySeal(request: SealApplicationRequest) {
  const applicationId = crypto.randomUUID();
  const verificationCode = request.verificationCode?.trim() || `verify-${applicationId}`;

  const pdf = getOriginalContent(request.fileId);
  const sealImage = getSealImageContent(request.sealId);
  const stamped = await stampPdf(pdf, sealImage, {
    ...request,
    verificationCode
  });

  const hash = sha256Hex(stamped);
  const versionId = crypto.randomUUID();
  const stampedKey = `stamped/${request.fileId}/${applicationId}.pdf`;

  putStorageObject(stampedKey, stamped, 'application/pdf');

  const db = getDb();
  db.prepare(
    `insert into file_versions (id, file_id, version_type, storage_key, sha256)
     values (?, ?, 'STAMPED', ?, ?)`
  ).run(versionId, request.fileId, stampedKey, hash);
  db.prepare(
    `insert into seal_applications (
      id, file_id, seal_id, stamped_version_id, page_number, position_x, position_y,
      width, height, opacity, rotation, verification_code, status
    ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED')`
  ).run(
    applicationId,
    request.fileId,
    request.sealId,
    versionId,
    request.pageNumber,
    request.x,
    request.y,
    request.width,
    request.height,
    request.opacity,
    request.rotation,
    verificationCode
  );

  recordAudit('SEAL_APPLIED', 'SEAL_APPLICATION', applicationId, 'SUCCESS', JSON.stringify({ sha256: hash }));

  return {
    id: applicationId,
    fileId: request.fileId,
    sealId: request.sealId,
    stampedVersionId: versionId,
    verificationCode,
    status: 'COMPLETED',
    sha256: hash
  };
}
