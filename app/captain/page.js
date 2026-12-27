'use client';
import useAuction from '../../components/useAuction';
import { Header, Stage, Teams, Login, BidTimer, useCountdown, points } from '../../components/Auction';
import { MatchScheduleCard } from '../../components/MatchSchedule';

export default function Captain() {
  const { data, offset, message, act, run } = useAuction();
  const team = data?.me?.role === 'captain' && data.teams.find((t) => t.id === data.me.teamId);
  const c = data?.current;
  const leftMs = useCountdown(c?.endsAt, offset);
  const timeUp = !!c?.endsAt && leftMs !== null && leftMs <= 0;
  const auctionDone = Boolean(
    data && !c && data.players.length > 0 && !data.players.some((p) => p.status === 'waiting')
  );

  let why = '';
  if (team && c) {
    if (timeUp) why = 'Time is up for this player.';
    else if (c.teamId === team.id) why = 'You have the highest bid.';
    else if (team.full) why = 'Your team already has its full share of players.';
    else if (c.next > team.maxBid) why = 'This bid is more than you can spend.';
  }

  return (
    <>
      <Header />
      <main>
        {message && <p className="msg" role="alert">{message}</p>}
        {!data ? <p>Loading…</p> : !team ? <Login role="captain" run={run} /> : (
          <>
            <div className="row left" style={{ marginBottom: 16 }}>
              <h2 style={{ margin: 0, marginRight: 'auto' }}>{team.name}</h2>
              <span>{points(team.purse)} left. Highest you can bid: {points(Math.max(0, team.maxBid))}</span>
              <button className="btn small" onClick={() => run('/api/logout', {})}>Log out</button>
            </div>
            <MatchScheduleCard data={data} />
            <Stage data={data}>
              {c && (
                <>
                  <BidTimer endsAt={c.endsAt} totalSeconds={data.settings.bidSeconds} leftMs={leftMs} />
                  <p style={{ margin: '14px 0' }}>
                    <button className="btn main" disabled={!!why} onClick={() => act({ type: 'bid', playerId: c.playerId, amount: c.next })}>Bid {points(c.next)}</button>
                    {why && <span className="muted" style={{ display: 'block' }}>{why}</span>}
                  </p>
                </>
              )}
            </Stage>
            <Teams data={data} onlyTeamId={team.id} />
            {auctionDone && (
              <section className="panel" style={{ marginTop: 20 }}>
                <div className="row left">
                  <div style={{ marginRight: 'auto' }}>
                    <h3 style={{ marginBottom: 4 }}>Auction complete</h3>
                    <p className="muted">Download your final squad sheet as a PDF.</p>
                  </div>
                  <a className="btn main" href="/api/team-pdf">Download team PDF</a>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
