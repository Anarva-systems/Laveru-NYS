// All auction rules live here, with no web or database code, so they are easy to read and change.
import { randomUUID, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

export const DEFAULT_BID_SECONDS = 30;
export const emptyState = () => ({
  version: 0,
  settings: { budget: 10000, basePrice: 100, increment: 100, squadSize: 11, bidSeconds: DEFAULT_BID_SECONDS },
  teams: [], players: [], current: null, lastSale: null,
});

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

export const squad = (s, teamId) => s.players.filter((p) => p.teamId === teamId);
export const purse = (s, teamId) => s.settings.budget - squad(s, teamId).reduce((n, p) => n + p.price, 0);
export const nextBid = (s) => (s.current.teamId ? s.current.price + s.settings.increment : s.current.price);
// keep enough points back to fill the remaining places at base price
export function maxBid(s, teamId) {
  const open = s.settings.squadSize - squad(s, teamId).length;
  return open <= 0 ? 0 : purse(s, teamId) - (open - 1) * s.settings.basePrice;
}

const findTeam = (s, id) => { const t = s.teams.find((x) => x.id === id); must(t, 'Team not found.'); return t; };
const findPlayer = (s, id) => { const p = s.players.find((x) => x.id === id); must(p, 'Player not found.'); return p; };

const admin = {
  settings(s, a) {
    must(!s.current, 'Finish the current player first.');
    must(!s.players.some((p) => p.teamId), 'Settings are locked once a player is sold. Reset the auction to change them.');
    s.settings = {
      budget: whole(a.budget, 'Team budget'), basePrice: whole(a.basePrice, 'Base price'),
      increment: whole(a.increment, 'Bid step'), squadSize: whole(a.squadSize, 'Players per team', 1, 30),
      bidSeconds: a.bidSeconds !== undefined && a.bidSeconds !== '' ? whole(a.bidSeconds, 'Bidding time limit', 0, 600) : timerSeconds(s),
    };
    must(s.settings.budget >= s.settings.basePrice * s.settings.squadSize, 'The budget is too small to fill a team at base price.');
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
  removeTeam(s, a) {
    findTeam(s, a.teamId);
    must(!s.current, 'Finish the current player first.');
    must(!squad(s, a.teamId).length, 'This team has bought players. Reset the auction before removing it.');
    s.teams = s.teams.filter((t) => t.id !== a.teamId);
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
  must(squad(s, teamId).length < s.settings.squadSize, 'Your team is full.');
  must(a.amount <= maxBid(s, teamId), 'Not enough points to bid this and still fill your team.');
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

// what anyone may see: never passwords; usernames only for the admin
export function view(s, user) {
  const stats = teamStats(s);
  const { budget, basePrice, squadSize } = s.settings;
  const isAdmin = user?.role === 'admin';
  return {
    version: s.version, serverNow: Date.now(), settings: { ...s.settings, bidSeconds: timerSeconds(s) },
    current: s.current && { ...s.current, next: nextBid(s) },
    players: s.players, lastSale: s.lastSale,
    teams: s.teams.map((t) => {
      const st = stats.get(t.id);
      const count = st ? st.count : 0;
      const purseLeft = budget - (st ? st.spent : 0);
      const open = squadSize - count;
      return {
        id: t.id, name: t.name, captain: t.captain,
        ...(isAdmin && { username: t.username }),
        purse: purseLeft, count, maxBid: open <= 0 ? 0 : purseLeft - (open - 1) * basePrice,
      };
    }),
  };
}
