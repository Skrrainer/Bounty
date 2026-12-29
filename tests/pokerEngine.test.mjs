import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGuard, evaluatePokerHand, resolveAttack, createStandardDeck } from '../src/pokerEngine.js';
import { ARCS, CAPTAINS, CREW_CATALOG, DEVIL_FRUITS, HAND_TYPES } from '../src/gameData.js';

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
  assert.equal(HAND_TYPES.FIVE_OF_A_KIND.basePower, 120);
  assert.equal(HAND_TYPES.FIVE_OF_A_KIND.baseWill, 11);
  assert.equal(HAND_TYPES.OVERDRIVE.basePower, 110);
  assert.equal(HAND_TYPES.CORE.basePower, 75);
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

test('Usopp Lie fails by distance (±1..±4), drops the caught card, and scores remaining cards', () => {
  const c1 = card(4, 'blades');
  const c2 = card(8, 'hearts');
  const c3 = card(8, 'fists');
  // Fake 4 -> 8 (diff 4 = 75% fail). With rng=0 it fails, drops c1, and remaining [8♥, 8♣] still score as Match!
  const res = resolveAttack([c1, c2, c3], {
    crew: [{ ...CREW_CATALOG.usopp, awakened: false }],
    lieOverrides: { [c1.uid]: 8 },
    isPreview: false,
    rng: () => 0,
  });
  assert.equal(res.lieFailed, true);
  assert.equal(res.droppedLieUid, c1.uid);
  assert.equal(res.handType.id, 'MATCH');
  assert.equal(res.power, 26); // 10 base + 8 + 8
  assert.equal(res.will, 2);
});

test('27-boss chronological gauntlet starts with Alvida and ends with Gunko, each with a unique rule', () => {
  assert.equal(ARCS.length, 27);
  assert.equal(ARCS[0].boss.id, 'alvida');
  assert.equal(ARCS[16].boss.id, 'akainu');
  assert.equal(ARCS[16].boss.attacks, 6);
  assert.equal(ARCS[26].boss.id, 'gunko');
  const ruleIds = new Set(ARCS.map((a) => a.boss.rule.id));
  assert.equal(ruleIds.size, 27);
});

test('New boss rules: Alvida, Don Krieg, Moria, Magellan, Katakuri, Awakened Lucci, Gunko', () => {
  // Alvida: odd ranks lose -2 Power each
  const alvidaRes = resolveAttack([card(9, 'blades'), card(9, 'hearts')], {
    bossRule: ARCS[0].boss.rule,
    attackNumber: 1,
  });
  assert.equal(alvidaRes.power, 24); // 10 base + (9-2) + (9-2)

  // Don Krieg: flat -50 final damage
  const kriegRes = resolveAttack([card(10, 'blades'), card(10, 'hearts')], {
    bossRule: ARCS[4].boss.rule,
    attackNumber: 1,
  });
  assert.equal(kriegRes.damage, 10); // (10 + 20) * 2 - 50 = 10

  // Moria (♠ add 0 Guard) & Magellan (-4 Guard)
  assert.equal(computeGuard([card(10, 'blades'), card(6, 'hearts')], { moriaRuleActive: true }).guard, 6);
  assert.equal(computeGuard([card(10, 'hearts')], { magellanRuleActive: true }).guard, 6);

  // Katakuri: repeating same combo deals 50% less damage
  const kataRes = resolveAttack([card(10, 'blades'), card(10, 'hearts')], {
    bossRule: ARCS[21].boss.rule,
    attackNumber: 2,
    lastHandTypeId: 'MATCH',
  });
  assert.equal(kataRes.damage, 30); // 60 * 0.5

  // Awakened Lucci: 1st attack deals 35% less damage
  const awkLucciRes = resolveAttack([card(10, 'blades'), card(10, 'hearts')], {
    bossRule: ARCS[23].boss.rule,
    attackNumber: 1,
  });
  assert.equal(awkLucciRes.damage, 39); // floor(60 * 0.65)

  // Saturn: silences BOTH Slot N and Slot N+1 on Attack N
  const saturnRes = resolveAttack([card(8, 'blades'), card(8, 'hearts')], {
    crew: [
      { ...CREW_CATALOG.zoro, awakened: false },
      { ...CREW_CATALOG.ace, awakened: false },
    ],
    bossRule: ARCS[24].boss.rule,
    attackNumber: 1,
  });
  assert.deepEqual(saturnRes.silencedSlots, [0, 1]);
  assert.equal(saturnRes.will, 2); // Both Zoro and Ace silenced

  // Gunko: ×0.75 Will
  const gunkoRes = resolveAttack([card(10, 'blades'), card(10, 'hearts')], {
    bossRule: ARCS[26].boss.rule,
    attackNumber: 1,
  });
  assert.equal(gunkoRes.will, 1.5); // 2 * 0.75
  assert.equal(gunkoRes.damage, 45); // 30 * 1.5

  // Awakened Sanji doubles Will on All-Blue (5 blue ♠ cards), unawakened does not
  const allBlue = [card(3, 'blades'), card(4, 'blades'), card(6, 'blades'), card(8, 'blades'), card(10, 'blades')];
  const sanjiBase = resolveAttack(allBlue, { crew: [{ ...CREW_CATALOG.sanji, awakened: false }] });
  const sanjiAwk = resolveAttack(allBlue, { crew: [{ ...CREW_CATALOG.sanji, awakened: true }] });
  assert.equal(sanjiBase.will, 6); // Monochrome base Will
  assert.equal(sanjiAwk.will, 12); // Doubled to 12 by Awakened Sanji

  // Nami Greedy Scaling: +2c & +1 Will per 50 coins (+3c & +1 Will per 25 coins when Awakened), capped at 250 coins
  const berryMatch = [card(8, 'berries'), card(8, 'hearts')];
  const namiBase = resolveAttack(berryMatch, { crew: [{ ...CREW_CATALOG.nami, awakened: false }], coins: 100 });
  const namiAwk = resolveAttack(berryMatch, { crew: [{ ...CREW_CATALOG.nami, awakened: true }], coins: 100 });
  const namiBaseCap = resolveAttack(berryMatch, { crew: [{ ...CREW_CATALOG.nami, awakened: false }], coins: 500 });
  const namiAwkCap = resolveAttack(berryMatch, { crew: [{ ...CREW_CATALOG.nami, awakened: true }], coins: 500 });
  assert.equal(namiBase.coinsEarned, 2);
  assert.equal(namiBase.will, 4); // 2 base + 2 (100 / 50)
  assert.equal(namiAwk.coinsEarned, 3);
  assert.equal(namiAwk.will, 6); // 2 base + 4 (100 / 25)
  assert.equal(namiBaseCap.will, 7); // 2 base + 5 cap (250 / 50)
  assert.equal(namiAwkCap.will, 12); // 2 base + 10 cap (250 / 25)

  // Arlong zeros ♦ Berries Power & Guard, but Nami still triggers Will & Coins on ♦ Berries
  const arlongNami = resolveAttack([card(9, 'berries'), card(9, 'hearts')], {
    bossRule: ARCS[5].boss.rule,
    crew: [{ ...CREW_CATALOG.nami, awakened: false }],
    coins: 100,
  });
  assert.equal(arlongNami.power, 19); // 10 base + 0 (9♦) + 9 (9♥)
  assert.equal(arlongNami.will, 4);   // 2 base + 2 from Nami (100 / 50)
  assert.equal(arlongNami.coinsEarned, 2);
});

test('17 Devil Fruits: Clone, Tremor, Barrier, Gold, Ice, Press, Magnet, Horm, Mochi, Azure Dragon', () => {
  assert.equal(Object.keys(DEVIL_FRUITS).length, 17);

  // Clone-Clone copies chosenRank
  const cloneRes = resolveAttack([card(4, 'blades', { devilFruit: 'clone_clone', chosenRank: 9 }), card(9, 'hearts')]);
  assert.equal(cloneRes.handType.id, 'MATCH');
  assert.equal(cloneRes.power, 28); // 10 + 9 + 9

  // Tremor-Tremor triggers twice (stacks with Brook!)
  const tremorRes = resolveAttack([card(8, 'blades', { devilFruit: 'tremor_tremor' }), card(8, 'hearts')], {
    crew: [{ ...CREW_CATALOG.zoro, awakened: false }],
  });
  assert.equal(tremorRes.power, 34); // 10 + 8*2 + 8
  assert.equal(tremorRes.will, 6);   // 2 + 2*2

  // Barrier-Barrier doubles Guard
  assert.equal(computeGuard([card(9, 'hearts', { devilFruit: 'barrier_barrier' })]).guard, 18);

  // Gold (+5c), Ice (-5 Strike), Press (×1.35 Will when highest), Magnet (+4 PWR per kept same suit), Horm, Mochi, Azure Dragon
  const multiRes = resolveAttack(
    [
      card(10, 'blades', { devilFruit: 'press_press' }),
      card(10, 'hearts', { devilFruit: 'gold_gold' }),
      card(5, 'blades', { devilFruit: 'ice_ice' }),
      card(5, 'fists', { devilFruit: 'magnet_magnet' }),
    ],
    { keptCards: [card(7, 'fists'), card(4, 'fists')] }
  );
  assert.equal(multiRes.handType.id, 'DOUBLE_MATCH');
  assert.equal(multiRes.coinsEarned, 5);
  assert.equal(multiRes.strikeReduction, 5);
  // Magnet on 5♣ with 2 kept ♣ -> +8 PWR; base 20 + 10 + 10 + 5 + (5+8) = 58
  assert.equal(multiRes.power, 58);
  // Base Will 3 * 1.35 = 4.05 -> 4.1
  assert.equal(multiRes.will, 4.1);

  const specialRes = resolveAttack([
    card(9, 'blades', { devilFruit: 'horm_horm' }),
    card(9, 'hearts', { devilFruit: 'mochi_mochi' }),
    card(9, 'fists', { devilFruit: 'azure_dragon' }),
  ]);
  assert.equal(specialRes.hormGrowthUids.length, 1);
  assert.equal(specialRes.mochiStickyUids.length, 1);
  assert.equal(specialRes.azureDragonScored, true);
});

test('8 skill-only Captains: Whitebeard, Blackbeard, Kid, and Roger active skills', () => {
  assert.equal(Object.keys(CAPTAINS).length, 8);

  // Whitebeard Quake Punch: highest scoring card triggers twice
  const wbRes = resolveAttack([card(9, 'blades'), card(9, 'hearts'), card(5, 'berries'), card(5, 'fists')], {
    whitebeardQuake: true,
  });
  assert.equal(wbRes.power, 57); // 20 + 9*2 + 9 + 5 + 5

  // Blackbeard Passive (Anomaly): 1 card holding 2 Devil Fruits triggers BOTH effects + +15 PWR & +1 Will
  const dualFruitCard = card(8, 'blades', { devilFruit: 'gold_gold', devilFruits: ['gold_gold', 'ice_ice'] });
  const bbRes = resolveAttack([dualFruitCard, card(8, 'hearts')]);
  assert.equal(bbRes.coinsEarned, 5);
  assert.equal(bbRes.strikeReduction, 5);
  assert.equal(bbRes.power, 41); // 10 base + (8+15) + 8
  assert.equal(bbRes.will, 3);   // 2 base + 1 Anomaly

  // Eustass Kid Damned Punk: +6 Power per kept card in hand
  const kidRes = resolveAttack([card(10, 'blades')], {
    kidDamnedPunk: true,
    keptCards: [card(3), card(4), card(5), card(6), card(7)],
  });
  assert.equal(kidRes.power, 45); // 5 + 10 + 30

  // Gol D. Roger Divine Departure: ALL played cards score + +3 Will
  const rogerRes = resolveAttack([card(10, 'blades'), card(7, 'hearts'), card(4, 'fists')], {
    rogerDivine: true,
  });
  assert.equal(rogerRes.handType.id, 'SOLO');
  assert.equal(rogerRes.scoringIndices.length, 3);
  assert.equal(rogerRes.power, 26); // 5 + 10 + 7 + 4
  assert.equal(rogerRes.will, 4);   // 1 + 3

  // Chopper Overheal: at Full Hull, ♣ Rumbles give +2 Will (+4 Will & 2× Power Awakened); when damaged, 0 Overheal Will
  const rumbleMatch = [card(9, 'fists'), card(9, 'blades')];
  const chDmg = resolveAttack(rumbleMatch, { crew: [{ ...CREW_CATALOG.chopper, awakened: false }], isFullHull: false });
  const chFull = resolveAttack(rumbleMatch, { crew: [{ ...CREW_CATALOG.chopper, awakened: false }], isFullHull: true });
  const chAwk = resolveAttack(rumbleMatch, { crew: [{ ...CREW_CATALOG.chopper, awakened: true }], isFullHull: true });
  assert.equal(chDmg.scoringRumbleCount, 1);
  assert.equal(chDmg.will, 2);
  assert.equal(chFull.will, 4); // 2 base + 2 Overheal
  assert.equal(chAwk.will, 6);  // 2 base + 4 Overheal
  assert.equal(chAwk.power, 37); // 10 base + 9*2 + 9
});

test('8 new Tavern Crewmates: Yamato, Carrot, Bonney, Sabo, Kuma, Mihawk, Rayleigh, Garp', () => {
  assert.equal(Object.keys(CREW_CATALOG).length, 19);

  // Yamato: Escalation ×1.75 (×2.5 & +30 PWR Awakened)
  const esc = [card(4, 'blades'), card(5, 'hearts'), card(6, 'fists'), card(7, 'berries'), card(8, 'blades')];
  const yamBase = resolveAttack(esc, { crew: [{ ...CREW_CATALOG.yamato, awakened: false }] });
  const yamAwk = resolveAttack(esc, { crew: [{ ...CREW_CATALOG.yamato, awakened: true }] });
  assert.equal(yamBase.will, 7); // 4 * 1.75
  assert.equal(yamAwk.will, 10); // 4 * 2.5
  assert.equal(yamAwk.power, 100); // 40 + 30 + 30

  // Carrot (2 maneuvers -> +2 Will, +16 PWR), Bonney (10 bosses -> +2 Will), Kuma (30 Guard), Rayleigh (4 Haki), Garp (Boss Rule active)
  const pair = [card(10, 'blades'), card(10, 'hearts')];
  const multi = resolveAttack(pair, {
    crew: [
      { ...CREW_CATALOG.carrot, awakened: false },   // +2 Will, +16 PWR (2 mnvs)
      { ...CREW_CATALOG.bonney, awakened: false },   // +2 Will (10/5)
      { ...CREW_CATALOG.kuma, awakened: false },     // +15 PWR (50% of 30)
      { ...CREW_CATALOG.rayleigh, awakened: false }, // +4 Will (4 Haki)
      { ...CREW_CATALOG.garp, awakened: false },     // +30 PWR, +3 Will (Boss Rule active)
    ],
    bossRule: ARCS[0].boss.rule,
    attackNumber: 1,
    maneuversUsedThisRound: 2,
    bossesDefeated: 10,
    guardValue: 30,
    hakiTokens: 4,
  });
  assert.equal(multi.power, 91); // 10 + 10 + 10 + 16 + 15 + 30
  assert.equal(multi.will, 13);  // 2 + 2 + 2 + 4 + 3

  // Sabo (All-Hands ×1.75) & Mihawk (1-3 cards ×1.5 + +2 Will per 9/10)
  const allHands = [card(3, 'blades'), card(5, 'fists'), card(7, 'berries'), card(10, 'hearts')];
  const saboRes = resolveAttack(allHands, { crew: [{ ...CREW_CATALOG.sabo, awakened: false }] });
  assert.equal(saboRes.will, 3.5); // 2 * 1.75

  const mihawkRes = resolveAttack(pair, { crew: [{ ...CREW_CATALOG.mihawk, awakened: false }] });
  assert.equal(mihawkRes.will, 9); // (2 base + 2 + 2) * 1.5 = 9

  // Robin: unawakened disables Boss Rule on Attack 4; Awakened disables on Attacks 2 & 4
  const rule = ARCS[0].boss.rule;
  const robinBase = [{ ...CREW_CATALOG.robin, awakened: false }];
  const robinAwk = [{ ...CREW_CATALOG.robin, awakened: true }];
  assert.equal(resolveAttack(pair, { bossRule: rule, attackNumber: 2, crew: robinBase }).bossRuleActive, true);
  assert.equal(resolveAttack(pair, { bossRule: rule, attackNumber: 4, crew: robinBase }).bossRuleActive, false);
  assert.equal(resolveAttack(pair, { bossRule: rule, attackNumber: 2, crew: robinAwk }).bossRuleActive, false);
  assert.equal(resolveAttack(pair, { bossRule: rule, attackNumber: 4, crew: robinAwk }).bossRuleActive, false);
});
