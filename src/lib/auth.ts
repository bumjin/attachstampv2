import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { NextRequest } from 'next/server';
import { JWT_EXPIRATION_MINUTES, JWT_ISSUER, JWT_SECRET } from './config';
import { getDb } from './db';
import { AppError } from './errors';
import { AuthResponse, AuthUser, Role } from './types';

const secretKey = new TextEncoder().encode(JWT_SECRET);

interface JwtPayload {
  sub: string;
  username: string;
  roles: Role[];
}

export async function login(username: string, password: string): Promise<AuthResponse> {
  const db = getDb();
  const user = db
    .prepare('select id, username, password_hash, active from users where username = ?')
    .get(username) as { id: string; username: string; password_hash: string; active: number } | undefined;

  if (!user || !user.active) {
    throw new AppError('Invalid username or password', 401);
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw new AppError('Invalid username or password', 401);
  }

  const roles = db
    .prepare(
      `select r.name from roles r
       join user_roles ur on ur.role_id = r.id
       where ur.user_id = ?
       order by r.name`
    )
    .all(user.id) as Array<{ name: Role }>;

  const roleNames = roles.map((role) => role.name);
  const accessToken = await issueToken(user.id, user.username, roleNames);

  return {
    accessToken,
    tokenType: 'Bearer',
    username: user.username,
    roles: roleNames
  };
}

async function issueToken(userId: string, username: string, roles: Role[]) {
  return new SignJWT({ username, roles })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${JWT_EXPIRATION_MINUTES}m`)
    .sign(secretKey);
}

export async function verifyToken(token: string): Promise<AuthUser> {
  const { payload } = await jwtVerify(token, secretKey, { issuer: JWT_ISSUER });
  const jwtPayload = payload as unknown as JwtPayload;

  if (!payload.sub || !jwtPayload.username || !Array.isArray(jwtPayload.roles)) {
    throw new AppError('Unauthorized', 401);
  }

  return {
    id: payload.sub,
    username: jwtPayload.username,
    roles: jwtPayload.roles
  };
}

function extractBearerToken(request: NextRequest) {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim();
}

export async function getAuthUser(request: NextRequest): Promise<AuthUser | null> {
  const token = extractBearerToken(request);
  if (!token) return null;
  try {
    return await verifyToken(token);
  } catch {
    return null;
  }
}

export async function requireAuth(request: NextRequest, allowedRoles?: Role[]): Promise<AuthUser> {
  const token = extractBearerToken(request);
  if (!token) {
    throw new AppError('Unauthorized', 401);
  }

  const user = await verifyToken(token);
  if (allowedRoles && !allowedRoles.some((role) => user.roles.includes(role))) {
    throw new AppError('Forbidden', 403);
  }

  return user;
}

export function hasAnyRole(user: AuthUser, roles: Role[]) {
  return roles.some((role) => user.roles.includes(role));
}
