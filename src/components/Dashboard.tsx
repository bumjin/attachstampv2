'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Download, Eye } from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  ApiClient,
  ApiFile,
  Approval,
  AuditLog,
  AuthResponse,
  CurrentUser,
  Seal,
  StampPlacement
} from '@/lib/api/client';
import { LoginPage } from '@/components/auth/LoginPage';
import { AdminLayout, Section } from '@/components/layout/AdminLayout';
import { StampPreviewModal } from '@/components/stamping/StampPreviewModal';
import { SealPreviewModal } from '@/components/seals/SealPreviewModal';

interface DashboardData {
  files: ApiFile[];
  seals: Seal[];
  approvals: Approval[];
  auditLogs: AuditLog[];
}

const emptyData: DashboardData = {
  files: [],
  seals: [],
  approvals: [],
  auditLogs: []
};

export function Dashboard() {
  const [token, setToken] = useState('');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [section, setSection] = useState<Section>('files');
  const [data, setData] = useState<DashboardData>(emptyData);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const client = useMemo(() => new ApiClient(token), [token]);

  useEffect(() => {
    const savedToken = localStorage.getItem('attachstamp.token') ?? '';
    const rawUser = localStorage.getItem('attachstamp.user');
    setToken(savedToken);
    setUser(rawUser ? (JSON.parse(rawUser) as CurrentUser) : null);
  }, []);

  useEffect(() => {
    if (!token) return;
    void refresh();
  }, [token]);

  async function refresh() {
    setError('');
    try {
      const [files, seals, approvals, auditLogs] = await Promise.all([
        client.files(),
        client.seals(),
        client.approvals(),
        client.auditLogs()
      ]);
      setData({ files, seals, approvals, auditLogs });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '데이터 조회 실패');
    }
  }

  async function runAction<T>(successMessage: string, action: () => Promise<T>) {
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(successMessage);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '요청 처리 실패');
    }
  }

  function login(auth: AuthResponse) {
    setToken(auth.accessToken);
    setUser({ username: auth.username, roles: auth.roles });
    localStorage.setItem('attachstamp.token', auth.accessToken);
    localStorage.setItem('attachstamp.user', JSON.stringify({ username: auth.username, roles: auth.roles }));
  }

  function logout() {
    setToken('');
    setUser(null);
    localStorage.removeItem('attachstamp.token');
    localStorage.removeItem('attachstamp.user');
  }

  if (!token || !user) {
    return <LoginPage onLogin={login} />;
  }

  return (
    <AdminLayout user={user} activeSection={section} onSectionChange={setSection} onLogout={logout}>
      <main className="content">
        <div className="content-heading">
          <div>
            <h1>{titleFor(section)}</h1>
            <p>총 {countFor(section, data)}건</p>
          </div>
          <div className="toolbar">
            <button type="button" onClick={refresh}>새로고침</button>
            <button type="button" onClick={() => exportSection(section, data)}>Excel</button>
          </div>
        </div>
        {error && <p className="form-error">{error}</p>}
        {notice && <p className="form-notice">{notice}</p>}
        {section === 'files' && (
          <FilePanel
            files={data.files}
            onUpload={(file) => runAction('첨부 파일을 업로드했습니다.', () => client.uploadFile(file))}
            onDownloadOriginal={(fileId, filename) =>
              runAction('원본 파일을 다운로드했습니다.', () => client.downloadOriginalFile(fileId, filename))
            }
            onDownloadStamped={(fileId, filename) =>
              runAction('날인본 PDF를 다운로드했습니다.', () => client.downloadStampedFile(fileId, filename))
            }
          />
        )}
        {section === 'seals' && (
          <SealPanel
            client={client}
            seals={data.seals}
            onCreate={(name, image) => runAction('관인을 등록했습니다.', () => client.createSeal(name, image))}
            onDownload={(sealId, sealName) =>
              runAction('관인 이미지를 다운로드했습니다.', () => client.downloadSealImage(sealId, sealName))
            }
          />
        )}
        {section === 'approvals' && (
          <ApprovalPanel
            client={client}
            files={data.files}
            seals={data.seals}
            approvals={data.approvals}
            onCreate={(title, fileId, sealId) =>
              runAction('결재를 생성했습니다.', () => client.createApproval({ title, fileId, sealId }))
            }
            onChangeState={(id, state, placement) =>
              runAction(
                state === 'completed' ? '결재 완료 처리와 자동 날인을 요청했습니다.' : '결재 상태를 변경했습니다.',
                () => client.changeApprovalState(id, state, placement)
              )
            }
            onDownloadStamped={(fileId, filename) =>
              runAction('날인본 PDF를 다운로드했습니다.', () => client.downloadStampedFile(fileId, filename))
            }
          />
        )}
        {section === 'audit' && <AuditTable logs={data.auditLogs} />}
        {section === 'users' && <UserPanel user={user} />}
      </main>
    </AdminLayout>
  );
}

function titleFor(section: Section) {
  return {
    files: '파일 이력',
    seals: '관인 관리',
    approvals: '결재 관리',
    audit: '감사 로그',
    users: '사용자 관리'
  }[section];
}

function countFor(section: Section, data: DashboardData) {
  return {
    files: data.files.length,
    seals: data.seals.length,
    approvals: data.approvals.length,
    audit: data.auditLogs.length,
    users: 1
  }[section];
}

function exportSection(section: Section, data: DashboardData) {
  const rows = {
    files: data.files,
    seals: data.seals,
    approvals: data.approvals,
    audit: data.auditLogs,
    users: []
  }[section];
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, titleFor(section));
  XLSX.writeFile(workbook, `attachstamp-${section}.xlsx`);
}

function FilePanel({
  files,
  onUpload,
  onDownloadOriginal,
  onDownloadStamped
}: {
  files: ApiFile[];
  onUpload: (file: File) => Promise<void>;
  onDownloadOriginal: (fileId: string, filename: string) => Promise<void>;
  onDownloadStamped: (fileId: string, filename: string) => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    const form = event.currentTarget;
    await onUpload(file);
    setFile(null);
    form.reset();
  }

  return (
    <div className="panel-stack">
      <form className="action-panel" onSubmit={submit}>
        <h2>첨부 PDF 업로드</h2>
        <label>
          PDF 파일
          <input
            aria-label="첨부 PDF 파일"
            accept="application/pdf"
            type="file"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </label>
        <button type="submit" disabled={!file}>업로드</button>
      </form>
      <FileTable
        files={files}
        onDownloadOriginal={onDownloadOriginal}
        onDownloadStamped={onDownloadStamped}
      />
    </div>
  );
}

function FileTable({
  files,
  onDownloadOriginal,
  onDownloadStamped
}: {
  files: ApiFile[];
  onDownloadOriginal: (fileId: string, filename: string) => Promise<void>;
  onDownloadStamped: (fileId: string, filename: string) => Promise<void>;
}) {
  return (
    <table>
      <thead><tr><th>파일명</th><th>형식</th><th>크기</th><th>SHA256</th><th>날인본</th></tr></thead>
      <tbody>
        {files.map((file) => (
          <tr key={file.id}>
            <td>
              <div className="seal-name-cell">
                <span>{file.originalFilename}</span>
                <div className="icon-actions">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`${file.originalFilename} 다운로드`}
                    title="다운로드"
                    onClick={() => void onDownloadOriginal(file.id, file.originalFilename)}
                  >
                    <Download size={16} aria-hidden />
                  </button>
                </div>
              </div>
            </td>
            <td>{file.contentType}</td>
            <td>{file.sizeBytes}</td>
            <td>{file.sha256}</td>
            <td>
              {file.stampedVersionId ? (
                <button type="button" onClick={() => onDownloadStamped(file.id, file.originalFilename)}>
                  다운로드
                </button>
              ) : (
                <span className="muted">-</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SealPanel({
  client,
  seals,
  onCreate,
  onDownload
}: {
  client: ApiClient;
  seals: Seal[];
  onCreate: (name: string, image: File) => Promise<void>;
  onDownload: (sealId: string, sealName: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [previewTarget, setPreviewTarget] = useState<Seal | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !image) return;
    const form = event.currentTarget;
    await onCreate(name.trim(), image);
    setName('');
    setImage(null);
    form.reset();
  }

  return (
    <div className="panel-stack">
      <form className="action-panel" onSubmit={submit}>
        <h2>관인 등록</h2>
        <label>
          관인명
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          관인 이미지
          <input
            aria-label="관인 이미지"
            accept="image/png,image/jpeg"
            type="file"
            onChange={(event) => setImage(event.target.files?.[0] ?? null)}
          />
        </label>
        <button type="submit" disabled={!name.trim() || !image}>등록</button>
      </form>
      <SealTable
        seals={seals}
        onPreview={setPreviewTarget}
        onDownload={onDownload}
      />
      {previewTarget && (
        <SealPreviewModal
          open
          client={client}
          sealId={previewTarget.id}
          sealName={previewTarget.name}
          onClose={() => setPreviewTarget(null)}
        />
      )}
    </div>
  );
}

function SealTable({
  seals,
  onPreview,
  onDownload
}: {
  seals: Seal[];
  onPreview: (seal: Seal) => void;
  onDownload: (sealId: string, sealName: string) => Promise<void>;
}) {
  return (
    <table>
      <thead><tr><th>관인명</th><th>상태</th><th>이미지 해시</th></tr></thead>
      <tbody>
        {seals.map((seal) => (
          <tr key={seal.id}>
            <td>
              <div className="seal-name-cell">
                <span>{seal.name}</span>
                <div className="icon-actions">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`${seal.name} 미리보기`}
                    title="미리보기"
                    onClick={() => onPreview(seal)}
                  >
                    <Eye size={16} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`${seal.name} 다운로드`}
                    title="다운로드"
                    onClick={() => void onDownload(seal.id, seal.name)}
                  >
                    <Download size={16} aria-hidden />
                  </button>
                </div>
              </div>
            </td>
            <td>{seal.active ? '활성' : '비활성'}</td>
            <td>{seal.imageSha256}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ApprovalPanel({
  client,
  files,
  seals,
  approvals,
  onCreate,
  onChangeState,
  onDownloadStamped
}: {
  client: ApiClient;
  files: ApiFile[];
  seals: Seal[];
  approvals: Approval[];
  onCreate: (title: string, fileId: string, sealId: string) => Promise<void>;
  onChangeState: (id: string, state: string, placement?: StampPlacement) => Promise<void>;
  onDownloadStamped: (fileId: string, filename: string) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [fileId, setFileId] = useState('');
  const [sealId, setSealId] = useState('');
  const [stampTarget, setStampTarget] = useState<{
    approval: Approval;
    file: ApiFile;
    seal: Seal;
  } | null>(null);

  const sealById = useMemo(() => new Map(seals.map((seal) => [seal.id, seal])), [seals]);
  const fileById = useMemo(() => new Map(files.map((file) => [file.id, file])), [files]);

  useEffect(() => {
    if (!fileId && files[0]) setFileId(files[0].id);
    if (!sealId && seals[0]) setSealId(seals[0].id);
  }, [files, seals, fileId, sealId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !fileId || !sealId) return;
    await onCreate(title.trim(), fileId, sealId);
    setTitle('');
  }

  return (
    <div className="panel-stack">
      <form className="action-panel" onSubmit={submit}>
        <h2>결재 첨부 날인 요청</h2>
        <label>
          결재 제목
          <input value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label>
          첨부 파일
          <select value={fileId} onChange={(event) => setFileId(event.target.value)}>
            {files.map((file) => <option key={file.id} value={file.id}>{file.originalFilename}</option>)}
          </select>
        </label>
        <label>
          적용 관인
          <select value={sealId} onChange={(event) => setSealId(event.target.value)}>
            {seals.map((seal) => <option key={seal.id} value={seal.id}>{seal.name}</option>)}
          </select>
        </label>
        <button type="submit" disabled={!title.trim() || !fileId || !sealId}>결재 생성</button>
      </form>
      <ApprovalTable
        files={files}
        approvals={approvals}
        onChangeState={onChangeState}
        onDownloadStamped={onDownloadStamped}
        onOpenStampPreview={(approval) => {
          const file = fileById.get(approval.fileId);
          const seal = approval.sealId ? sealById.get(approval.sealId) : undefined;
          if (!file || !seal) return;
          setStampTarget({ approval, file, seal });
        }}
      />
      {stampTarget && (
        <StampPreviewModal
          open
          client={client}
          fileId={stampTarget.file.id}
          sealId={stampTarget.seal.id}
          sealName={stampTarget.seal.name}
          filename={stampTarget.file.originalFilename}
          onClose={() => setStampTarget(null)}
          onConfirm={async (placement) => {
            await onChangeState(stampTarget.approval.id, 'completed', placement);
            setStampTarget(null);
          }}
        />
      )}
    </div>
  );
}

function ApprovalTable({
  files,
  approvals,
  onChangeState,
  onDownloadStamped,
  onOpenStampPreview
}: {
  files: ApiFile[];
  approvals: Approval[];
  onChangeState: (id: string, state: string, placement?: StampPlacement) => Promise<void>;
  onDownloadStamped: (fileId: string, filename: string) => Promise<void>;
  onOpenStampPreview: (approval: Approval) => void;
}) {
  const fileById = useMemo(() => new Map(files.map((file) => [file.id, file])), [files]);

  return (
    <table>
      <thead><tr><th>제목</th><th>상태</th><th>파일</th><th>관인</th><th>처리</th></tr></thead>
      <tbody>
        {approvals.map((approval) => (
          <tr key={approval.id}>
            <td>{approval.title}</td>
            <td>{approval.state}</td>
            <td>{approval.fileId}</td>
            <td>{approval.sealId ?? '-'}</td>
            <td>
              <ApprovalActions
                approval={approval}
                file={fileById.get(approval.fileId)}
                onChangeState={onChangeState}
                onDownloadStamped={onDownloadStamped}
                onOpenStampPreview={onOpenStampPreview}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ApprovalActions({
  approval,
  file,
  onChangeState,
  onDownloadStamped,
  onOpenStampPreview
}: {
  approval: Approval;
  file?: ApiFile;
  onChangeState: (id: string, state: string, placement?: StampPlacement) => Promise<void>;
  onDownloadStamped: (fileId: string, filename: string) => Promise<void>;
  onOpenStampPreview: (approval: Approval) => void;
}) {
  const actions: Array<{ label: string; state: string }> = [];
  if (approval.state === 'draft') actions.push({ label: '검토 요청', state: 'reviewing' });
  if (approval.state === 'reviewing') {
    actions.push({ label: '승인', state: 'approved' });
    actions.push({ label: '반려', state: 'rejected' });
  }
  if (approval.state === 'approved') actions.push({ label: '날인 위치 지정', state: 'completed' });

  const canDownloadStamped = approval.state === 'completed' && Boolean(file?.stampedVersionId);
  if (actions.length === 0 && !canDownloadStamped) return <span className="muted">완료</span>;

  return (
    <div className="row-actions">
      {actions.map((action) => (
        <button
          key={action.state}
          type="button"
          onClick={() =>
            action.state === 'completed'
              ? onOpenStampPreview(approval)
              : void onChangeState(approval.id, action.state)
          }
        >
          {action.label}
        </button>
      ))}
      {canDownloadStamped && file && (
        <button
          type="button"
          className="button-secondary"
          onClick={() => onDownloadStamped(approval.fileId, file.originalFilename)}
        >
          날인본 다운로드
        </button>
      )}
    </div>
  );
}

function AuditTable({ logs }: { logs: AuditLog[] }) {
  return (
    <table>
      <thead><tr><th>행위</th><th>대상</th><th>결과</th><th>상세</th></tr></thead>
      <tbody>{logs.map((log) => <tr key={log.id}><td>{log.action}</td><td>{log.targetType}</td><td>{log.result}</td><td>{log.detailsJson}</td></tr>)}</tbody>
    </table>
  );
}

function UserPanel({ user }: { user: CurrentUser }) {
  return (
    <section className="empty-panel">
      <h2>{user.username}</h2>
      <p>{user.roles.join(', ')}</p>
    </section>
  );
}
