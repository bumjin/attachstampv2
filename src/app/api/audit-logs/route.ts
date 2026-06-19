import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRole, requireAuth } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { listAuditLogs } from '@/lib/services/audit-service';

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    if (!hasAnyRole(user, ['ADMIN', 'VIEWER'])) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.json(listAuditLogs());
  } catch (error) {
    return errorResponse(error);
  }
}
