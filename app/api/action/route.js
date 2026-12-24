import { read, update } from '../../../lib/store';
import { apply, view } from '../../../lib/rules';
import { getUser } from '../../../lib/auth';
import { handle, json } from '../../../lib/http';

export const POST = handle(async (request) => {
  const action = await request.json();
  const user = await getUser(await read());
  if (!user) return json({ error: 'Please log in again.' }, 401);
  const state = await update((s) => apply(s, action, user));
  return json({ ...view(state, user), me: { role: user.role, teamId: user.teamId } });
});
