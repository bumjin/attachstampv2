# AttachStamp v2

Spring Boot + React 기반 [attachstamp](../attachstamp)를 **Docker 없이** 실행할 수 있도록 Next.js 풀스택으로 재구성한 프로젝트입니다.

- **프론트엔드**: Next.js App Router + React
- **백엔드**: Next.js Route Handlers (`/api/*`)
- **DB**: SQLite (`data/attachstamp.db`)
- **파일 저장**: 로컬 디렉터리 (`storage/`)

## 로컬 실행

```powershell
cd attachstampv2
npm install
npm run dev
```

브라우저에서 `http://localhost:3000` 으로 접속합니다.

초기 계정:

- 아이디: `admin`
- 비밀번호: `admin1234`
- 역할: `ADMIN`, `APPROVER`, `OPERATOR`, `VIEWER`

## 빌드

```powershell
npm run build
npm start
```

## 주요 API

기존 attachstamp와 동일한 경로를 사용합니다.

- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/files`
- `GET /api/files`
- `POST /api/seals`
- `GET /api/seals`
- `POST /api/approvals`
- `PATCH /api/approvals/{id}/state`
- `GET /api/audit-logs`
- `GET /api/health`

## attachstamp v1과의 차이

| 항목 | attachstamp (v1) | attachstampv2 |
|------|------------------|---------------|
| 실행 | Docker Compose | `npm run dev` |
| 백엔드 | Spring Boot | Next.js API Routes |
| DB | PostgreSQL | SQLite |
| 스토리지 | MinIO (S3) | 로컬 파일시스템 |
| UI | Vite + React | Next.js |

## 환경 변수

`.env.local` (선택):

```env
JWT_SECRET=local-dev-secret-local-dev-secret-local-dev-secret
```

## 데이터 위치

- SQLite DB: `data/attachstamp.db`
- 업로드/날인 파일: `storage/`

두 디렉터리는 `.gitignore`에 포함되어 있습니다.

## 관인 샘플 이미지

관인 등록 테스트용 PNG 샘플이 `public/samples/seals/` 에 있습니다.

```powershell
npm run samples:seals
```

| 파일 | 설명 |
|------|------|
| `01-gwanin-company.png` | 관인 - 법인/기관 원형 직인 |
| `02-jigin-representative.png` | 직인 - 대표자 직인 |
| `03-chingin-department.png` | 청인 - 부서/팀 직인 |
| `04-jigin-finance.png` | 직인 - 재무/회계 직인 |
| `05-gwanin-branch.png` | 관인 - 지사/지점 관인 |
| `06-personal-name-seal.png` | 개인명의 인 - 담당자 인감 |

브라우저 미리보기: `http://localhost:3000/samples/seals/01-gwanin-company.png`
