import { read } from '../../../lib/store';
import { view } from '../../../lib/rules';
import { getUser } from '../../../lib/auth';
import { handle, json } from '../../../lib/http';

export const dynamic = 'force-dynamic';
const meKeyOf = (user) => (!user ? 'g' : user.role === 'captain' ? `c:${user.teamId}` : 'a');

export const GET = handle(async (request) => {
  const state = await read();
  const user = await getUser(state).catch(() => null);
  const me = user && { role: user.role, teamId: user.teamId };
  const params = new URL(request.url).searchParams;
  const reqV = params.get('v');
  const reqM = params.get('m');
  if (reqV !== null && Number(reqV) === state.version && reqM === meKeyOf(user)) {
    return json({ unchanged: true, version: state.version, serverNow: Date.now(), me });
  }
  return json({ ...view(state, user), me });
});
