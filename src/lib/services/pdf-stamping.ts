import QRCode from 'qrcode';
import sharp from 'sharp';
import { PDFDocument, degrees } from 'pdf-lib';
import { AppError } from '../errors';
import { StampPlacement } from '../types';

export interface StampOptions extends StampPlacement {
  verificationCode: string;
}

async function createQrPng(text: string, size: number) {
  return QRCode.toBuffer(text, {
    type: 'png',
    width: size,
    margin: 0
  });
}

function clampOpacity(opacity: number) {
  return Math.min(Math.max(opacity, 0), 1);
}

async function splitSealImage(sealImage: Buffer) {
  const meta = await sharp(sealImage).metadata();
  const width = meta.width ?? 1;
  const height = meta.height ?? 1;
  const half = Math.floor(height / 2);

  const [top, bottom] = await Promise.all([
    sharp(sealImage).extract({ left: 0, top: 0, width, height: half }).png().toBuffer(),
    sharp(sealImage).extract({ left: 0, top: half, width, height: height - half }).png().toBuffer()
  ]);

  return { top, bottom };
}

async function embedSealImage(document: PDFDocument, image: Buffer) {
  return document.embedPng(image).catch(async () => document.embedJpg(image));
}

async function drawQrBesideSeal(
  page: ReturnType<PDFDocument['getPages']>[number],
  document: PDFDocument,
  verificationCode: string,
  x: number,
  y: number,
  sealWidth: number,
  sealHeight: number
) {
  const qrBuffer = await createQrPng(verificationCode, 96);
  const qr = await document.embedPng(qrBuffer);
  const qrSize = Math.min(sealWidth, sealHeight) * 0.45;
  page.drawImage(qr, {
    x: x + sealWidth + 8,
    y,
    width: qrSize,
    height: qrSize
  });
}

async function stampNormal(
  document: PDFDocument,
  sealImage: Buffer,
  options: StampOptions
) {
  const pages = document.getPages();
  const page = pages[options.pageNumber];
  const seal = await embedSealImage(document, sealImage);
  const opacity = clampOpacity(options.opacity);

  page.drawImage(seal, {
    x: options.x,
    y: options.y,
    width: options.width,
    height: options.height,
    rotate: degrees(options.rotation),
    opacity
  });

  await drawQrBesideSeal(page, document, options.verificationCode, options.x, options.y, options.width, options.height);
}

async function stampGap(
  document: PDFDocument,
  sealImage: Buffer,
  options: StampOptions
) {
  const pages = document.getPages();
  if (options.pageNumber < 0 || options.pageNumber >= pages.length - 1) {
    throw new AppError('간인은 인접한 두 페이지 사이에만 적용할 수 있습니다.');
  }

  const pageTop = pages[options.pageNumber];
  const pageBottom = pages[options.pageNumber + 1];
  const { top, bottom } = await splitSealImage(sealImage);
  const topSeal = await embedSealImage(document, top);
  const bottomSeal = await embedSealImage(document, bottom);
  const opacity = clampOpacity(options.opacity);
  const halfHeight = options.height / 2;
  const bottomPageHeight = pageBottom.getHeight();

  pageTop.drawImage(topSeal, {
    x: options.x,
    y: 0,
    width: options.width,
    height: halfHeight,
    rotate: degrees(options.rotation),
    opacity
  });

  pageBottom.drawImage(bottomSeal, {
    x: options.x,
    y: bottomPageHeight - halfHeight,
    width: options.width,
    height: halfHeight,
    rotate: degrees(options.rotation),
    opacity
  });

  await drawQrBesideSeal(
    pageTop,
    document,
    options.verificationCode,
    options.x,
    0,
    options.width,
    halfHeight
  );
}

export async function stampPdf(pdf: Buffer, sealImage: Buffer, options: StampOptions) {
  try {
    const document = await PDFDocument.load(pdf);
    const pages = document.getPages();

    if (options.pageNumber < 0 || options.pageNumber >= pages.length) {
      throw new AppError('유효하지 않은 PDF 페이지입니다.');
    }

    if (options.stampMode === 'gap') {
      await stampGap(document, sealImage, options);
    } else {
      await stampNormal(document, sealImage, options);
    }

    return Buffer.from(await document.save());
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('PDF 날인 처리에 실패했습니다.');
  }
}
