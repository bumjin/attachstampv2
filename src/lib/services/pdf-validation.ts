import { PDFDocument } from 'pdf-lib';
import { AppError } from '../errors';

export function validatePdf(content: Buffer) {
  if (!content.length) {
    throw new AppError('PDF 파일이 비어 있습니다.');
  }
  if (content.length < 4 || content.subarray(0, 4).toString('ascii') !== '%PDF') {
    throw new AppError('유효한 PDF 파일이 아닙니다.');
  }

  return PDFDocument.load(content).then((document) => {
    if (document.getPageCount() < 1) {
      throw new AppError('페이지가 없는 PDF 파일입니다.');
    }
  }).catch((error) => {
    if (error instanceof AppError) throw error;
    throw new AppError('PDF 파일을 읽을 수 없습니다.');
  });
}

export function stampedFilename(originalFilename: string) {
  if (!originalFilename) return 'stamped.pdf';
  const dotIndex = originalFilename.lastIndexOf('.');
  if (dotIndex <= 0) return `${originalFilename}-stamped.pdf`;
  return `${originalFilename.slice(0, dotIndex)}-stamped.pdf`;
}
