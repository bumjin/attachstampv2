import { getDb } from '../db';
import { AppError } from '../errors';
import { sha256Hex } from '../sha256';
import { getStorageObject, guessContentType, putStorageObject } from '../storage';
import { Seal } from '../types';
import { recordAudit } from './audit-service';

function mapSeal(row: Record<string, unknown>): Seal {
  return {
    id: String(row.id),
    name: String(row.name),
    imageSha256: String(row.image_sha256),
    active: Boolean(row.active),
    createdAt: String(row.created_at)
  };
}

export async function createSeal(name: string, image: File): Promise<Seal> {
  const content = Buffer.from(await image.arrayBuffer());
  const id = crypto.randomUUID();
  const filename = image.name || 'seal.bin';
  const contentType = image.type || 'application/octet-stream';
  const storageKey = `seals/${id}/${filename}`;
  const hash = sha256Hex(content);

  putStorageObject(storageKey, content, contentType);

  const db = getDb();
  db.prepare(
    `insert into seals (id, name, image_storage_key, image_sha256, active)
     values (?, ?, ?, ?, 1)`
  ).run(id, name, storageKey, hash);

  recordAudit('SEAL_CREATED', 'SEAL', id, 'SUCCESS', JSON.stringify({ name }));
  return findSealById(id);
}

export function listSeals(): Seal[] {
  const db = getDb();
  return db
    .prepare('select id, name, image_storage_key, image_sha256, active, created_at from seals order by created_at desc')
    .all()
    .map((row) => mapSeal(row as Record<string, unknown>));
}

export function findSealById(id: string): Seal {
  const db = getDb();
  const row = db
    .prepare('select id, name, image_storage_key, image_sha256, active, created_at from seals where id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!row) throw new AppError('Seal not found', 404);
  return mapSeal(row);
}

export function loadSealImage(id: string) {
  const db = getDb();
  const row = db.prepare('select image_storage_key from seals where id = ?').get(id) as { image_storage_key: string } | undefined;
  if (!row) throw new AppError('Seal not found', 404);
  return {
    content: getStorageObject(row.image_storage_key),
    contentType: guessContentType(row.image_storage_key)
  };
}

export function getSealImageContent(sealId: string) {
  const db = getDb();
  const row = db.prepare('select image_storage_key from seals where id = ?').get(sealId) as { image_storage_key: string } | undefined;
  if (!row) throw new AppError('Seal not found', 404);
  return getStorageObject(row.image_storage_key);
}
