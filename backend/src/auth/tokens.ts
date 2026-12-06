import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const OPTIONS = { issuer: 'pluggus-api', audience: 'pluggus-staff', algorithm: 'HS256' } as const;
export const SESSION_HOURS = 8;
export const REMEMBER_DAYS = 7;

export interface TokenClaims {
  /** Staff user id. */
  sub: string;
  /** Must equal the user's tokenVersion; bumping it signs out every session. */
  ver: number;
}

/** A signed login token, valid for 8 hours, or 7 days with "remember me". */
export function signToken(claims: TokenClaims, remember: boolean, now = Date.now()) {
  const seconds = remember ? REMEMBER_DAYS * 86_400 : SESSION_HOURS * 3_600;
  const token = jwt.sign({ ver: claims.ver }, env.JWT_SECRET, {
    ...OPTIONS,
    subject: claims.sub,
    expiresIn: seconds,
  });
  return { token, expiresAt: new Date(now + seconds * 1000).toISOString() };
}

/** The claims of a valid token, or null for a missing, forged, expired or malformed one. */
export function readToken(token: string): TokenClaims | null {
  try {
    const p = jwt.verify(token, env.JWT_SECRET, {
      issuer: OPTIONS.issuer,
      audience: OPTIONS.audience,
      algorithms: [OPTIONS.algorithm],
    });
    if (typeof p !== 'object' || typeof p.sub !== 'string' || typeof p.ver !== 'number')
      return null;
    return { sub: p.sub, ver: p.ver };
  } catch {
    return null;
  }
}
