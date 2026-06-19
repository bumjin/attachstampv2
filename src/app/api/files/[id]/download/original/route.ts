import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRole, requireAuth } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { downloadOriginal } from '@/lib/services/file-service';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await requireAuth(request);
    if (!hasAnyRole(user, ['ADMIN', 'OPERATOR', 'VIEWER', 'APPROVER'])) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const download = downloadOriginal(id);
    return new NextResponse(new Uint8Array(download.content), {
      headers: {
        'Content-Type': download.contentType,
        'Content-Disposition': `inline; filename="${encodeURIComponent(download.filename)}"`
      }
    });
  } catch (error) {
    return errorResponse(error);
  }
}
