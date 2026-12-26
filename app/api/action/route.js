import { readFresh, update } from '../../../lib/store';
import { apply, isValidSession, view } from '../../../lib/rules';
import { getUser } from '../../../lib/auth';
import { handle, json } from '../../../lib/http';

class AuthError extends Error {}

export const POST = handle(async (request) => {
  const action = await request.json();
  const user = await getUser(await readFresh());
  if (!user) return json({ error: 'Please log in again.' }, 401);
  try {
    const state = await update((s) => {
      if (!isValidSession(s, user)) throw new AuthError('Please log in again.');
      apply(s, action, user);
    });
    return json({ ...view(state, user), me: { role: user.role, teamId: user.teamId } });
  } catch (e) {
    if (e instanceof AuthError) return json({ error: e.message }, 401);
    throw e;
  }
});
