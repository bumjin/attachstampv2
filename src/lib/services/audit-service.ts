import { getDb } from '../db';

export function recordAudit(
  action: string,
  targetType: string,
  targetId: string | null,
  result: string,
  detailsJson?: string
) {
  const db = getDb();
  db.prepare(
    `insert into audit_logs (id, action, target_type, target_id, result, details_json)
     values (?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), action, targetType, targetId, result, detailsJson ?? null);
}

export function listAuditLogs() {
  const db = getDb();
  return db
    .prepare(
      `select id, action, target_type, target_id, result, details_json, created_at
       from audit_logs
       order by created_at desc, id desc
       limit 200`
    )
    .all()
    .map((row) => {
      const record = row as {
        id: string;
        action: string;
        target_type: string;
        target_id: string | null;
        result: string;
        details_json: string | null;
        created_at: string;
      };
      return {
        id: record.id,
        action: record.action,
        targetType: record.target_type,
        targetId: record.target_id ?? '',
        result: record.result,
        detailsJson: record.details_json ?? undefined,
        createdAt: record.created_at
      };
    });
}
