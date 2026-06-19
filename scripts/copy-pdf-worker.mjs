import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.worker.min.mjs');
const targetDir = path.join(root, 'public');
const target = path.join(targetDir, 'pdf.worker.min.mjs');

if (!fs.existsSync(source)) {
  console.warn('[copy-pdf-worker] legacy pdf.worker.min.mjs not found, skipping');
  process.exit(0);
}

fs.mkdirSync(targetDir, { recursive: true });
fs.copyFileSync(source, target);
console.log('[copy-pdf-worker] copied legacy worker to public/pdf.worker.min.mjs');
