import fs from 'fs';
import path from 'path';
import { STORAGE_ROOT } from './config';

function ensureRoot() {
  fs.mkdirSync(STORAGE_ROOT, { recursive: true });
}

export function putStorageObject(storageKey: string, content: Buffer, _contentType?: string) {
  ensureRoot();
  const target = path.join(STORAGE_ROOT, storageKey);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

export function getStorageObject(storageKey: string): Buffer {
  const target = path.join(STORAGE_ROOT, storageKey);
  return fs.readFileSync(target);
}

export function guessContentType(storageKey: string): string {
  const lower = storageKey.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return 'application/octet-stream';
}
