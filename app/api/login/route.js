import { readFresh, failures } from '../../../lib/store';
import { checkPinAsync } from '../../../lib/rules';
import { adminPasswordMatches, setSession } from '../../../lib/auth';
import { handle, json } from '../../../lib/http';

export const POST = handle(async (request) => {
  const { role, username = '', password = '' } = await request.json();
  const name = String(username).trim().toLowerCase().slice(0, 30);
  const key = `${role === 'admin' ? 'admin' : 'captain:' + name}:${request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'}`;
  if ((await failures(key)) >= 8) return json({ error: 'Too many wrong tries. Wait 10 minutes.' }, 429);
  let user = null;
  if (role === 'admin') {
    if (adminPasswordMatches(password)) user = { role: 'admin' };
  } else {
    const team = (await readFresh()).teams.find((t) => t.username === name);
    if (team && await checkPinAsync(team, String(password).slice(0, 40))) user = { role: 'captain', teamId: team.id, salt: team.salt };
  }
  if (!user) { await failures(key, true); return json({ error: 'Wrong username or password.' }, 401); }
  await setSession(user);
  return json({ ok: true });
});
