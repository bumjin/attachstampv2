import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRole, requireAuth } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { changeApprovalState } from '@/lib/services/approval-service';
import { StampPlacement } from '@/lib/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireAuth(request);
    if (!hasAnyRole(user, ['ADMIN', 'APPROVER'])) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = (await request.json()) as { state?: string; placement?: StampPlacement; comment?: string };
    if (!body.state) {
      return NextResponse.json({ message: 'state is required' }, { status: 400 });
    }

    return NextResponse.json(await changeApprovalState(id, body.state, body.placement, body.comment));
  } catch (error) {
    return errorResponse(error);
  }
}
