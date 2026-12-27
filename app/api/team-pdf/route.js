import { readFresh } from '../../../lib/store';
import { getUser } from '../../../lib/auth';
import { purse, squad } from '../../../lib/rules';
import { buildTeamPdf, isAuctionDone, safeFilename } from '../../../lib/teamPdf';
import { handle, json } from '../../../lib/http';

export const dynamic = 'force-dynamic';

// Captain-only download of their own final squad PDF once the auction is finished.
export const GET = handle(async () => {
  const state = await readFresh();
  const user = await getUser(state).catch(() => null);
  if (!user) return json({ error: 'Please log in again.' }, 401);
  if (user.role !== 'captain') return json({ error: 'Only a captain can download their team PDF.' }, 403);
  if (!isAuctionDone(state)) return json({ error: 'The team PDF is available after the auction is finished.' }, 409);

  const team = state.teams.find((t) => t.id === user.teamId);
  if (!team) return json({ error: 'Team not found.' }, 404);

  const players = squad(state, team.id);
  const totalSpent = players.reduce((n, p) => n + p.price, 0);
  const purseLeft = purse(state, team.id);
  const pdf = buildTeamPdf({
    team,
    players,
    purseLeft,
    totalSpent,
    bonus: team.bonus || 0,
  });

  return new Response(pdf, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safeFilename(team.name)}"`,
      'Cache-Control': 'no-store',
    },
  });
});
