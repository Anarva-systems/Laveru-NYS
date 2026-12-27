'use client';
import { useState } from 'react';
import useAuction from '../../components/useAuction';
import { Header, Stage, Teams, Login, BidTimer, useCountdown, points } from '../../components/Auction';
import { MatchScheduleSetup } from '../../components/MatchSchedule';

export default function Admin() {
  const { data, offset, message, act, run } = useAuction();

  // send a form's fields as one action, and clear it if the server accepts
  const submit = (type) => async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (await act({ type, ...Object.fromEntries(new FormData(form)) })) form.reset();
  };

  return (
    <>
      <Header />
      <main>
        {message && <p className="msg" role="alert">{message}</p>}
        {!data ? <p>Loading…</p> : data.me?.role !== 'admin' ? <Login role="admin" run={run} /> : <Desk data={data} offset={offset} act={act} run={run} submit={submit} />}
      </main>
    </>
  );
}

function Desk({ data, offset, act, run, submit }) {
  const { current: c, players, teams, settings } = data;
  const locked = !!c || players.some((p) => p.teamId);
  const pool = players.filter((p) => p.status !== 'sold' && p.id !== c?.playerId);
  const waitingCount = pool.filter((p) => p.status === 'waiting').length;
  const unsoldCount = pool.filter((p) => p.status === 'unsold').length;
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const visible = pool.filter((p) => {
    if (filter !== 'all' && p.status !== filter) return false;
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || (p.role || '').toLowerCase().includes(q);
  });
  const leftMs = useCountdown(c?.endsAt, offset);
  return (
    <>
      <div className="row left" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0, marginRight: 'auto' }}>Auction desk</h2>
        <button className="btn small" onClick={() => run('/api/logout', {})}>Log out</button>
      </div>

      <MatchScheduleSetup data={data} act={act} />

      <Stage data={data}>
        {c && (
          <>
            <BidTimer endsAt={c.endsAt} totalSeconds={settings.bidSeconds} leftMs={leftMs} />
            <div className="row" style={{ margin: '16px 0' }}>
              <button className="btn main" disabled={!c.teamId} onClick={() => act({ type: 'sell', teamId: c.teamId, price: c.price })}>Sold</button>
              <button className="btn" disabled={!!c.teamId} onClick={() => act({ type: 'unsold' })}>Unsold</button>
              {settings.bidSeconds > 0 && <button className="btn" onClick={() => act({ type: 'resetTimer' })}>Reset timer</button>}
              <button className="btn" onClick={() => window.confirm('Cancel this round and drop its bids?') && act({ type: 'cancel' })}>Cancel round</button>
            </div>
          </>
        )}
      </Stage>
      {!c && (
        <div className="row" style={{ marginBottom: 24 }}>
          <button className="btn main" onClick={() => act({ type: 'start' })}>Bring a random player</button>
          {data.lastSale && <button className="btn" onClick={() => act({ type: 'undoSale' })}>Undo last sale</button>}
        </div>
      )}

      <section className="panel">
        <h2>Players ({players.length})</h2>
        <form onSubmit={submit('addPlayers')}>
          <label>One player per line, as Name, role
            <textarea name="list" rows="4" required placeholder={'Ravi, batter\nSuresh, bowler'} />
          </label>
          <button className="btn" style={{ marginTop: 10 }}>Add players</button>
        </form>
        {pool.length > 0 && (
          <div className="admin-pool">
            <div className="pool-toolbar">
              <div className="pool-tabs" role="group" aria-label="Filter players">
                {[['all', `All (${pool.length})`], ['waiting', `Waiting (${waitingCount})`], ['unsold', `Unsold (${unsoldCount})`]].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`tab${filter === key ? ' active' : ''}`}
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                className="pool-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or role…"
                aria-label="Search players"
              />
            </div>
            {visible.length === 0 ? (
              <p className="muted" style={{ padding: '14px 4px' }}>No matching players.</p>
            ) : (
              <div className="player-scroll">
                <ol className="admin-list">
                  {visible.map((p, i) => (
                    <li key={p.id}>
                      <span className="admin-player">
                        <span className="player-num">{i + 1}</span>
                        <span className="player-info">
                          <span className="player-name">{p.name}</span>
                          <span className="muted player-role">
                            {p.role || 'Player'}
                            {p.status === 'unsold' && <span className="status-tag">Unsold</span>}
                          </span>
                        </span>
                      </span>
                      <span className="row admin-actions">
                        <button className="btn small" disabled={!!c} onClick={() => act({ type: 'start', playerId: p.id })}>Start bidding</button>
                        <button className="btn small" onClick={() => window.confirm(`Remove ${p.name}?`) && act({ type: 'removePlayer', playerId: p.id })}>Remove</button>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Teams and captains</h2>
        <form className="form" onSubmit={submit('addTeam')}>
          <label>Team name<input name="name" required autoComplete="off" /></label>
          <label>Captain name<input name="captain" required autoComplete="off" /></label>
          <label>Captain username<input name="username" required autoComplete="off" autoCapitalize="none" /></label>
          <label>Captain password (6+)<input name="pin" required minLength="6" autoComplete="off" /></label>
          <button className="btn">Add team</button>
        </form>
        <ul className="list" style={{ marginTop: 14 }}>
          {teams.map((t) => (
            <li key={t.id}>
              <span>
                {t.name}{' '}
                <span className="muted">
                  {t.captain}, username {t.username} · {points(t.purse)} left
                  {t.bonus > 0 ? ` (+${points(t.bonus)} added)` : ''}
                </span>
              </span>
              <span className="row">
                <button className="btn small" onClick={() => { const pin = window.prompt(`New password for ${t.captain}`); if (pin) act({ type: 'setPin', teamId: t.id, pin }); }}>Change password</button>
                <button className="btn small" onClick={() => window.confirm(`Remove ${t.name}?`) && act({ type: 'removeTeam', teamId: t.id })}>Remove</button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {teams.length > 0 && (
        <section className="panel">
          <h2>Add coins to a captain</h2>
          <form className="form" onSubmit={submit('addCoins')}>
            <label>Team / captain
              <select name="teamId" required defaultValue="">
                <option value="" disabled>Select a team…</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} — {t.captain} ({points(t.purse)} left)</option>
                ))}
              </select>
            </label>
            <label>Coins to add
              <input name="amount" type="number" inputMode="numeric" min="1" required placeholder="e.g. 500" />
            </label>
            <button className="btn">Add coins</button>
          </form>
          <p className="muted" style={{ marginTop: 8 }}>Adds extra points only to the selected captain&apos;s team balance immediately.</p>
        </section>
      )}

      <section className="panel">
        <h2>Bidding timer</h2>
        <form className="form" key={settings.bidSeconds} onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); act({ type: 'setTimer', bidSeconds: f.bidSeconds }); }}>
          <label>Time limit per bid (seconds, 0 for no limit)
            <input name="bidSeconds" type="number" inputMode="numeric" min="0" max="600" defaultValue={settings.bidSeconds} required />
          </label>
          <button className="btn">Save timer</button>
        </form>
        <p className="muted" style={{ marginTop: 8 }}>The clock restarts on every new bid. Captains cannot bid once time runs out unless you reset the timer.</p>
      </section>

      <section className="panel">
        <h2>Rules</h2>
        <form className="form" key={JSON.stringify(settings)} onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); act({ type: 'settings', ...f }); }}>
          {[['budget', 'Points per team'], ['basePrice', 'Base price'], ['increment', 'Bid step']].map(([name, label]) => (
            <label key={name}>{label}<input name={name} type="number" inputMode="numeric" min="1" defaultValue={settings[name]} disabled={locked} required /></label>
          ))}
          <button className="btn" disabled={locked}>Save rules</button>
        </form>
        <p className="muted" style={{ marginTop: 8 }}>
          {data.division?.teams > 0 && data.division?.total > 0
            ? `No fixed team limit: ${data.division.total} players ÷ ${data.division.teams} teams = ${data.division.min === data.division.max ? data.division.max : `${data.division.min}–${data.division.max}`} players per team.`
            : 'No fixed team limit: total players are divided evenly across all teams automatically.'}{' '}
          Each team keeps {points(settings.basePrice)} for every remaining base slot. Rules lock after the first sale.
        </p>
      </section>

      <Teams data={data} />

      <form className="panel" style={{ marginTop: 24 }} onSubmit={submit('reset')}>
        <h2>Reset the auction</h2>
        <label>This removes every sale and keeps teams and players. Type RESET to confirm.<input name="confirm" autoComplete="off" required /></label>
        <button className="btn" style={{ marginTop: 10 }}>Reset sales</button>
      </form>
    </>
  );
}
