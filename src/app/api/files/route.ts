import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRole, requireAuth } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { listFiles, uploadFile } from '@/lib/services/file-service';

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    if (!hasAnyRole(user, ['ADMIN', 'OPERATOR', 'VIEWER', 'APPROVER'])) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.json(listFiles());
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    if (!hasAnyRole(user, ['ADMIN', 'OPERATOR'])) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ message: 'file is required' }, { status: 400 });
    }

    return NextResponse.json(await uploadFile(file));
  } catch (error) {
    return errorResponse(error);
  }
}
