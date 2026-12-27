'use client';
import { useState } from 'react';
import useAuction from '../../components/useAuction';
import { Header, Stage, Teams } from '../../components/Auction';
import { MatchScheduleCard } from '../../components/MatchSchedule';

function PlayerPool({ title, players, query, emptyText, accent }) {
  const q = query.trim().toLowerCase();
  const shown = q
    ? players.filter((p) => p.name.toLowerCase().includes(q) || (p.role || '').toLowerCase().includes(q))
    : players;
  return (
    <section className={`panel pool${accent ? ' pool-unsold' : ''}`}>
      <div className="pool-head">
        <h2>{title} <span className="muted pool-count">({q ? `${shown.length} of ${players.length}` : players.length})</span></h2>
      </div>
      {shown.length === 0 ? (
        <p className="muted">{q ? 'No matching players.' : emptyText}</p>
      ) : (
        <ol className="player-grid">
          {shown.map((p, i) => (
            <li key={p.id} className="player-chip">
              <span className="player-num">{i + 1}</span>
              <span className="player-info">
                <span className="player-name">{p.name}</span>
                {p.role && <span className="muted player-role">{p.role}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function Live() {
  const { data, message } = useAuction();
  const [query, setQuery] = useState('');
  const liveId = data?.current?.playerId;
  const waiting = data ? data.players.filter((p) => p.status === 'waiting' && p.id !== liveId) : [];
  const unsold = data ? data.players.filter((p) => p.status === 'unsold' && p.id !== liveId) : [];
  const showSearch = waiting.length + unsold.length > 12;

  return (
    <>
      <Header />
      <main>
        {message && <p className="msg" role="alert">{message}</p>}
        {!data ? <p>Loading…</p> : (
          <>
            <MatchScheduleCard data={data} />
            <Stage data={data} />
            <Teams data={data} showPurse={false} />
            <div className="pool-section">
              {showSearch && (
                <div className="pool-search-wrap">
                  <input
                    type="search"
                    className="pool-search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search waiting or unsold players…"
                    aria-label="Search waiting or unsold players"
                  />
                </div>
              )}
              <PlayerPool title="Waiting" players={waiting} query={query} emptyText="No players waiting." />
              <PlayerPool title="Unsold" players={unsold} query={query} emptyText="No unsold players." accent />
            </div>
          </>
        )}
      </main>
    </>
  );
}
