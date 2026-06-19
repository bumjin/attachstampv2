import { NextRequest, NextResponse } from 'next/server';
import { hasAnyRole, requireAuth } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { createSeal, listSeals } from '@/lib/services/seal-service';

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    if (!hasAnyRole(user, ['ADMIN', 'OPERATOR', 'VIEWER', 'APPROVER'])) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.json(listSeals());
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
    const name = String(formData.get('name') ?? '').trim();
    const image = formData.get('image');
    if (!name || !(image instanceof File)) {
      return NextResponse.json({ message: 'name and image are required' }, { status: 400 });
    }

    return NextResponse.json(await createSeal(name, image));
  } catch (error) {
    return errorResponse(error);
  }
}
