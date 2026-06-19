export type Role = 'ADMIN' | 'APPROVER' | 'OPERATOR' | 'VIEWER';

export interface CurrentUser {
  username: string;
  roles: Role[];
}

export interface AuthResponse extends CurrentUser {
  accessToken: string;
  tokenType: 'Bearer';
}

export interface ApiFile {
  id: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
  stampedVersionId?: string;
}

export interface Seal {
  id: string;
  name: string;
  imageSha256: string;
  active: boolean;
  createdAt: string;
}

export interface Approval {
  id: string;
  title: string;
  state: string;
  fileId: string;
  sealId?: string;
  createdAt: string;
}

export interface CreateApprovalRequest {
  title: string;
  fileId: string;
  sealId: string;
}

export interface AuditLog {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  result: string;
  detailsJson?: string;
  createdAt: string;
}

export type StampMode = 'normal' | 'gap';

export interface StampPlacement {
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  rotation: number;
  stampMode?: StampMode;
}

export class ApiClient {
  constructor(private readonly token?: string) {}

  async login(username: string, password: string): Promise<AuthResponse> {
    return this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
      headers: { 'Content-Type': 'application/json' }
    });
  }

  async me(): Promise<CurrentUser> {
    return this.request('/api/auth/me');
  }

  async files(): Promise<ApiFile[]> {
    return this.request('/api/files');
  }

  async uploadFile(file: File): Promise<ApiFile> {
    const body = new FormData();
    body.append('file', file);
    return this.request('/api/files', {
      method: 'POST',
      body
    });
  }

  async seals(): Promise<Seal[]> {
    return this.request('/api/seals');
  }

  async createSeal(name: string, image: File): Promise<Seal> {
    const body = new FormData();
    body.append('name', name);
    body.append('image', image);
    return this.request('/api/seals', {
      method: 'POST',
      body
    });
  }

  async approvals(): Promise<Approval[]> {
    return this.request('/api/approvals');
  }

  async createApproval(request: CreateApprovalRequest): Promise<Approval> {
    return this.request('/api/approvals', {
      method: 'POST',
      body: JSON.stringify(request),
      headers: { 'Content-Type': 'application/json' }
    });
  }

  async changeApprovalState(id: string, state: string, placement?: StampPlacement): Promise<Approval> {
    return this.request(`/api/approvals/${id}/state`, {
      method: 'PATCH',
      body: JSON.stringify({ state, placement }),
      headers: { 'Content-Type': 'application/json' }
    });
  }

  async fetchOriginalPdf(fileId: string): Promise<ArrayBuffer> {
    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const response = await fetch(`/api/files/${fileId}/download/original`, { headers });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }
    return response.arrayBuffer();
  }

  async fetchSealImageUrl(sealId: string): Promise<string> {
    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const response = await fetch(`/api/seals/${sealId}/image`, { headers });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }

  async downloadSealImage(sealId: string, sealName: string): Promise<void> {
    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const response = await fetch(`/api/seals/${sealId}/image`, { headers });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }

    const blob = await response.blob();
    const extension = blob.type === 'image/jpeg' ? 'jpg' : 'png';
    triggerBrowserDownload(blob, `${sanitizeFilename(sealName)}.${extension}`);
  }

  async auditLogs(): Promise<AuditLog[]> {
    return this.request('/api/audit-logs');
  }

  async downloadStampedFile(fileId: string, fallbackFilename: string): Promise<void> {
    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const response = await fetch(`/api/files/${fileId}/download/stamped`, { headers });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }

    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition');
    const filename = parseContentDispositionFilename(disposition) ?? stampedFilename(fallbackFilename);
    triggerBrowserDownload(blob, filename);
  }

  async downloadOriginalFile(fileId: string, fallbackFilename: string): Promise<void> {
    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const response = await fetch(`/api/files/${fileId}/download/original`, { headers });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }

    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition');
    const filename = parseContentDispositionFilename(disposition) ?? fallbackFilename;
    triggerBrowserDownload(blob, filename);
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const response = await fetch(path, { ...init, headers });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }
    return response.json() as Promise<T>;
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string };
    if (data.message) {
      return data.message;
    }
  } catch {
    // ignore non-json error bodies
  }
  return `API 요청 실패: ${response.status}`;
}

function parseContentDispositionFilename(disposition: string | null): string | null {
  if (!disposition) return null;
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    return decodeURIComponent(utf8Match[1]);
  }
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  return plainMatch?.[1] ?? null;
}

function stampedFilename(originalFilename: string): string {
  const dotIndex = originalFilename.lastIndexOf('.');
  if (dotIndex <= 0) {
    return `${originalFilename}-stamped.pdf`;
  }
  return `${originalFilename.slice(0, dotIndex)}-stamped.pdf`;
}

function sanitizeFilename(value: string): string {
  const trimmed = value.trim() || 'seal';
  return trimmed.replace(/[\\/:*?"<>|]/g, '_');
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
