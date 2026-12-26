import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, apply, view, maxBid, purse, checkPinAsync, isValidSession } from '../lib/rules.js';

const admin = { role: 'admin' };
function setup() {
  const s = emptyState();
  const go = (a, u = admin) => apply(s, a, u);
  go({ type: 'settings', budget: 1000, basePrice: 100, increment: 100, squadSize: 3 });
  go({ type: 'addTeam', name: 'Tigers', captain: 'A', username: 'tigers', pin: 'secret1' });
  go({ type: 'addTeam', name: 'Lions', captain: 'B', username: 'lions', pin: 'secret2' });
  go({ type: 'addPlayers', list: 'Ravi, batter\nSuresh, bowler' });
  const [a, b] = s.teams.map((t) => ({ role: 'captain', teamId: t.id }));
  const bid = (u) => { const c = view(s, u).current; go({ type: 'bid', playerId: c.playerId, amount: c.next }, u); };
  return { s, go, a, b, bid };
}

test('only the right role can act', () => {
  const { go, a } = setup();
  assert.throws(() => go({ type: 'start' }, a), /Only the admin/);
  assert.throws(() => go({ type: 'start' }, null), /Only the admin/);
  assert.throws(() => go({ type: 'bid' }, admin), /Only a captain/);
});

test('bidding, selling and undo', () => {
  const { s, go, a, b, bid } = setup();
  go({ type: 'start', playerId: s.players[0].id });
  bid(a); assert.equal(s.current.price, 100);
  assert.throws(() => bid(a), /already has the highest/);
  bid(b); assert.equal(s.current.price, 200);
  assert.throws(() => go({ type: 'sell', teamId: a.teamId, price: 100 }), /new bid/);
  go({ type: 'sell', teamId: b.teamId, price: 200 });
  assert.equal(purse(s, b.teamId), 800);
  go({ type: 'undoSale' });
  assert.equal(purse(s, b.teamId), 1000);
});

test('a stale price is refused and points are reserved for empty places', () => {
  const { s, go, a, b, bid } = setup();
  go({ type: 'start', playerId: s.players[0].id });
  bid(a);
  assert.throws(() => go({ type: 'bid', playerId: s.current.playerId, amount: 100 }, b), /price has changed/);
  assert.equal(maxBid(s, b.teamId), 800);
  s.current.price = 800;
  assert.throws(() => bid(b), /Not enough points/);
});

test('passwords never leave the server', () => {
  const { s, a } = setup();
  const out = JSON.stringify([view(s, admin), view(s, a), view(s, null)]);
  assert.doesNotMatch(out, /pinHash|salt|secret1/);
  assert.equal(view(s, null).teams[0].username, undefined);
});

test('bidding timer starts, resets on bid, blocks late bids, and can be disabled', () => {
  const { s, go, a, b, bid } = setup();
  go({ type: 'setTimer', bidSeconds: 20 });
  assert.equal(view(s, admin).settings.bidSeconds, 20);
  go({ type: 'start', playerId: s.players[0].id });
  assert.ok(s.current.endsAt > Date.now());
  const firstEnd = s.current.endsAt;
  s.current.endsAt = Date.now() + 1000;
  bid(a);
  assert.ok(s.current.endsAt > firstEnd - 5000);
  s.current.endsAt = Date.now() - 1;
  assert.throws(() => bid(b), /Time is up/);
  go({ type: 'resetTimer' });
  assert.ok(s.current.endsAt > Date.now());
  bid(b);
  assert.equal(s.current.teamId, b.teamId);
  go({ type: 'setTimer', bidSeconds: 0 });
  assert.equal(s.current.endsAt, null);
  assert.throws(() => go({ type: 'resetTimer' }), /turned off/);
  assert.throws(() => go({ type: 'setTimer', bidSeconds: 10 }, a), /Only the admin/);
});

test('async pin check, session revocation, and single-pass view stats', async () => {
  const { s, go, a, b, bid } = setup();
  const teamA = s.teams.find((t) => t.id === a.teamId);
  assert.equal(await checkPinAsync(teamA, 'secret1'), true);
  assert.equal(await checkPinAsync(teamA, 'wrong99'), false);
  const sessA = { role: 'captain', teamId: teamA.id, salt: teamA.salt };
  assert.equal(isValidSession(s, sessA), true);
  assert.equal(isValidSession(s, admin), true);
  go({ type: 'setPin', teamId: teamA.id, pin: 'newpass1' });
  assert.equal(isValidSession(s, sessA), false);

  go({ type: 'start', playerId: s.players[0].id });
  bid(a);
  go({ type: 'sell', teamId: a.teamId, price: 100 });
  const v = view(s, null);
  const ta = v.teams.find((t) => t.id === a.teamId);
  const tb = v.teams.find((t) => t.id === b.teamId);
  assert.equal(ta.purse, 900);
  assert.equal(ta.count, 1);
  assert.equal(ta.maxBid, 800);
  assert.equal(tb.purse, 1000);
  assert.equal(tb.count, 0);
  assert.equal(tb.maxBid, 800);
});
