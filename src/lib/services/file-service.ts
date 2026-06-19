import { getDb } from '../db';
import { AppError } from '../errors';
import { sha256Hex } from '../sha256';
import { getStorageObject, putStorageObject } from '../storage';
import { ApiFile } from '../types';
import { recordAudit } from './audit-service';
import { stampedFilename, validatePdf } from './pdf-validation';

const FILE_SELECT = `
select f.id,
       f.original_filename,
       f.content_type,
       f.size_bytes,
       f.storage_key,
       f.sha256,
       f.created_at,
       (
         select fv.id
         from file_versions fv
         where fv.file_id = f.id
           and fv.version_type = 'STAMPED'
         order by fv.created_at desc
         limit 1
       ) as stamped_version_id
from files f
`;

function mapFile(row: Record<string, unknown>): ApiFile {
  return {
    id: String(row.id),
    originalFilename: String(row.original_filename),
    contentType: String(row.content_type),
    sizeBytes: Number(row.size_bytes),
    sha256: String(row.sha256),
    createdAt: String(row.created_at),
    stampedVersionId: row.stamped_version_id ? String(row.stamped_version_id) : undefined
  };
}

export async function uploadFile(file: File): Promise<ApiFile> {
  const content = Buffer.from(await file.arrayBuffer());
  await validatePdf(content);

  const fileId = crypto.randomUUID();
  const versionId = crypto.randomUUID();
  const filename = file.name || 'upload.bin';
  const contentType = file.type || 'application/octet-stream';
  const storageKey = `original/${fileId}/${filename}`;
  const hash = sha256Hex(content);

  putStorageObject(storageKey, content, contentType);

  const db = getDb();
  db.prepare(
    `insert into files (id, original_filename, content_type, size_bytes, storage_key, sha256)
     values (?, ?, ?, ?, ?, ?)`
  ).run(fileId, filename, contentType, content.length, storageKey, hash);
  db.prepare(
    `insert into file_versions (id, file_id, version_type, storage_key, sha256)
     values (?, ?, 'ORIGINAL', ?, ?)`
  ).run(versionId, fileId, storageKey, hash);

  recordAudit('FILE_UPLOADED', 'FILE', fileId, 'SUCCESS', JSON.stringify({ filename }));
  return findFileById(fileId);
}

export function listFiles(): ApiFile[] {
  const db = getDb();
  return db.prepare(`${FILE_SELECT} order by f.created_at desc`).all().map((row) => mapFile(row as Record<string, unknown>));
}

export function findFileById(id: string): ApiFile {
  const db = getDb();
  const row = db.prepare(`${FILE_SELECT} where f.id = ?`).get(id) as Record<string, unknown> | undefined;
  if (!row) throw new AppError('File not found', 404);
  return mapFile(row);
}

export function downloadOriginal(fileId: string) {
  const file = findFileById(fileId);
  const content = getStorageObject(getStorageKey(fileId));
  recordAudit('FILE_DOWNLOADED', 'FILE', fileId, 'SUCCESS', JSON.stringify({ version: 'ORIGINAL' }));
  return {
    content,
    filename: file.originalFilename,
    contentType: file.contentType
  };
}

export function downloadStamped(fileId: string) {
  const file = findFileById(fileId);
  if (!file.stampedVersionId) {
    throw new AppError('Stamped version not found', 404);
  }

  const db = getDb();
  const storageKey = db
    .prepare('select storage_key from file_versions where id = ?')
    .get(file.stampedVersionId) as { storage_key: string } | undefined;

  if (!storageKey) {
    throw new AppError('Stamped version not found', 404);
  }

  const content = getStorageObject(storageKey.storage_key);
  recordAudit('FILE_DOWNLOADED', 'FILE', fileId, 'SUCCESS', JSON.stringify({ version: 'STAMPED' }));
  return {
    content,
    filename: stampedFilename(file.originalFilename),
    contentType: 'application/pdf'
  };
}

function getStorageKey(fileId: string) {
  const db = getDb();
  const row = db.prepare('select storage_key from files where id = ?').get(fileId) as { storage_key: string } | undefined;
  if (!row) throw new AppError('File not found', 404);
  return row.storage_key;
}

export function getOriginalContent(fileId: string) {
  return getStorageObject(getStorageKey(fileId));
}
