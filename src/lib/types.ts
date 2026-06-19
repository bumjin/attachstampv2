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

export interface AuthUser extends CurrentUser {
  id: string;
}
