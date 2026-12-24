import { read } from '../../../lib/store';
import { view } from '../../../lib/rules';
import { getUser } from '../../../lib/auth';
import { handle, json } from '../../../lib/http';

export const dynamic = 'force-dynamic';
export const GET = handle(async () => {
  const state = await read();
  const user = await getUser(state).catch(() => null);
  return json({ ...view(state, user), me: user && { role: user.role, teamId: user.teamId } });
});
