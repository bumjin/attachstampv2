import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRole, requireAuth } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { loadSealImage } from '@/lib/services/seal-service';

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
    const image = loadSealImage(id);
    return new NextResponse(new Uint8Array(image.content), {
      headers: {
        'Content-Type': image.contentType
      }
    });
  } catch (error) {
    return errorResponse(error);
  }
}
