import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, apply, view, maxBid, purse, division, checkPinAsync, isValidSession, buildUniquePairings } from '../lib/rules.js';
import { buildTeamPdf, isAuctionDone, safeFilename } from '../lib/teamPdf.js';

const admin = { role: 'admin' };
function setup() {
  const s = emptyState();
  const go = (a, u = admin) => apply(s, a, u);
  go({ type: 'settings', budget: 1000, basePrice: 100, increment: 100 });
  go({ type: 'addTeam', name: 'Tigers', captain: 'A', username: 'tigers', pin: 'secret1' });
  go({ type: 'addTeam', name: 'Lions', captain: 'B', username: 'lions', pin: 'secret2' });
  go({ type: 'addPlayers', list: 'Ravi, batter\nSuresh, bowler\nKiran, all-rounder\nManoj, batter\nVijay, bowler\nArun, keeper' });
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

  // Public view hides all team coin balances and global budget.
  const vPublic = view(s, null);
  assert.equal(vPublic.settings.budget, undefined);
  assert.equal(vPublic.teams.find((t) => t.id === a.teamId).purse, undefined);
  assert.equal(vPublic.teams.find((t) => t.id === b.teamId).maxBid, undefined);

  // Captain view shows coins only for their own team.
  const vCapA = view(s, a);
  assert.equal(vCapA.settings.budget, undefined);
  assert.equal(vCapA.teams.find((t) => t.id === a.teamId).purse, 900);
  assert.equal(vCapA.teams.find((t) => t.id === a.teamId).maxBid, 800);
  assert.equal(vCapA.teams.find((t) => t.id === b.teamId).purse, undefined);
  assert.equal(vCapA.teams.find((t) => t.id === b.teamId).maxBid, undefined);

  // Admin can add coins to a single captain only.
  assert.throws(() => go({ type: 'addCoins', teamId: a.teamId, amount: 500 }, a), /Only the admin/);
  go({ type: 'addCoins', teamId: a.teamId, amount: 500 });
  const vAdmin = view(s, admin);
  const ta = vAdmin.teams.find((t) => t.id === a.teamId);
  const tb = vAdmin.teams.find((t) => t.id === b.teamId);
  assert.equal(vAdmin.settings.budget, 1000);
  assert.equal(ta.bonus, 500);
  assert.equal(ta.purse, 1400);
  assert.equal(ta.count, 1);
  assert.equal(ta.maxBid, 1300);
  assert.equal(tb.bonus, 0);
  assert.equal(tb.purse, 1000);
  assert.equal(tb.count, 0);
  assert.equal(tb.maxBid, 800);
});

test('divides total players evenly across teams with no manual limit', () => {
  const s = emptyState();
  const go = (a, u = admin) => apply(s, a, u);
  go({ type: 'settings', budget: 5000, basePrice: 100, increment: 100 });
  for (let i = 1; i <= 4; i++) go({ type: 'addTeam', name: `Team ${i}`, captain: `C${i}`, username: `t${i}`, pin: 'secret1' });
  const list = Array.from({ length: 10 }, (_, i) => `P${i + 1}, batter`).join('\n');
  go({ type: 'addPlayers', list });
  // 10 players / 4 teams => min 2, max 3, extra 2
  assert.deepEqual(division(s), { total: 10, teams: 4, min: 2, max: 3, extra: 2 });

  const caps = s.teams.map((t) => ({ role: 'captain', teamId: t.id }));
  // Assign 3, 3, 2 players to teams 0, 1, 2 (both extra slots now used)
  let idx = 0;
  for (const [ti, count] of [[0, 3], [1, 3], [2, 2]]) {
    for (let k = 0; k < count; k++) {
      s.players[idx].status = 'sold';
      s.players[idx].teamId = s.teams[ti].id;
      s.players[idx].price = 100;
      idx++;
    }
  }
  go({ type: 'start', playerId: s.players[idx].id });
  // Team 2 (at min=2) cannot take a 3rd player because teams 0 & 1 already took the 2 extra slots
  assert.throws(() => go({ type: 'bid', playerId: s.players[idx].id, amount: 100 }, caps[2]), /full share/);
  assert.equal(view(s, caps[2]).teams[2].full, true);
  // Team 3 (at 0 < min=2) can still bid cleanly
  go({ type: 'bid', playerId: s.players[idx].id, amount: 100 }, caps[3]);
  assert.equal(s.current.teamId, caps[3].teamId);
});

test('captain team PDF is available only after auction finishes and emits valid PDF 1.4', () => {
  const { s, go, a, b, bid } = setup();
  // Not done while players are waiting
  assert.equal(isAuctionDone(s), false);
  // Sell all 6 players across both teams
  for (let i = 0; i < s.players.length; i++) {
    go({ type: 'start', playerId: s.players[i].id });
    bid(i % 2 === 0 ? a : b);
    go({ type: 'sell', teamId: (i % 2 === 0 ? a : b).teamId, price: 100 });
  }
  assert.equal(isAuctionDone(s), true);

  const teamA = s.teams.find((t) => t.id === a.teamId);
  const myPlayers = s.players.filter((p) => p.teamId === teamA.id);
  const pdf = buildTeamPdf({ team: teamA, players: myPlayers, purseLeft: purse(s, teamA.id), totalSpent: 300 });
  const text = pdf.toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('%%EOF'));
  assert.ok(text.includes('Tigers'));
  assert.ok(text.includes(myPlayers[0].name));
  assert.equal(safeFilename('Tigers XI!'), 'tigers-xi-squad.pdf');
});

test('match schedule supports multiple matches on same date and stays hidden until auction ends', () => {
  const s = emptyState();
  const admin = { role: 'admin' };
  const go = (x, u = admin) => apply(s, x, u);
  go({ type: 'addTeam', name: 'Tigers', captain: 'A', username: 'tigers', pin: 'secret1' });
  go({ type: 'addTeam', name: 'Lions', captain: 'B', username: 'lions', pin: 'secret2' });
  go({ type: 'addTeam', name: 'Eagles', captain: 'C', username: 'eagles', pin: 'secret3' });
  go({ type: 'addTeam', name: 'Hawks', captain: 'D', username: 'hawks', pin: 'secret4' });
  go({ type: 'addPlayers', list: 'Ravi, bat' });
  const [tA, tB, tC, tD] = s.teams;
  const capA = { role: 'captain', teamId: tA.id };

  assert.throws(() => go({ type: 'addFixture', teamAId: tA.id, teamBId: tB.id }, capA), /admin/i);
  assert.throws(() => go({ type: 'addFixture', teamAId: tA.id, teamBId: tA.id }), /two different/i);
  assert.throws(() => go({ type: 'addFixture', teamAId: tA.id, teamBId: tB.id, date: '2027-02-30' }), /valid match date/i);

  go({ type: 'addFixture', teamAId: tA.id, teamBId: tB.id, date: '2027-01-15' });
  go({ type: 'addFixture', teamAId: tC.id, teamBId: tD.id, date: '2027-01-15' });
  const list = view(s, admin).fixtures;
  assert.equal(list.length, 2);
  assert.deepEqual(view(s, null).fixtures, []);
  assert.deepEqual(view(s, capA).fixtures, []);

  go({ type: 'start', playerId: s.players[0].id });
  go({ type: 'unsold' });
  assert.equal(view(s, null).auctionDone, true);
  assert.equal(view(s, null).fixtures.length, 2);
  assert.equal(view(s, capA).fixtures.length, 2);

  go({ type: 'removeFixture', fixtureId: list[0].id });
  assert.equal(view(s, null).fixtures.length, 1);
  assert.equal(view(s, null).fixtures[0].teamAId, tC.id);

  go({ type: 'addFixture', teamAId: tA.id, teamBId: tB.id, date: '2027-01-15' });
  go({ type: 'removeTeam', teamId: tA.id });
  assert.equal(view(s, admin).fixtures.length, 1);

  go({ type: 'clearFixtures' });
  assert.deepEqual(view(s, admin).fixtures, []);
});

test('auto-generated fixtures pair each team only once and respect auction visibility', () => {
  for (const count of [2, 3, 4, 5, 6]) {
    const ids = Array.from({ length: count }, (_, i) => `T${i + 1}`);
    const pairs = buildUniquePairings(ids, { shuffle: false });
    assert.equal(pairs.length, Math.floor(count / 2));
    const seenTeams = new Set();
    for (const [a, b] of pairs) {
      assert.notEqual(a, b);
      assert.equal(seenTeams.has(a), false, `team ${a} appeared twice`);
      assert.equal(seenTeams.has(b), false, `team ${b} appeared twice`);
      seenTeams.add(a);
      seenTeams.add(b);
    }
  }

  const s = emptyState();
  const go = (x, u = admin) => apply(s, x, u);
  go({ type: 'addTeam', name: 'Tigers', captain: 'A', username: 'tigers', pin: 'secret1' });
  assert.throws(() => go({ type: 'generateFixtures' }), /at least two teams/i);

  go({ type: 'addTeam', name: 'Lions', captain: 'B', username: 'lions', pin: 'secret2' });
  go({ type: 'addTeam', name: 'Eagles', captain: 'C', username: 'eagles', pin: 'secret3' });
  go({ type: 'addTeam', name: 'Hawks', captain: 'D', username: 'hawks', pin: 'secret4' });
  go({ type: 'addPlayers', list: 'Ravi, bat' });
  const capA = { role: 'captain', teamId: s.teams[0].id };

  assert.throws(() => go({ type: 'generateFixtures', date: '2027-01-15' }, capA), /admin/i);
  assert.throws(() => go({ type: 'generateFixtures', date: '2027-02-30' }), /valid match date/i);

  go({ type: 'generateFixtures', date: '2027-01-15', shuffle: false });
  const generated = view(s, admin).fixtures;
  assert.equal(generated.length, 2);
  assert.ok(generated.every((f) => f.date === '2027-01-15'));
  const used = new Set(generated.flatMap((f) => [f.teamAId, f.teamBId]));
  assert.equal(used.size, 4);

  assert.deepEqual(view(s, null).fixtures, []);
  assert.deepEqual(view(s, capA).fixtures, []);

  go({ type: 'start', playerId: s.players[0].id });
  go({ type: 'unsold' });
  assert.equal(view(s, null).fixtures.length, 2);
  assert.equal(view(s, capA).fixtures.length, 2);
});
