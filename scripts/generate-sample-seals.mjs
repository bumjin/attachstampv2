import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const OUTPUT_DIR = path.join(process.cwd(), 'public', 'samples', 'seals');

const RED = '#c41e3a';
const DARK_RED = '#8b0000';
const LIGHT_RED = '#e85d5d';

function escapeXml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function circularSealSvg({ title, subtitle, footer, size = 320 }) {
  const center = size / 2;
  const radius = size * 0.42;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="transparent"/>
  <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${RED}" stroke-width="8"/>
  <circle cx="${center}" cy="${center}" r="${radius - 14}" fill="none" stroke="${RED}" stroke-width="3"/>
  <text x="${center}" y="${center - 28}" text-anchor="middle" fill="${RED}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="34" font-weight="700">${escapeXml(title)}</text>
  <text x="${center}" y="${center + 18}" text-anchor="middle" fill="${DARK_RED}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="22" font-weight="700">${escapeXml(subtitle)}</text>
  <text x="${center}" y="${center + 56}" text-anchor="middle" fill="${RED}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="18" font-weight="700">${escapeXml(footer)}</text>
</svg>`;
}

function squareSealSvg({ label, lines, size = 280 }) {
  const padding = 18;
  const inner = size - padding * 2;
  const lineHeight = 34;
  const startY = size / 2 - ((lines.length - 1) * lineHeight) / 2 + 8;

  const lineNodes = lines
    .map(
      (line, index) =>
        `<text x="${size / 2}" y="${startY + index * lineHeight}" text-anchor="middle" fill="${RED}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="28" font-weight="700">${escapeXml(line)}</text>`
    )
    .join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="transparent"/>
  <rect x="${padding}" y="${padding}" width="${inner}" height="${inner}" fill="none" stroke="${RED}" stroke-width="7" rx="6"/>
  <rect x="${padding + 10}" y="${padding + 10}" width="${inner - 20}" height="${inner - 20}" fill="none" stroke="${RED}" stroke-width="2" rx="4"/>
  ${lineNodes}
  <text x="${size / 2}" y="${size - 24}" text-anchor="middle" fill="${DARK_RED}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="16" font-weight="700">${escapeXml(label)}</text>
</svg>`;
}

function ovalSealSvg({ top, middle, bottom, width = 300, height = 220 }) {
  const cx = width / 2;
  const cy = height / 2;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="transparent"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${width * 0.42}" ry="${height * 0.38}" fill="none" stroke="${LIGHT_RED}" stroke-width="7"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${width * 0.36}" ry="${height * 0.32}" fill="none" stroke="${LIGHT_RED}" stroke-width="2"/>
  <text x="${cx}" y="${cy - 24}" text-anchor="middle" fill="${LIGHT_RED}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="28" font-weight="700">${escapeXml(top)}</text>
  <text x="${cx}" y="${cy + 8}" text-anchor="middle" fill="${DARK_RED}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="24" font-weight="700">${escapeXml(middle)}</text>
  <text x="${cx}" y="${cy + 40}" text-anchor="middle" fill="${LIGHT_RED}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="18" font-weight="700">${escapeXml(bottom)}</text>
</svg>`;
}

function personalNameSealSvg(name, size = 180) {
  const padding = 16;
  const inner = size - padding * 2;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="transparent"/>
  <rect x="${padding}" y="${padding}" width="${inner}" height="${inner}" fill="none" stroke="${RED}" stroke-width="5" rx="4"/>
  <text x="${size / 2}" y="${size / 2 + 10}" text-anchor="middle" fill="${RED}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif" font-size="42" font-weight="700">${escapeXml(name)}</text>
</svg>`;
}

const samples = [
  {
    filename: '01-gwanin-company.png',
    description: '관인 - 법인/기관 원형 직인',
    svg: circularSealSvg({
      title: '주식회사',
      subtitle: '어태치스탬프',
      footer: '관인'
    })
  },
  {
    filename: '02-jigin-representative.png',
    description: '직인 - 대표자 직인',
    svg: squareSealSvg({
      label: '직인',
      lines: ['대표이사', '홍길동', '인']
    })
  },
  {
    filename: '03-chingin-department.png',
    description: '청인 - 부서/팀 직인',
    svg: ovalSealSvg({
      top: '총무팀',
      middle: '청인',
      bottom: 'AttachStamp'
    })
  },
  {
    filename: '04-jigin-finance.png',
    description: '직인 - 재무/회계 직인',
    svg: squareSealSvg({
      label: '직인',
      lines: ['재무회계', '팀장', '인']
    })
  },
  {
    filename: '05-gwanin-branch.png',
    description: '관인 - 지사/지점 관인',
    svg: circularSealSvg({
      title: '서울지사',
      subtitle: '어태치스탬프',
      footer: '관인',
      size: 300
    })
  },
  {
    filename: '06-personal-name-seal.png',
    description: '개인명의 인 - 담당자 인감',
    svg: personalNameSealSvg('김철')
  }
];

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const sample of samples) {
    const outputPath = path.join(OUTPUT_DIR, sample.filename);
    await sharp(Buffer.from(sample.svg)).png().toFile(outputPath);
    console.log(`created ${sample.filename} (${sample.description})`);
  }

  const readme = `# 관인 샘플 이미지

관인 등록 화면에서 업로드 테스트용 PNG 샘플입니다.

| 파일 | 설명 |
|------|------|
${samples.map((sample) => `| \`${sample.filename}\` | ${sample.description} |`).join('\n')}

브라우저에서 미리보기: \`/samples/seals/<파일명>\`
`;

  fs.writeFileSync(path.join(OUTPUT_DIR, 'README.md'), readme, 'utf8');
  console.log(`\nOutput directory: ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
