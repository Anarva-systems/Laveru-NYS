// Signed, HTTP-only login cookie. Nothing secret is stored in the browser.
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

const NAME = 'nys_session';
function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error('Set SESSION_SECRET (16+ characters). See README.');
  return s;
}
const sign = (body) => createHmac('sha256', secret()).update(body).digest('base64url');
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export function adminPasswordMatches(given) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real || real.length < 8) throw new Error('Set ADMIN_PASSWORD (8+ characters). See README.');
  return same(String(given), real);
}
export async function setSession(user) {
  const body = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + 12 * 3600e3 })).toString('base64url');
  (await cookies()).set(NAME, `${body}.${sign(body)}`, { httpOnly: true, sameSite: 'lax', secure: process.env.VERCEL === '1', path: '/', maxAge: 12 * 3600 });
}
export const clearSession = async () => (await cookies()).delete(NAME);

export async function getUser(state) {
  const raw = (await cookies()).get(NAME)?.value;
  if (!raw) return null;
  const [body, mac] = raw.split('.');
  if (!mac || !same(mac, sign(body))) return null;
  const user = JSON.parse(Buffer.from(body, 'base64url'));
  if (user.exp < Date.now()) return null;
  if (user.role === 'captain') {
    const team = state.teams.find((t) => t.id === user.teamId);
    if (!team || team.salt !== user.salt) return null;   // removed team or changed password logs the captain out
  }
  return user;
}
