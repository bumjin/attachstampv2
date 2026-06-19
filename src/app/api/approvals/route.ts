import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRole, requireAuth } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { changeApprovalState, createApproval, listApprovals } from '@/lib/services/approval-service';
import { CreateApprovalRequest, StampPlacement } from '@/lib/types';

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    if (!hasAnyRole(user, ['ADMIN', 'APPROVER', 'VIEWER'])) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.json(listApprovals());
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    if (!hasAnyRole(user, ['ADMIN', 'APPROVER'])) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    const body = (await request.json()) as CreateApprovalRequest;
    if (!body.title || !body.fileId || !body.sealId) {
      return NextResponse.json({ message: 'title, fileId and sealId are required' }, { status: 400 });
    }

    return NextResponse.json(createApproval(body));
  } catch (error) {
    return errorResponse(error);
  }
}
