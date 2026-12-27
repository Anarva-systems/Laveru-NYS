'use client';
import { useState } from 'react';

function formatMatchDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y.slice(-2)}`;
}

// Strictly renders nothing on public/captain pages until the auction ends (and hides while a match is live).
export function MatchScheduleCard({ data }) {
  const fixtures = data?.fixtures || [];
  if (!data?.auctionDone || fixtures.length === 0 || data.liveMatch?.status === 'live') return null;
  const teamName = (id) => data.teams.find((t) => t.id === id)?.name || 'Team';
  return (
    <section className="panel first-match-card" aria-label="Match schedule">
      <p className="fm-eyebrow">{fixtures.length === 1 ? 'First match' : 'Match schedule'}</p>
      <ol className="fm-list">
        {fixtures.map((f, i) => {
          const dateLabel = formatMatchDate(f.date);
          return (
            <li key={f.id} className="fm-row">
              {fixtures.length > 1 && <span className="fm-num">Match {i + 1}</span>}
              <span className="fm-teams">
                <strong>{teamName(f.teamAId)}</strong>
                <span className="fm-vs">vs</span>
                <strong>{teamName(f.teamBId)}</strong>
              </span>
              {dateLabel && <span className="fm-date">{dateLabel}</span>}
            </li>
          );
        })}
      </ol>
      <p className="muted fm-auto-note">This schedule was generated automatically.</p>
    </section>
  );
}

export function MatchScheduleSetup({ data, act }) {
  const { teams, auctionDone } = data;
  const fixtures = data.fixtures || [];
  const [teamAId, setTeamAId] = useState('');
  const [teamBId, setTeamBId] = useState('');
  const [date, setDate] = useState(() => fixtures[fixtures.length - 1]?.date || '');
  const validA = teams.some((t) => t.id === teamAId) ? teamAId : '';
  const validB = teams.some((t) => t.id === teamBId) ? teamBId : '';
  const teamName = (id) => teams.find((t) => t.id === id)?.name || 'Team';

  const add = async (e) => {
    e.preventDefault();
    if (!validA || !validB || validA === validB) return;
    if (await act({ type: 'addFixture', teamAId: validA, teamBId: validB, date })) {
      setTeamAId('');
      setTeamBId('');
    }
  };

  return (
    <section className="panel" aria-label="Match schedule setup">
      <div className="row left" style={{ marginBottom: 6 }}>
        <h2 style={{ margin: 0, marginRight: 'auto' }}>Match schedule</h2>
        {fixtures.length > 0 && (
          <button
            type="button"
            className="btn small"
            onClick={() => window.confirm('Clear all scheduled matches?') && act({ type: 'clearFixtures' })}
          >
            Clear all
          </button>
        )}
      </div>
      <p className="muted" style={{ marginBottom: 12 }}>
        Add each match with two teams and an optional date. Multiple matches can share the same date. Shown on Live and Captain only after the auction ends.
      </p>
      {fixtures.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <ol className="fm-admin-list">
            {fixtures.map((f, i) => {
              const dateLabel = formatMatchDate(f.date);
              return (
                <li key={f.id} className="fm-saved">
                  <span>
                    <span className="fm-num">Match {i + 1}</span>{' '}
                    <strong>{teamName(f.teamAId)}</strong> vs <strong>{teamName(f.teamBId)}</strong>
                    {dateLabel && <> · <strong>{dateLabel}</strong></>}
                  </span>
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => act({ type: 'removeFixture', fixtureId: f.id })}
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="muted" style={{ marginTop: 6 }}>
            {auctionDone ? 'Visible on Live & Captain.' : 'Hidden on Live & Captain until the auction ends.'}
          </p>
        </div>
      )}
      {teams.length < 2 ? (
        <p className="muted">Add at least two teams to add matches.</p>
      ) : (
        <form className="form" onSubmit={add}>
          <label>Team A
            <select value={validA} onChange={(e) => setTeamAId(e.target.value)} required>
              <option value="" disabled>Select Team A…</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === validB}>{t.name}</option>
              ))}
            </select>
          </label>
          <label>Team B
            <select value={validB} onChange={(e) => setTeamBId(e.target.value)} required>
              <option value="" disabled>Select Team B…</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === validA}>{t.name}</option>
              ))}
            </select>
          </label>
          <label>Match date (optional)
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <button type="submit" className="btn main" disabled={!validA || !validB || validA === validB}>
            Add match
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const total = (teams.length * (teams.length - 1)) / 2;
              if (total > 50) return window.alert('Too many teams for automatic schedule (max 50 matches).');
              if (fixtures.length > 0 && !window.confirm(`Replace the current ${fixtures.length} match(es) with ${total} auto-generated matches?`)) return;
              act({ type: 'generateFixtures', date, shuffle: true });
            }}
          >
            Auto-generate ({(teams.length * (teams.length - 1)) / 2} matches)
          </button>
        </form>
      )}
    </section>
  );
}
