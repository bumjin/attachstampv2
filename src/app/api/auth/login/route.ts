import { NextRequest, NextResponse } from 'next/server';
import { login } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { username?: string; password?: string };
    if (!body.username || !body.password) {
      return NextResponse.json({ message: 'username and password are required' }, { status: 400 });
    }
    return NextResponse.json(await login(body.username, body.password));
  } catch (error) {
    return errorResponse(error);
  }
}
