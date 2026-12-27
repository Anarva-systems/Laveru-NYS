import { useEffect, useState } from 'react';
import Link from 'next/link';

export function Header() {
  return (
    <header>
      <Link className="home" href="/"><img src="/logo.png" alt="" width="800" height="800" /> Laveru NYS</Link>
      <Link href="/live">Live</Link><Link href="/captain">Captain</Link><Link href="/admin">Admin</Link>
    </header>
  );
}

const points = (n) => `${n.toLocaleString('en-IN')} pts`;
export { points };

// Shared countdown hook synced to server time via offset (serverNow - Date.now()).
export function useCountdown(endsAt, offset = 0) {
  const calc = () => (endsAt ? Math.max(0, endsAt - (Date.now() + offset)) : null);
  const [leftMs, setLeftMs] = useState(calc);
  useEffect(() => {
    setLeftMs(calc());
    if (!endsAt) return;
    const id = setInterval(() => setLeftMs(calc()), 200);
    return () => clearInterval(id);
  }, [endsAt, offset]);
  return leftMs;
}

const formatSeconds = (secs) => {
  if (secs < 60) return `${secs}s`;
  const m = Math.floor(secs / 60), s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

export function BidTimer({ endsAt, totalSeconds, leftMs }) {
  if (!endsAt || leftMs === null) return null;
  const secs = Math.ceil(leftMs / 1000);
  const expired = leftMs <= 0;
  const urgent = expired || secs <= 5;
  const totalMs = Math.max(1000, (totalSeconds || 30) * 1000);
  const pct = Math.max(0, Math.min(100, (leftMs / totalMs) * 100));
  return (
    <div className={`timer${urgent ? ' urgent' : ''}`} role="timer" aria-live={urgent ? 'assertive' : 'off'}>
      <p className="timer-text">{expired ? 'Time is up' : `Time left: ${formatSeconds(secs)}`}</p>
      <div className="timer-track" aria-hidden="true">
        <div className="timer-bar" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Stage({ data, children }) {
  const { current, players, teams, lastSale } = data;
  const player = current && players.find((p) => p.id === current.playerId);
  const team = (id) => teams.find((t) => t.id === id)?.name;
  const sold = !current && players.find((p) => p.id === lastSale);
  return (
    <section className="panel stage" aria-live="polite">
      {player ? (
        <>
          <h1>{player.name}</h1>
          <p className="muted">{player.role || 'Player'}</p>
          <p className="price">{points(current.price)}</p>
          <p className="lead">{current.teamId ? `${team(current.teamId)} leads` : 'Base price. No bids yet.'}</p>
          {children}
          {current.history.length > 0 && (
            <p className="muted">Earlier: {current.history.slice(1, 6).map((h) => `${team(h.teamId)} ${points(h.amount)}`).join(', ') || 'this is the first bid'}</p>
          )}
        </>
      ) : sold ? (
        <><h1>Sold: {sold.name}</h1><p className="price">{points(sold.price)}</p><p className="lead">to {team(sold.teamId)}</p></>
      ) : (
        <><h2>Waiting for the next player</h2><p className="muted">This screen updates by itself.</p></>
      )}
    </section>
  );
}

const teamShareLabel = (div) => {
  if (!div || !div.teams || !div.total) return '';
  return div.min === div.max ? `of ${div.max}` : `(target ${div.min}–${div.max})`;
};

export function Teams({ data, onlyTeamId = null, showPurse = true }) {
  const list = onlyTeamId ? data.teams.filter((t) => t.id === onlyTeamId) : data.teams;
  const share = teamShareLabel(data.division);
  if (!list.length) return <p className="muted">No teams yet. The admin adds them first.</p>;
  return (
    <section>
      <h2>{onlyTeamId ? 'Your team' : 'Teams'}</h2>
      <div className="teams">
        {list.map((t) => {
          const canShowPurse = showPurse && typeof t.purse === 'number';
          return (
            <article className="team" key={t.id}>
              <h3>{t.name}</h3>
              <p className="muted">Captain: {t.captain}</p>
              <p>
                {canShowPurse ? `${points(t.purse)} left, ` : ''}
                {t.count}{share ? ` ${share}` : ''} players
              </p>
              <ul className="list">
                {data.players.filter((p) => p.teamId === t.id).map((p) => (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    {canShowPurse && <span>{points(p.price)}</span>}
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function Login({ role, run }) {
  const submit = (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run('/api/login', { role, username: f.get('username'), password: f.get('password') });
  };
  return (
    <form className="panel login" onSubmit={submit}>
      <h2>{role === 'admin' ? 'Admin login' : 'Captain login'}</h2>
      {role === 'captain' && <label>Username<input name="username" autoComplete="username" autoCapitalize="none" spellCheck="false" required /></label>}
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <button className="btn main">Log in</button>
    </form>
  );
}
