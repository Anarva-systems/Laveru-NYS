// All auction rules live here, with no web or database code, so they are easy to read and change.
import { randomUUID, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { isAuctionDone } from './teamPdf.js';

const scryptAsync = promisify(scrypt);

export const DEFAULT_BID_SECONDS = 30;
export const emptyState = () => ({
  version: 0,
  settings: { budget: 10000, basePrice: 100, increment: 100, bidSeconds: DEFAULT_BID_SECONDS },
  teams: [], players: [], current: null, lastSale: null, fixtures: [],
});

function getFixtures(s) {
  if (Array.isArray(s.fixtures)) return s.fixtures;
  if (s.firstMatch) {
    return [{
      id: s.firstMatch.id || 'legacy-first',
      teamAId: s.firstMatch.teamAId,
      teamBId: s.firstMatch.teamBId,
      date: s.firstMatch.date || null,
    }];
  }
  return [];
}

function parseFixtureDate(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  must(/^\d{4}-\d{2}-\d{2}$/.test(s), 'Enter a valid match date.');
  const d = new Date(`${s}T00:00:00Z`);
  must(!Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s, 'Enter a valid match date.');
  return s;
}

// Circle-method round-robin: every pair plays once, evenly spread across rounds.
export function buildRoundRobin(teamIds, { shuffle = false } = {}) {
  const ids = [...teamIds];
  if (ids.length < 2) return [];
  if (shuffle) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  if (ids.length % 2 === 1) ids.push(null);
  const n = ids.length;
  const rounds = n - 1;
  const pairs = [];
  const rotating = ids.slice(1);
  for (let r = 0; r < rounds; r++) {
    const row = [ids[0], ...rotating];
    for (let i = 0; i < n / 2; i++) {
      const a = row[i];
      const b = row[n - 1 - i];
      if (a && b) pairs.push([a, b]);
    }
    rotating.unshift(rotating.pop());
  }
  return pairs;
}

const timerSeconds = (s) => (s.settings.bidSeconds === undefined ? DEFAULT_BID_SECONDS : s.settings.bidSeconds);
const timerEnd = (s) => { const secs = timerSeconds(s); return secs > 0 ? Date.now() + secs * 1000 : null; };

export class RuleError extends Error {}
const must = (ok, message) => { if (!ok) throw new RuleError(message); };
const text = (v, label, max = 60) => { const s = String(v ?? '').trim(); must(s && s.length <= max, `Enter ${label}.`); return s; };
const whole = (v, label, min = 1, max = 10_000_000) => { const n = Number(v); must(Number.isInteger(n) && n >= min && n <= max, `${label} must be a whole number from ${min} to ${max}.`); return n; };

const hash = (pin, salt) => scryptSync(pin, salt, 32).toString('hex');
export const checkPin = (team, pin) => timingSafeEqual(Buffer.from(hash(String(pin), team.salt), 'hex'), Buffer.from(team.pinHash, 'hex'));
export async function checkPinAsync(team, pin) {
  const derived = await scryptAsync(String(pin), team.salt, 32);
  return timingSafeEqual(derived, Buffer.from(team.pinHash, 'hex'));
}

export function isValidSession(s, user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'captain') return false;
  const team = s.teams.find((t) => t.id === user.teamId);
  return Boolean(team && team.salt === user.salt);
}

// Evenly divide all players across all teams (no manual squad-size cap).
export function division(s) {
  const total = s.players.length;
  const teams = s.teams.length;
  if (!total || !teams) return { total, teams, min: 0, max: 0, extra: 0 };
  const min = Math.floor(total / teams);
  const extra = total % teams;
  return { total, teams, min, max: extra > 0 ? min + 1 : min, extra };
}

const teamBudget = (s, t) => s.settings.budget + (t.bonus || 0);
export const squad = (s, teamId) => s.players.filter((p) => p.teamId === teamId);
export function purse(s, teamId) {
  const t = s.teams.find((x) => x.id === teamId);
  return t ? teamBudget(s, t) - squad(s, teamId).reduce((n, p) => n + p.price, 0) : 0;
}
export const nextBid = (s) => (s.current.teamId ? s.current.price + s.settings.increment : s.current.price);

function isTeamFull(div, count, teamsAtMax) {
  if (!div.teams || !div.total) return false;
  if (count < div.min) return false;
  if (count >= div.max) return true;
  // count === div.min while div.max === div.min + 1: only allow if an extra slot remains
  return teamsAtMax >= div.extra;
}

// Reserve base price for remaining guaranteed slots (up to div.min).
function calcMaxBid(purseLeft, basePrice, div, count, full) {
  if (full) return 0;
  const reserveSlots = Math.max(0, div.min - count - 1);
  return purseLeft - reserveSlots * basePrice;
}

export function maxBid(s, teamId) {
  const div = division(s);
  const counts = new Map();
  for (const p of s.players) if (p.teamId) counts.set(p.teamId, (counts.get(p.teamId) || 0) + 1);
  let teamsAtMax = 0;
  for (const t of s.teams) if (div.max > 0 && (counts.get(t.id) || 0) >= div.max) teamsAtMax++;
  const count = counts.get(teamId) || 0;
  const full = isTeamFull(div, count, teamsAtMax);
  return calcMaxBid(purse(s, teamId), s.settings.basePrice, div, count, full);
}

const findTeam = (s, id) => { const t = s.teams.find((x) => x.id === id); must(t, 'Team not found.'); return t; };
const findPlayer = (s, id) => { const p = s.players.find((x) => x.id === id); must(p, 'Player not found.'); return p; };

const admin = {
  settings(s, a) {
    must(!s.current, 'Finish the current player first.');
    must(!s.players.some((p) => p.teamId), 'Settings are locked once a player is sold. Reset the auction to change them.');
    s.settings = {
      budget: whole(a.budget, 'Team budget'),
      basePrice: whole(a.basePrice, 'Base price'),
      increment: whole(a.increment, 'Bid step'),
      bidSeconds: a.bidSeconds !== undefined && a.bidSeconds !== '' ? whole(a.bidSeconds, 'Bidding time limit', 0, 600) : timerSeconds(s),
    };
    must(s.settings.budget >= s.settings.basePrice, 'The budget must be at least the base price.');
  },
  setTimer(s, a) {
    const secs = whole(a.bidSeconds, 'Bidding time limit', 0, 600);
    s.settings.bidSeconds = secs;
    if (s.current) s.current.endsAt = secs > 0 ? Date.now() + secs * 1000 : null;
  },
  resetTimer(s) {
    must(s.current, 'No player is live.');
    must(timerSeconds(s) > 0, 'Bidding timer is turned off. Set a time limit first.');
    s.current.endsAt = timerEnd(s);
  },
  addTeam(s, a) {
    const name = text(a.name, 'a team name'), captain = text(a.captain, "the captain's name");
    const username = text(a.username, 'a username', 30).toLowerCase(), pin = String(a.pin ?? '');
    must(pin.length >= 6 && pin.length <= 40, 'The captain password needs at least 6 characters.');
    must(!s.teams.some((t) => t.username === username), 'That username is already used.');
    must(!s.teams.some((t) => t.name.toLowerCase() === name.toLowerCase()), 'That team name is already used.');
    const salt = randomBytes(16).toString('hex');
    s.teams.push({ id: randomUUID(), name, captain, username, salt, pinHash: hash(pin, salt) });
  },
  setPin(s, a) {
    const t = findTeam(s, a.teamId), pin = String(a.pin ?? '');
    must(pin.length >= 6 && pin.length <= 40, 'The captain password needs at least 6 characters.');
    t.salt = randomBytes(16).toString('hex'); t.pinHash = hash(pin, t.salt);
  },
  addCoins(s, a) {
    const t = findTeam(s, a.teamId);
    const amount = whole(a.amount, 'Coins to add', 1, 10_000_000);
    t.bonus = (t.bonus || 0) + amount;
    must(t.bonus <= 100_000_000, 'Total added coins is too large.');
  },
  removeTeam(s, a) {
    findTeam(s, a.teamId);
    must(!s.current, 'Finish the current player first.');
    must(!squad(s, a.teamId).length, 'This team has bought players. Reset the auction before removing it.');
    s.teams = s.teams.filter((t) => t.id !== a.teamId);
    const list = getFixtures(s);
    const filtered = list.filter((f) => f.teamAId !== a.teamId && f.teamBId !== a.teamId);
    if (filtered.length !== list.length || !Array.isArray(s.fixtures)) {
      s.fixtures = filtered;
      delete s.firstMatch;
    }
  },
  addPlayers(s, a) {           // one per line:  Name, role
    const lines = String(a.list ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
    must(lines.length && lines.length <= 200, 'Enter between 1 and 200 players, one per line.');
    for (const line of lines) {
      const [name, ...role] = line.split(',');
      s.players.push({ id: randomUUID(), name: text(name, 'a player name'), role: role.join(',').trim().slice(0, 30), status: 'waiting', teamId: null, price: 0 });
    }
    must(s.players.length <= 500, 'That is too many players.');
  },
  removePlayer(s, a) {
    const p = findPlayer(s, a.playerId);
    must(p.status !== 'sold' && s.current?.playerId !== p.id, 'A sold or live player cannot be removed.');
    s.players = s.players.filter((x) => x !== p);
  },
  start(s, a) {
    must(!s.current, 'A player is already live.');
    must(s.teams.length >= 2, 'Add at least two teams first.');
    let p;
    if (a.playerId) p = findPlayer(s, a.playerId);
    else { const pool = s.players.filter((x) => x.status === 'waiting'); must(pool.length, 'No players are waiting.'); p = pool[Math.floor(Math.random() * pool.length)]; }
    must(p.status !== 'sold', 'That player is already sold.');
    s.current = { playerId: p.id, price: s.settings.basePrice, teamId: null, history: [], endsAt: timerEnd(s) };
    s.lastSale = null;
  },
  sell(s, a) {
    const c = s.current; must(c?.teamId, 'There is no bid yet.');
    must(a.price === c.price && a.teamId === c.teamId, 'A new bid just came in. Check it, then press Sold again.');
    Object.assign(findPlayer(s, c.playerId), { status: 'sold', teamId: c.teamId, price: c.price });
    s.lastSale = c.playerId; s.current = null;
  },
  unsold(s) {
    must(s.current && !s.current.teamId, 'This player has a bid. Sell the player, or cancel the round.');
    findPlayer(s, s.current.playerId).status = 'unsold'; s.current = null;
  },
  cancel(s) { must(s.current, 'No player is live.'); s.current = null; },
  undoSale(s) {
    must(s.lastSale && !s.current, 'Nothing to undo.');
    Object.assign(findPlayer(s, s.lastSale), { status: 'waiting', teamId: null, price: 0 }); s.lastSale = null;
  },
  addFixture(s, a) {
    const teamA = findTeam(s, a.teamAId);
    const teamB = findTeam(s, a.teamBId);
    must(teamA.id !== teamB.id, 'Choose two different teams.');
    const date = parseFixtureDate(a.date);
    const list = [...getFixtures(s)];
    must(list.length < 50, 'Maximum 50 scheduled matches reached.');
    list.push({ id: randomUUID(), teamAId: teamA.id, teamBId: teamB.id, date });
    s.fixtures = list;
    delete s.firstMatch;
  },
  generateFixtures(s, a) {
    must(s.teams.length >= 2, 'Add at least two teams first.');
    const date = parseFixtureDate(a.date);
    const pairs = buildRoundRobin(s.teams.map((t) => t.id), { shuffle: Boolean(a.shuffle) });
    must(pairs.length <= 50, 'Too many teams for automatic schedule (max 50 matches).');
    s.fixtures = pairs.map(([teamAId, teamBId]) => ({ id: randomUUID(), teamAId, teamBId, date }));
    delete s.firstMatch;
  },
  removeFixture(s, a) {
    const list = getFixtures(s);
    const next = list.filter((f) => f.id !== a.fixtureId);
    must(next.length !== list.length, 'Match not found.');
    s.fixtures = next;
    delete s.firstMatch;
  },
  clearFixtures(s) {
    s.fixtures = [];
    delete s.firstMatch;
  },
  reset(s, a) {
    must(a.confirm === 'RESET', 'Type RESET to confirm.');
    s.current = null; s.lastSale = null;
    for (const p of s.players) Object.assign(p, { status: 'waiting', teamId: null, price: 0 });
  },
};

function bid(s, a, teamId) {
  const team = findTeam(s, teamId), c = s.current;
  must(c, 'No player is live right now.');
  must(!c.endsAt || Date.now() <= c.endsAt, 'Time is up for this player.');
  must(a.playerId === c.playerId && a.amount === nextBid(s), 'The price has changed. Check the new amount and bid again.');
  must(c.teamId !== teamId, 'Your team already has the highest bid.');
  const div = division(s);
  const stats = teamStats(s);
  const count = stats.get(teamId)?.count || 0;
  let teamsAtMax = 0;
  for (const t of s.teams) if (div.max > 0 && (stats.get(t.id)?.count || 0) >= div.max) teamsAtMax++;
  const full = isTeamFull(div, count, teamsAtMax);
  must(!full, 'Your team already has its full share of players.');
  const purseLeft = teamBudget(s, team) - (stats.get(teamId)?.spent || 0);
  must(a.amount <= calcMaxBid(purseLeft, s.settings.basePrice, div, count, full), 'Not enough points to bid this and still fill your team.');
  c.price = a.amount; c.teamId = team.id; c.endsAt = timerEnd(s);
  c.history.unshift({ teamId, amount: a.amount });
  c.history.length = Math.min(c.history.length, 30);
}

export function apply(state, action, user) {
  if (action?.type === 'bid') { must(user?.role === 'captain', 'Only a captain can bid.'); return bid(state, action, user.teamId); }
  must(user?.role === 'admin', 'Only the admin can do that.');
  must(Object.hasOwn(admin, action?.type), 'Unknown action.');
  admin[action.type](state, action);
}

// Single O(players) pass to avoid O(teams * players) scans inside view().
function teamStats(s) {
  const stats = new Map();
  for (const p of s.players) {
    if (!p.teamId) continue;
    let st = stats.get(p.teamId);
    if (!st) { st = { count: 0, spent: 0 }; stats.set(p.teamId, st); }
    st.count++;
    st.spent += p.price;
  }
  return stats;
}

// what anyone may see: never passwords; usernames & team budgets only for admin;
// captains only see their own purse/maxBid; public viewers see no team coin balances.
export function view(s, user) {
  const stats = teamStats(s);
  const div = division(s);
  const { budget, basePrice, increment } = s.settings;
  const isAdmin = user?.role === 'admin';
  const myTeamId = user?.role === 'captain' ? user.teamId : null;
  let teamsAtMax = 0;
  if (div.max > 0) {
    for (const t of s.teams) if ((stats.get(t.id)?.count || 0) >= div.max) teamsAtMax++;
  }
  const auctionDone = isAuctionDone(s);
  const teamIds = new Set(s.teams.map((t) => t.id));
  const validFixtures = getFixtures(s)
    .filter((f) => f && f.teamAId !== f.teamBId && teamIds.has(f.teamAId) && teamIds.has(f.teamBId))
    .map((f) => ({ id: f.id, teamAId: f.teamAId, teamBId: f.teamBId, date: f.date || null }));
  return {
    version: s.version,
    serverNow: Date.now(),
    division: div,
    auctionDone,
    fixtures: isAdmin || auctionDone ? validFixtures : [],
    settings: {
      ...(isAdmin && { budget }),
      basePrice,
      increment,
      bidSeconds: timerSeconds(s),
    },
    current: s.current && { ...s.current, next: nextBid(s) },
    players: s.players,
    lastSale: s.lastSale,
    teams: s.teams.map((t) => {
      const st = stats.get(t.id);
      const count = st ? st.count : 0;
      const bonus = t.bonus || 0;
      const purseLeft = budget + bonus - (st ? st.spent : 0);
      const full = isTeamFull(div, count, teamsAtMax);
      const showMoney = isAdmin || t.id === myTeamId;
      return {
        id: t.id,
        name: t.name,
        captain: t.captain,
        count,
        full,
        ...(isAdmin && { username: t.username, bonus }),
        ...(showMoney && { purse: purseLeft, maxBid: calcMaxBid(purseLeft, basePrice, div, count, full) }),
      };
    }),
  };
}
