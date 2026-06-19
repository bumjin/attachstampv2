import path from 'path';

export const JWT_SECRET = process.env.JWT_SECRET ?? 'local-dev-secret-local-dev-secret-local-dev-secret';
export const JWT_ISSUER = 'attachstamp';
export const JWT_EXPIRATION_MINUTES = 120;

export const DATA_DIR = path.join(process.cwd(), 'data');
export const DB_PATH = path.join(DATA_DIR, 'attachstamp.db');
export const STORAGE_ROOT = path.join(process.cwd(), 'storage');
