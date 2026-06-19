import { getDb } from '../db';
import { AppError } from '../errors';
import { Approval, CreateApprovalRequest, StampPlacement } from '../types';
import { recordAudit } from './audit-service';
import { applySeal } from './seal-application-service';

const ALLOWED_TRANSITIONS: Record<string, Set<string>> = {
  draft: new Set(['reviewing']),
  reviewing: new Set(['approved', 'rejected']),
  approved: new Set(['completed']),
  rejected: new Set(),
  completed: new Set()
};

function mapApproval(row: Record<string, unknown>): Approval {
  return {
    id: String(row.id),
    fileId: String(row.file_id),
    sealId: row.seal_id ? String(row.seal_id) : undefined,
    title: String(row.title),
    state: String(row.state),
    createdAt: String(row.created_at)
  };
}

export function createApproval(request: CreateApprovalRequest): Approval {
  const id = crypto.randomUUID();
  const db = getDb();

  db.prepare(
    `insert into approvals (id, file_id, seal_id, state, title)
     values (?, ?, ?, 'draft', ?)`
  ).run(id, request.fileId, request.sealId, request.title);
  db.prepare(
    `insert into approval_history (id, approval_id, from_state, to_state, comment)
     values (?, ?, null, 'draft', 'created')`
  ).run(crypto.randomUUID(), id);

  recordAudit('APPROVAL_CREATED', 'APPROVAL', id, 'SUCCESS', JSON.stringify({ title: request.title }));
  return findApprovalById(id);
}

export async function changeApprovalState(
  id: string,
  state: string,
  placement?: StampPlacement,
  comment?: string
): Promise<Approval> {
  const current = findApprovalById(id);
  const next = state.toLowerCase();
  const allowed = ALLOWED_TRANSITIONS[current.state] ?? new Set<string>();

  if (!allowed.has(next)) {
    throw new AppError(`Invalid approval transition from ${current.state} to ${next}`);
  }

  if (next === 'completed' && current.sealId) {
    await applySeal({
      fileId: current.fileId,
      sealId: current.sealId,
      pageNumber: placement?.pageNumber ?? 0,
      x: placement?.x ?? 100,
      y: placement?.y ?? 100,
      width: placement?.width ?? 120,
      height: placement?.height ?? 120,
      opacity: placement?.opacity ?? 1,
      rotation: placement?.rotation ?? 0,
      stampMode: placement?.stampMode ?? 'normal',
      verificationCode: `approval-${id}`
    });
  }

  const db = getDb();
  db.prepare("update approvals set state = ?, updated_at = datetime('now') where id = ?").run(next, id);
  db.prepare(
    `insert into approval_history (id, approval_id, from_state, to_state, comment)
     values (?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), id, current.state, next, comment ?? null);

  recordAudit('APPROVAL_STATE_CHANGED', 'APPROVAL', id, 'SUCCESS', JSON.stringify({ state: next }));

  if (next === 'completed') {
    db.prepare(
      `insert into outbox_events (id, event_type, aggregate_id, payload, status, next_attempt_at)
       values (?, 'APPROVAL_COMPLETED', ?, ?, 'PENDING', datetime('now'))`
    ).run(crypto.randomUUID(), id, JSON.stringify({ approvalId: id }));
  }

  return findApprovalById(id);
}

export function listApprovals(): Approval[] {
  const db = getDb();
  return db
    .prepare('select id, file_id, seal_id, title, state, created_at from approvals order by created_at desc')
    .all()
    .map((row) => mapApproval(row as Record<string, unknown>));
}

function findApprovalById(id: string): Approval {
  const db = getDb();
  const row = db
    .prepare('select id, file_id, seal_id, title, state, created_at from approvals where id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!row) throw new AppError('Approval not found', 404);
  return mapApproval(row);
}
