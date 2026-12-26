import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGuard, evaluatePokerHand, resolveAttack, createStandardDeck } from '../src/pokerEngine.js';
import { CREW_CATALOG, HAND_TYPES } from '../src/gameData.js';

function card(rank, suit = 'blades', extra = {}) {
  return {
    uid: `t_${rank}_${suit}_${Math.random()}`,
    rank,
    suit,
    bonusPower: 0,
    devilFruit: null,
    debuff: null,
    ...extra,
  };
}

test('32-card 3-10 deck has 1 copy of each value 3..10 per suit', () => {
  const deck = createStandardDeck();
  assert.equal(deck.length, 32);
  const counts = {};
  for (const c of deck) counts[c.rank] = (counts[c.rank] || 0) + 1;
  assert.deepEqual(counts, { 3: 4, 4: 4, 5: 4, 6: 4, 7: 4, 8: 4, 9: 4, 10: 4 });
});

test('Double Match with Zoro: 9♠ 9♣ 5♠ 5♥ = (20+28) × (3+4) = 336 damage', () => {
  const hand = [card(9, 'blades'), card(9, 'fists'), card(5, 'blades'), card(5, 'hearts')];
  const res = resolveAttack(hand, {
    crew: [{ ...CREW_CATALOG.zoro, awakened: false }],
  });
  assert.equal(res.handType.id, HAND_TYPES.DOUBLE_MATCH.id);
  assert.equal(res.power, 48); // 20 + 9 + 9 + 5 + 5
  assert.equal(res.will, 7);   // 3 + 4 (2 scoring Blades)
  assert.equal(res.damage, 336);
  assert.equal(res.isBladeAttack, true);
});

test('Guard equals kept card values (3-10)', () => {
  assert.equal(computeGuard([card(10), card(8), card(6)]).guard, 24);
  assert.equal(computeGuard([card(5), card(4), card(3)]).guard, 12);
});

test('All 11 combos evaluate in 3-10 hierarchy', () => {
  assert.equal(evaluatePokerHand([card(10, 'blades')]).handType.id, 'SOLO');
  assert.equal(evaluatePokerHand([card(8, 'blades'), card(8, 'hearts')]).handType.id, 'MATCH');
  assert.equal(evaluatePokerHand([card(3, 'blades'), card(5, 'fists'), card(7, 'berries'), card(10, 'hearts')]).handType.id, 'ALL_HANDS');
  assert.equal(evaluatePokerHand([card(9, 'blades'), card(9, 'fists'), card(5, 'berries'), card(5, 'hearts')]).handType.id, 'DOUBLE_MATCH');
  assert.equal(evaluatePokerHand([card(7, 'blades'), card(7, 'fists'), card(7, 'hearts')]).handType.id, 'TRIAD');
  assert.equal(evaluatePokerHand([card(4, 'blades'), card(5, 'hearts'), card(6, 'fists'), card(7, 'berries'), card(8, 'blades')]).handType.id, 'ESCALATION');
  assert.equal(evaluatePokerHand([card(4, 'blades'), card(5, 'blades'), card(6, 'hearts'), card(7, 'hearts')]).handType.id, 'SOLO');
  assert.equal(evaluatePokerHand([card(3, 'blades'), card(4, 'blades'), card(6, 'blades'), card(8, 'blades'), card(10, 'blades')]).handType.id, 'MONOCHROME');
  assert.equal(evaluatePokerHand([card(8, 'blades'), card(8, 'fists'), card(8, 'hearts'), card(5, 'berries'), card(5, 'blades')]).handType.id, 'FULL_CREW');
  assert.equal(evaluatePokerHand([card(10, 'blades'), card(10, 'fists'), card(10, 'berries'), card(10, 'hearts')]).handType.id, 'CORE');
  assert.equal(evaluatePokerHand([card(6, 'blades'), card(7, 'blades'), card(8, 'blades'), card(9, 'blades'), card(10, 'blades')]).handType.id, 'OVERDRIVE');
  assert.equal(evaluatePokerHand([card(10, 'blades', { buggyDoubled: true }), card(10, 'fists'), card(10, 'berries'), card(10, 'hearts')]).handType.id, 'FIVE_OF_A_KIND');
  assert.equal(HAND_TYPES.FIVE_OF_A_KIND.basePower, 90);
  assert.equal(HAND_TYPES.FIVE_OF_A_KIND.baseWill, 9);
});

test('Gum-Gum skips one value in 5-card 3-10 Escalation (4-5-6-8-9)', () => {
  assert.equal(evaluatePokerHand([card(4, 'blades'), card(5, 'blades'), card(6, 'hearts'), card(8, 'hearts'), card(9, 'blades')]).handType.id, 'SOLO');
  assert.equal(evaluatePokerHand([card(4, 'blades'), card(5, 'blades'), card(6, 'hearts'), card(8, 'hearts', { devilFruit: 'gum_gum' }), card(9, 'blades')]).handType.id, 'ESCALATION');
});

test('Seastone Bind disables crew for the entire attack; Zoro Awakened adds 2x Blade Power and +4 Will', () => {
  const bound = card(10, 'blades', { debuff: 'seastone_bind' });
  const okBlade = card(10, 'blades');
  const res = resolveAttack([bound, okBlade], { crew: [{ ...CREW_CATALOG.zoro, awakened: false }] });
  assert.equal(res.handType.id, 'MATCH');
  assert.equal(res.power, 20); // 10 base + 10 (okBlade only)
  assert.equal(res.will, 2);   // Zoro disabled by bound card in attack
  assert.equal(res.anyBoundInAttack, true);
  assert.equal(res.crewContributions.length, 0);

  const zoroAwk = resolveAttack([card(10, 'blades'), card(10, 'hearts')], {
    crew: [{ ...CREW_CATALOG.zoro, awakened: true }],
  });
  assert.equal(zoroAwk.power, 40); // 10 base + 10*2 + 10
  assert.equal(zoroAwk.will, 6);   // 2 + 4
});

test('Brook retriggers leftmost scoring card (and rightmost when Awakened) including crew triggers', () => {
  const hand = [card(8, 'blades'), card(8, 'hearts')];
  const res = resolveAttack(hand, {
    crew: [
      { ...CREW_CATALOG.brook, awakened: false },
      { ...CREW_CATALOG.zoro, awakened: false },
    ],
  });
  assert.equal(res.retriggerCount, 1);
  assert.equal(res.power, 34); // 10 base + 8 + 8 (retrigger) + 8
  assert.equal(res.will, 6);   // 2 base + 2 + 2 (Zoro procs twice on leftmost 8♠)

  const resAwk = resolveAttack(hand, {
    crew: [
      { ...CREW_CATALOG.brook, awakened: true },
      { ...CREW_CATALOG.zoro, awakened: false },
    ],
  });
  assert.equal(resAwk.retriggerCount, 2);
  assert.equal(resAwk.power, 42); // 10 base + 8*2 + 8*2
  assert.equal(resAwk.will, 6);   // 2 base + 2*2
});

test('Ace adds +2 Will per scoring Heart (+4 Will & 2x Heart Power when Awakened)', () => {
  const hand = [card(9, 'hearts'), card(9, 'blades')];
  const base = resolveAttack(hand, { crew: [{ ...CREW_CATALOG.ace, awakened: false }] });
  assert.equal(base.power, 28); // 10 + 9 + 9
  assert.equal(base.will, 4);   // 2 + 2
  assert.equal(base.scoringHeartCount, 1);

  const awk = resolveAttack(hand, { crew: [{ ...CREW_CATALOG.ace, awakened: true }] });
  assert.equal(awk.power, 37); // 10 + 18 + 9
  assert.equal(awk.will, 6);   // 2 + 4
});

test('Multiplicative Will crewmates: Franky (5-card), Jinbe (Guard blocks), Hancock (Triad+)', () => {
  // Franky + Jinbe stacking on a 5-card Full Crew when Guard blocks
  const fullCrew = [
    card(8, 'blades'),
    card(8, 'fists'),
    card(8, 'hearts'),
    card(5, 'berries'),
    card(5, 'blades'),
  ];
  const res = resolveAttack(fullCrew, {
    guardBlocked: true,
    crew: [
      { ...CREW_CATALOG.franky, awakened: false },  // ×1.5
      { ...CREW_CATALOG.jinbe, awakened: false },   // ×1.5
      { ...CREW_CATALOG.hancock, awakened: false }, // ×1.5
    ],
  });
  assert.equal(res.handType.id, 'FULL_CREW');
  assert.equal(res.crewMultipliers.length, 3);
  // Base Will 4 -> 6 -> 9 -> 13.5
  assert.equal(res.will, 13.5);

  // Awakened Hancock on Triad: base Will 3 * 2.25 = 6.75 -> 6.8
  const triad = [card(7, 'blades'), card(7, 'fists'), card(7, 'hearts')];
  const hancockAwk = resolveAttack(triad, {
    crew: [{ ...CREW_CATALOG.hancock, awakened: true }],
  });
  assert.equal(hancockAwk.will, 6.8);
});

test('Chopper adds +6/+12 Guard; Rob Lucci silencing Usopp cancels Usopp Lie', () => {
  assert.equal(computeGuard([card(5)], { chopperGuardBonus: 6 }).guard, 11);
  assert.equal(computeGuard([card(5)], { chopperGuardBonus: 12, armamentActive: true, armamentMode: 'guard' }).guard, 34);

  const c1 = card(5, 'blades');
  const c2 = card(7, 'hearts');
  // Usopp in slot 0 silenced by Lucci on attack 1 -> Lie override must be ignored
  const silencedRes = resolveAttack([c1, c2], {
    crew: [{ ...CREW_CATALOG.usopp, awakened: true }],
    bossRule: { id: 'lucci_rule', name: 'Rokushiki Silence' },
    attackNumber: 1,
    lieOverrides: { [c1.uid]: 7 },
    isPreview: true,
  });
  assert.equal(silencedRes.handType.id, 'SOLO');
});
