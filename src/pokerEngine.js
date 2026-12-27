import { ACTION_TIERS, HAND_TYPES, SUIT_ORDER, cardGuard, rankPower } from './gameData.js';

let _uidCounter = 1;
export function nextUid(prefix = 'card') {
  return `${prefix}_${_uidCounter++}`;
}

export function createStandardDeck() {
  const deck = [];
  for (const suit of SUIT_ORDER) {
    for (const tier of ACTION_TIERS) {
      for (let copy = 0; copy < tier.copiesPerSuit; copy++) {
        deck.push({
          uid: nextUid('c'),
          suit,
          rank: tier.value,
          role: tier.role,
          bonusPower: 0,
          devilFruit: null,
          debuff: null,
          chopTemporary: false,
        });
      }
    }
  }
  return deck;
}

export function shuffle(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getCardFruits(card) {
  if (!card) return [];
  if (Array.isArray(card.devilFruits) && card.devilFruits.length > 0) return card.devilFruits;
  return card.devilFruit ? [card.devilFruit] : [];
}

function isCardFruitActive(card, globalFruitsOff, armamentActive) {
  if (globalFruitsOff) return false;
  if (getCardFruits(card).length === 0) return false;
  if (card.debuff === 'seastone_bind' && !armamentActive) return false;
  return true;
}

function cardHasActiveFruit(card, fruitId, globalFruitsOff, armamentActive) {
  if (globalFruitsOff) return false;
  if (card.debuff === 'seastone_bind' && !armamentActive) return false;
  return getCardFruits(card).includes(fruitId);
}

function getEffectiveSuit(card, globalFruitsOff, armamentActive, targetFlushSuit = null) {
  if (cardHasActiveFruit(card, 'op_op', globalFruitsOff, armamentActive)) {
    return card.chosenSuit || targetFlushSuit || card.suit;
  }
  return card.suit;
}

function isEscalationSubset(subset, globalFruitsOff, armamentActive) {
  if (subset.length !== 5) return false;
  const sorted = [...subset].sort((a, b) => a.effectiveRank - b.effectiveRank);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].effectiveRank === sorted[i - 1].effectiveRank) return false;
  }

  const gumGumCount = sorted.filter(
    (c) => cardHasActiveFruit(c, 'gum_gum', globalFruitsOff, armamentActive)
  ).length;

  let skips = 0;
  for (let i = 1; i < sorted.length; i++) {
    const diff = sorted[i].effectiveRank - sorted[i - 1].effectiveRank;
    if (diff === 1) continue;
    if (diff === 2 && skips < gumGumCount) {
      skips += 1;
    } else {
      return false;
    }
  }
  return true;
}

function findBestEscalationIndices(effectiveCards, globalFruitsOff, armamentActive) {
  if (effectiveCards.length !== 5) return null;
  if (isEscalationSubset(effectiveCards, globalFruitsOff, armamentActive)) {
    return [0, 1, 2, 3, 4];
  }
  return null;
}

function findAllHandsIndices(effectiveCards, globalFruitsOff, armamentActive) {
  if (effectiveCards.length < 4) return null;

  const checkFour = (indices) => {
    const fixedSuits = new Set();
    let opOpCount = 0;
    for (const i of indices) {
      const c = effectiveCards[i];
      if (cardHasActiveFruit(c, 'op_op', globalFruitsOff, armamentActive) && !c.chosenSuit) {
        opOpCount += 1;
      } else {
        const s = getEffectiveSuit(c, globalFruitsOff, armamentActive);
        if (fixedSuits.has(s)) return false;
        fixedSuits.add(s);
      }
    }
    return fixedSuits.size + opOpCount === 4;
  };

  if (effectiveCards.length === 4) {
    return checkFour([0, 1, 2, 3]) ? [0, 1, 2, 3] : null;
  }

  let best = null;
  let bestSum = -1;
  for (let skip = 0; skip < 5; skip++) {
    const indices = [0, 1, 2, 3, 4].filter((i) => i !== skip);
    if (checkFour(indices)) {
      const sum = indices.reduce((acc, i) => acc + effectiveCards[i].effectiveRank, 0);
      if (sum > bestSum) {
        bestSum = sum;
        best = indices;
      }
    }
  }
  return best;
}

export function evaluatePokerHand(cards, options = {}) {
  const { globalFruitsOff = false, armamentActive = false, lieOverrides = {} } = options;
  if (!cards || cards.length === 0) {
    return {
      handType: HAND_TYPES.SOLO,
      scoringIndices: [],
      effectiveCards: [],
    };
  }

  const effectiveCards = cards.map((card) => {
    const cloneRank =
      cardHasActiveFruit(card, 'clone_clone', globalFruitsOff, armamentActive) && card.chosenRank
        ? card.chosenRank
        : card.rank;
    const effectiveRank = lieOverrides[card.uid] !== undefined ? lieOverrides[card.uid] : cloneRank;
    return {
      ...card,
      effectiveRank,
      effectiveSuit: getEffectiveSuit(card, globalFruitsOff, armamentActive),
    };
  });

  // Check 5-card Monochrome (same suit)
  let isMonochrome = false;
  let monoSuit = null;
  if (effectiveCards.length === 5) {
    const fixedSuits = effectiveCards
      .filter((c) => !(cardHasActiveFruit(c, 'op_op', globalFruitsOff, armamentActive) && !c.chosenSuit))
      .map((c) => getEffectiveSuit(c, globalFruitsOff, armamentActive));
    const uniqueFixed = new Set(fixedSuits);
    if (uniqueFixed.size <= 1) {
      isMonochrome = true;
      monoSuit = fixedSuits[0] || effectiveCards[0].suit;
    }
  }

  const escalationIndices = findBestEscalationIndices(effectiveCards, globalFruitsOff, armamentActive);

  // Value counts (Chop-Chop counts as two cards of its value)
  const valCounts = new Map();
  const valIndices = new Map();
  effectiveCards.forEach((c, idx) => {
    const hasChop = Boolean(c.buggyDoubled);
    const weight = hasChop ? 2 : 1;
    valCounts.set(c.effectiveRank, (valCounts.get(c.effectiveRank) || 0) + weight);
    if (!valIndices.has(c.effectiveRank)) valIndices.set(c.effectiveRank, []);
    valIndices.get(c.effectiveRank).push(idx);
  });

  const groups = [...valCounts.entries()]
    .map(([rank, count]) => ({ rank, count, indices: valIndices.get(rank) }))
    .sort((a, b) => b.count - a.count || b.rank - a.rank);

  const topCount = groups[0]?.count || 0;
  const secondCount = groups[1]?.count || 0;

  // 0. Five of a Kind: 5+ cards of the same value (e.g. via Chop-Chop, Usopp, Buggy, or duplicates)
  if (topCount >= 5) {
    return {
      handType: HAND_TYPES.FIVE_OF_A_KIND,
      scoringIndices: [...groups[0].indices].sort((a, b) => a - b),
      effectiveCards,
    };
  }

  // 1. Overdrive: 5 cards of the same suit in rising order
  if (isMonochrome && escalationIndices && escalationIndices.length === 5) {
    for (const c of effectiveCards) {
      if (isCardFruitActive(c, globalFruitsOff, armamentActive) && c.devilFruit === 'op_op' && !c.chosenSuit) {
        c.effectiveSuit = monoSuit;
      }
    }
    return {
      handType: HAND_TYPES.OVERDRIVE,
      scoringIndices: [0, 1, 2, 3, 4],
      effectiveCards,
    };
  }

  // 2. Monochrome: 5 cards of the same suit (0.10% in 32-card deck — rarer than Core!)
  if (isMonochrome) {
    for (const c of effectiveCards) {
      if (isCardFruitActive(c, globalFruitsOff, armamentActive) && c.devilFruit === 'op_op' && !c.chosenSuit) {
        c.effectiveSuit = monoSuit;
      }
    }
    return {
      handType: HAND_TYPES.MONOCHROME,
      scoringIndices: [0, 1, 2, 3, 4],
      effectiveCards,
    };
  }

  // 3. Core: 4 cards of the same value (0.11%)
  if (topCount >= 4) {
    return {
      handType: HAND_TYPES.CORE,
      scoringIndices: [...groups[0].indices].sort((a, b) => a - b),
      effectiveCards,
    };
  }

  // 4. Full Crew: Triad + Match (0.67%)
  if (topCount === 3 && secondCount >= 2) {
    return {
      handType: HAND_TYPES.FULL_CREW,
      scoringIndices: [...groups[0].indices, ...groups[1].indices].sort((a, b) => a - b),
      effectiveCards,
    };
  }

  // 5. Escalation: 4 or 5 consecutive values
  if (escalationIndices) {
    return {
      handType: HAND_TYPES.ESCALATION,
      scoringIndices: escalationIndices,
      effectiveCards,
    };
  }

  // 6. Triad: 3 cards of the same value
  if (topCount === 3) {
    return {
      handType: HAND_TYPES.TRIAD,
      scoringIndices: [...groups[0].indices].sort((a, b) => a - b),
      effectiveCards,
    };
  }

  // 7. Double Match: 2 different Matches (4 cards)
  if (topCount === 2 && secondCount >= 2) {
    return {
      handType: HAND_TYPES.DOUBLE_MATCH,
      scoringIndices: [...groups[0].indices, ...groups[1].indices].sort((a, b) => a - b),
      effectiveCards,
    };
  }

  // 8. All-Hands: 4 cards, 1 of each suit
  const allHandsIndices = findAllHandsIndices(effectiveCards, globalFruitsOff, armamentActive);
  if (allHandsIndices) {
    const usedSuits = new Set(
      allHandsIndices
        .map((i) => effectiveCards[i])
        .filter((c) => !(isCardFruitActive(c, globalFruitsOff, armamentActive) && c.devilFruit === 'op_op' && !c.chosenSuit))
        .map((c) => c.effectiveSuit)
    );
    const missingSuits = SUIT_ORDER.filter((s) => !usedSuits.has(s));
    let mIdx = 0;
    for (const i of allHandsIndices) {
      const c = effectiveCards[i];
      if (isCardFruitActive(c, globalFruitsOff, armamentActive) && c.devilFruit === 'op_op' && !c.chosenSuit) {
        c.effectiveSuit = missingSuits[mIdx++] || c.suit;
      }
    }
    return {
      handType: HAND_TYPES.ALL_HANDS,
      scoringIndices: allHandsIndices,
      effectiveCards,
    };
  }

  // 9. Match: 2 cards of the same value
  if (topCount === 2) {
    return {
      handType: HAND_TYPES.MATCH,
      scoringIndices: [...groups[0].indices].sort((a, b) => a - b),
      effectiveCards,
    };
  }

  // 9. Solo: highest card scores
  let bestIdx = 0;
  for (let i = 1; i < effectiveCards.length; i++) {
    if (effectiveCards[i].effectiveRank > effectiveCards[bestIdx].effectiveRank) {
      bestIdx = i;
    }
  }
  return {
    handType: HAND_TYPES.SOLO,
    scoringIndices: [bestIdx],
    effectiveCards,
  };
}

export function computeGuard(keptCards, options = {}) {
  const {
    armamentActive = false,
    armamentMode = null,
    arlongRuleActive = false,
    moriaRuleActive = false,
    magellanRuleActive = false,
    globalFruitsOff = false,
    chopperGuardBonus = 0,
  } = options;

  let guard = chopperGuardBonus || 0;
  let keptBlades = 0;

  for (const card of keptCards) {
    const isBound = card.debuff === 'seastone_bind' && !armamentActive;
    if (isBound) continue;
    if (arlongRuleActive && card.suit === 'berries') continue;
    if (moriaRuleActive && card.suit === 'blades') continue;

    let cardG = cardGuard(card.rank) + (card.bonusPower || 0);
    if (cardHasActiveFruit(card, 'barrier_barrier', globalFruitsOff, armamentActive)) {
      cardG *= 2;
    }
    guard += cardG;
    if (card.suit === 'blades') keptBlades += 1;
  }

  if (magellanRuleActive) {
    guard = Math.max(0, guard - 4);
  }

  if (armamentActive && armamentMode === 'guard') {
    guard *= 2;
  }

  return { guard, keptBlades };
}

export function isBossRuleActiveForAttack(bossRule, attackNumber, crew = [], conquerorActive = false) {
  if (!bossRule || conquerorActive) return false;
  const robin = crew.find((m) => m.id === 'robin');
  if (robin && (attackNumber === 4 || (robin.awakened && attackNumber === 2))) {
    return false;
  }
  return true;
}

export function getUsoppLieFailChance(trueRank, fakeRank, awakened = false) {
  const diff = Math.abs(Number(fakeRank) - Number(trueRank));
  if (diff <= 0) return 0;
  if (awakened) {
    if (diff === 1) return 0;
    if (diff === 2) return 0.1;
    if (diff === 3) return 0.2;
    return 0.3;
  }
  if (diff === 1) return 0.2;
  if (diff === 2) return 0.35;
  if (diff === 3) return 0.55;
  return 0.75;
}

export function resolveAttack(playedCards, context = {}) {
  const {
    crew = [],
    handLevels = {},
    isStormFight = false,
    bossRule = null,
    attackNumber = 1,
    luffyDoubleWill = false,
    whitebeardQuake = false,
    kidDamnedPunk = false,
    rogerDivine = false,
    armamentActive = false,
    armamentMode = 'power',
    conquerorActive = false,
    guardBlocked = false,
    isFullHull = false,
    maneuversUsedThisRound = 0,
    bossesDefeated = 0,
    hakiTokens = 0,
    guardValue = 0,
    lastHandTypeId = null,
    coins = 0,
    keptCards = [],
    lieOverrides = {},
    isPreview = false,
    rng = Math.random,
  } = context;

  const bossRuleActive = isBossRuleActiveForAttack(bossRule, attackNumber, crew, conquerorActive);
  const globalFruitsOff = Boolean(
    isStormFight || (bossRuleActive && (bossRule?.id === 'blackbeard_rule' || bossRule?.id === 'saturn_rule'))
  );
  const arlongRuleActive = Boolean(bossRuleActive && bossRule?.id === 'arlong_rule');
  const moriaRuleActive = Boolean(bossRuleActive && bossRule?.id === 'moria_rule');
  const magellanRuleActive = Boolean(bossRuleActive && bossRule?.id === 'magellan_rule');
  const silencedSlots = new Set();
  if (bossRuleActive && bossRule?.id === 'lucci_rule') {
    silencedSlots.add(attackNumber - 1);
  } else if (bossRuleActive && bossRule?.id === 'lucci_awk_rule') {
    silencedSlots.add(attackNumber - 1);
    silencedSlots.add(attackNumber);
  }
  const silencedSlotIdx = silencedSlots.size > 0 ? Math.min(...silencedSlots) : -1;

  const usoppIdx = crew.findIndex((c) => c.id === 'usopp');
  const usopp = usoppIdx >= 0 && !silencedSlots.has(usoppIdx) ? crew[usoppIdx] : null;
  let actualLieOverrides = usopp ? { ...lieOverrides } : {};
  let lieFailed = false;
  let droppedLieUid = null;
  let activePlayedCards = playedCards;

  if (!isPreview && usopp && Object.keys(actualLieOverrides).length > 0) {
    const liedCard = playedCards.find((c) => actualLieOverrides[c.uid] !== undefined);
    if (liedCard) {
      const failChance = getUsoppLieFailChance(liedCard.rank, actualLieOverrides[liedCard.uid], usopp.awakened);
      if (failChance > 0 && rng() < failChance) {
        lieFailed = true;
        droppedLieUid = liedCard.uid;
        actualLieOverrides = {};
        activePlayedCards = playedCards.filter((c) => c.uid !== droppedLieUid);
      }
    }
  }

  // If the only played card was a caught Lie, the attack deals 0 damage
  if (activePlayedCards.length === 0) {
    return {
      handType: HAND_TYPES.SOLO,
      scoringIndices: [],
      scoringSet: new Set(),
      effectiveCards: [],
      baseComboPower: 0,
      baseComboWill: 0,
      power: 0,
      will: 0,
      damage: 0,
      cardSteps: [],
      coinsEarned: 0,
      lieFailed,
      droppedLieUid,
      burnedCardUids: [],
      flameTransfers: [],
      strikeReduction: 0,
      hormGrowthUids: [],
      mochiStickyUids: [],
      glintScoredUids: [],
      healScoredUids: [],
      azureDragonScored: false,
      isBladeAttack: false,
      scoringHeartCount: 0,
      scoringRumbleCount: 0,
      scoringHighCount: 0,
      scoringSuitCount: 0,
      retriggerCount: 0,
      scoredAllFourSuits: false,
      isAllBlue: false,
      globalFruitsOff,
      arlongRuleActive,
      silencedSlotIdx,
      bossRuleActive,
      anyBoundInAttack: false,
      crewContributions: [],
      flatCrewSteps: [],
      crewMultipliers: [],
      breakdown: ['Usopp Lie caught — card dropped!'],
    };
  }

  const evalResult = evaluatePokerHand(activePlayedCards, {
    globalFruitsOff,
    armamentActive,
    lieOverrides: actualLieOverrides,
  });

  const { handType, effectiveCards } = evalResult;
  const scoringIndices = rogerDivine
    ? effectiveCards.map((_, i) => i)
    : evalResult.scoringIndices;

  // 1. Combo base Power and Will, including training levels (+5 PWR, +1 Will per level)
  const level = handLevels[handType.id] || 0;
  const baseComboPower = handType.basePower + level * 5;
  const baseComboWill = handType.baseWill + level * 1;
  let power = baseComboPower;
  let will = baseComboWill;
  let coinsEarned = 0;
  const breakdown = [`${handType.name}${level > 0 ? ` Lv.${level + 1}` : ''}: ${power} × ${will}`];

  const burnedCardUids = [];
  const flameTransfers = [];
  let strikeReduction = 0;
  const hormGrowthUids = [];
  const mochiStickyUids = [];
  const glintScoredUids = [];
  const healScoredUids = [];
  let azureDragonScored = false;
  let pressWillMult = 1;
  const pressScoredUids = [];
  const maxPlayedRank = Math.max(...effectiveCards.map((c) => c.effectiveRank), 0);
  const keptSuitCounts = new Map();
  for (const kc of keptCards) {
    const ks = getEffectiveSuit(kc, globalFruitsOff, armamentActive);
    keptSuitCounts.set(ks, (keptSuitCounts.get(ks) || 0) + 1);
  }
  for (const ec of effectiveCards) {
    if (cardHasActiveFruit(ec, 'mochi_mochi', globalFruitsOff, armamentActive)) {
      mochiStickyUids.push(ec.uid);
    }
  }
  let scoringBladeCount = 0;
  let scoringHeartCount = 0;
  let scoringRumbleCount = 0;
  let scoringHighCount = 0;
  let retriggerCount = 0;
  let zoroWillAdded = 0;
  let aceWillAdded = 0;
  let chopperWillAdded = 0;
  let namiCoinsAdded = 0;
  let namiWillAdded = 0;
  const crewSlotEffects = new Map();
  const cardSteps = [];
  const flatCrewSteps = [];
  const crewMultipliers = [];
  const anyBoundInAttack = !armamentActive && effectiveCards.some((c) => c.debuff === 'seastone_bind');

  // Check Brook (retriggers leftmost scoring card; Awakened retriggers leftmost AND rightmost)
  const brookIdx = crew.findIndex((m) => m.id === 'brook');
  const brookActive = !anyBoundInAttack && brookIdx >= 0 && !silencedSlots.has(brookIdx);
  const brookAwakened = Boolean(brookActive && crew[brookIdx].awakened);

  // Whitebeard Quake Punch: highest scoring card triggers twice
  let whitebeardTargetPos = -1;
  if (whitebeardQuake && scoringIndices.length > 0) {
    let bestR = -1;
    for (let pos = 0; pos < scoringIndices.length; pos++) {
      const r = effectiveCards[scoringIndices[pos]].effectiveRank;
      if (r > bestR) {
        bestR = r;
        whitebeardTargetPos = pos;
      }
    }
  }

  // 2. Score cards left to right (with Brook, Tremor, and Whitebeard retriggers)
  for (let pos = 0; pos < scoringIndices.length; pos++) {
    const idx = scoringIndices[pos];
    const card = effectiveCards[idx];
    const isBound = card.debuff === 'seastone_bind' && !armamentActive;
    if (isBound) {
      continue;
    }

    const hasFruit = (fid) => cardHasActiveFruit(card, fid, globalFruitsOff, armamentActive);
    const shouldBrookRetrigger =
      brookActive && (pos === 0 || (brookAwakened && pos === scoringIndices.length - 1 && scoringIndices.length > 1));
    const tremorRetrigger = hasFruit('tremor_tremor');
    const wbRetrigger = pos === whitebeardTargetPos;
    const procs = 1 + (shouldBrookRetrigger ? 1 : 0) + (tremorRetrigger ? 1 : 0) + (wbRetrigger ? 1 : 0);
    if (shouldBrookRetrigger) retriggerCount += 1;

    if (hasFruit('gold_gold')) {
      coinsEarned += 5;
      breakdown.push(`Gold-Gold: +5 Coins`);
    }
    if (hasFruit('ice_ice')) {
      strikeReduction += 5;
      breakdown.push(`Ice-Ice: -5 Strike`);
    }
    if (hasFruit('horm_horm')) {
      hormGrowthUids.push(card.uid);
      breakdown.push(`Horm-Horm: +2 permanent PWR`);
    }
    if (hasFruit('glint_glint')) {
      glintScoredUids.push(card.uid);
    }
    if (hasFruit('heal_heal')) {
      healScoredUids.push(card.uid);
    }
    if (hasFruit('azure_dragon')) {
      azureDragonScored = true;
    }
    if (hasFruit('press_press') && card.effectiveRank === maxPlayedRank) {
      pressWillMult = Math.round(pressWillMult * 1.35 * 100) / 100;
      pressScoredUids.push(card.uid);
      breakdown.push(`Press-Press: ×1.35 Will`);
    }
    const isDualFruitActive = !globalFruitsOff && (!card.debuff || armamentActive) && getCardFruits(card).length >= 2;
    if (isDualFruitActive) {
      will += 1;
      breakdown.push(`Anomaly (2 Fruits): +15 PWR, +1 Will`);
    }

    for (let proc = 0; proc < procs; proc++) {
      let baseCardPwr = rankPower(card.effectiveRank) + (card.bonusPower || 0);
      if (isDualFruitActive && proc === 0) baseCardPwr += 15;
      if (hasFruit('magnet_magnet')) {
        const sameSuitKept = keptSuitCounts.get(card.effectiveSuit) || 0;
        if (sameSuitKept > 0) baseCardPwr += sameSuitKept * 4;
      }
      if (bossRuleActive && bossRule?.id === 'alvida_rule' && card.effectiveRank % 2 === 1) {
        baseCardPwr = Math.max(1, baseCardPwr - 2);
      }
      if (arlongRuleActive && card.effectiveSuit === 'berries') {
        baseCardPwr = 0;
        if (proc === 0) breakdown.push(`${card.effectiveRank}♦ (Arlong: 0 PWR)`);
      }
      let cardPwrAdditions = 1;
      const crewTriggers = [];

      if (card.effectiveSuit === 'blades') {
        if (proc === 0) scoringBladeCount += 1;
      } else if (card.effectiveSuit === 'hearts') {
        if (proc === 0) scoringHeartCount += 1;
      } else if (card.effectiveSuit === 'fists') {
        if (proc === 0) scoringRumbleCount += 1;
      }
      if (proc === 0 && card.effectiveRank >= 9) scoringHighCount += 1;

      if (!anyBoundInAttack) {
        for (let s = 0; s < crew.length; s++) {
          if (silencedSlots.has(s)) continue;
          const member = crew[s];
          if (member.id === 'zoro' && card.effectiveSuit === 'blades') {
            const addW = member.awakened ? 4 : 2;
            if (member.awakened) cardPwrAdditions = 2;
            will += addW;
            zoroWillAdded += addW;
            crewTriggers.push({ slotIdx: s, willAdded: addW, coinsAdded: 0, label: `+${addW} Will` });
            const prev = crewSlotEffects.get(s) || { will: 0, coins: 0 };
            prev.will += addW;
            crewSlotEffects.set(s, prev);
          } else if (member.id === 'ace' && card.effectiveSuit === 'hearts') {
            const addW = member.awakened ? 4 : 2;
            if (member.awakened) cardPwrAdditions = 2;
            will += addW;
            aceWillAdded += addW;
            crewTriggers.push({ slotIdx: s, willAdded: addW, coinsAdded: 0, label: `+${addW} Will` });
            const prev = crewSlotEffects.get(s) || { will: 0, coins: 0 };
            prev.will += addW;
            crewSlotEffects.set(s, prev);
          } else if (member.id === 'chopper' && card.effectiveSuit === 'fists' && isFullHull) {
            const addW = member.awakened ? 4 : 2;
            if (member.awakened) cardPwrAdditions = 2;
            will += addW;
            chopperWillAdded += addW;
            crewTriggers.push({ slotIdx: s, willAdded: addW, coinsAdded: 0, label: `+${addW} Will` });
            const prev = crewSlotEffects.get(s) || { will: 0, coins: 0 };
            prev.will += addW;
            crewSlotEffects.set(s, prev);
          } else if (member.id === 'mihawk' && card.effectiveRank >= 9) {
            const addW = member.awakened ? 3 : 2;
            will += addW;
            crewTriggers.push({ slotIdx: s, willAdded: addW, coinsAdded: 0, label: `+${addW} Will` });
            const prev = crewSlotEffects.get(s) || { will: 0, coins: 0, pwr: 0 };
            prev.will += addW;
            crewSlotEffects.set(s, prev);
          } else if (member.id === 'nami' && card.effectiveSuit === 'berries') {
            const addCoins = member.awakened ? 3 : 2;
            const coinStep = member.awakened ? 25 : 50;
            const addW = Math.floor(Math.min(250, Math.max(0, coins)) / coinStep);
            coinsEarned += addCoins;
            namiCoinsAdded += addCoins;
            const prev = crewSlotEffects.get(s) || { will: 0, coins: 0 };
            prev.coins += addCoins;
            if (addW > 0) {
              will += addW;
              namiWillAdded += addW;
              prev.will += addW;
            }
            crewTriggers.push({
              slotIdx: s,
              willAdded: addW,
              coinsAdded: addCoins,
              label: addW > 0 ? `+${addW} Will` : `+${addCoins}c`,
              coinLabel: `+${addCoins}c`,
            });
            crewSlotEffects.set(s, prev);
          }
        }
      }

      const totalCardPwr = baseCardPwr * cardPwrAdditions;
      power += totalCardPwr;
      cardSteps.push({ uid: card.uid, powerAdded: totalCardPwr, crewTriggers, isRetrigger: proc > 0, brookSlotIdx: proc > 0 ? brookIdx : -1 });

      if (proc === 0 && !isPreview && hasFruit('flame_flame')) {
        burnedCardUids.push(card.uid);
        const neighbor = effectiveCards[idx + 1] || effectiveCards[idx - 1];
        if (neighbor && neighbor.uid !== card.uid) {
          flameTransfers.push({ sourceUid: card.uid, targetUid: neighbor.uid, amount: baseCardPwr });
          breakdown.push(`Flame-Flame burns card → +${baseCardPwr} PWR to neighbor`);
        } else {
          breakdown.push(`Flame-Flame burns card`);
        }
      }
    }
  }

  if (zoroWillAdded > 0) breakdown.push(`Zoro: +${zoroWillAdded} Will`);
  if (aceWillAdded > 0) breakdown.push(`Ace: +${aceWillAdded} Will`);
  if (chopperWillAdded > 0) breakdown.push(`Chopper Overheal: +${chopperWillAdded} Will`);
  if (namiWillAdded > 0) breakdown.push(`Nami: +${namiWillAdded} Will`);
  if (namiCoinsAdded > 0) breakdown.push(`Nami: +${namiCoinsAdded} Coin${namiCoinsAdded > 1 ? 's' : ''}`);
  if (retriggerCount > 0) breakdown.push(`Brook: ${retriggerCount}× Retrigger`);

  const isAllBlue =
    activePlayedCards.length === 5 &&
    effectiveCards.every((c) => c.effectiveSuit === 'blades');

  const scoringSuitsSet = new Set(
    scoringIndices
      .filter((i) => !(effectiveCards[i].debuff === 'seastone_bind' && !armamentActive))
      .map((i) => effectiveCards[i].effectiveSuit)
  );
  const scoringSuitCount = scoringSuitsSet.size;

  // Flat Power/Will crewmates (Carrot, Bonney, Kuma, Rayleigh, Garp, Awakened Yamato)
  if (!anyBoundInAttack) {
    for (let s = 0; s < crew.length; s++) {
      if (silencedSlots.has(s)) continue;
      const member = crew[s];
      let addPwr = 0;
      let addW = 0;
      if (member.id === 'carrot' && maneuversUsedThisRound > 0) {
        addW = maneuversUsedThisRound * (member.awakened ? 2 : 1);
        addPwr = maneuversUsedThisRound * (member.awakened ? 12 : 8);
      } else if (member.id === 'bonney' && bossesDefeated > 0) {
        addW = member.awakened ? Math.min(5, Math.floor(bossesDefeated / 4)) : Math.min(4, Math.floor(bossesDefeated / 5));
        if (member.awakened) addPwr = bossesDefeated;
      } else if (member.id === 'kuma' && guardValue > 0) {
        addPwr = Math.floor(guardValue * (member.awakened ? 1 : 0.5));
        if (member.awakened) addW = Math.floor(guardValue / 15);
      } else if (member.id === 'rayleigh' && hakiTokens > 0) {
        addW = Math.min(6, hakiTokens) * (member.awakened ? 2 : 1);
      } else if (member.id === 'garp') {
        addPwr = member.awakened ? 60 : 30;
        if (bossRuleActive && !member.awakened) addW = 3;
      } else if (member.id === 'yamato' && member.awakened && (handType.id === 'ESCALATION' || handType.id === 'OVERDRIVE')) {
        addPwr = 30;
      }
      if (addPwr > 0 || addW > 0) {
        power += addPwr;
        will += addW;
        flatCrewSteps.push({ slotIdx: s, pwrAdded: addPwr, willAdded: addW });
        const prev = crewSlotEffects.get(s) || { will: 0, coins: 0, pwr: 0 };
        prev.will += addW;
        prev.pwr = (prev.pwr || 0) + addPwr;
        crewSlotEffects.set(s, prev);
        if (addPwr > 0) breakdown.push(`${member.name.split(' ').slice(-1)[0]}: +${addPwr} PWR`);
        if (addW > 0) breakdown.push(`${member.name.split(' ').slice(-1)[0]}: +${addW} Will`);
      }
    }
  }

  // Multiplicative Will crewmates trigger left to right (Slot 1 -> Slot 5)
  if (!anyBoundInAttack) {
    const isHancockHand = ['TRIAD', 'FULL_CREW', 'CORE', 'FIVE_OF_A_KIND'].includes(handType.id);
    const isYamatoHand = handType.id === 'ESCALATION' || handType.id === 'OVERDRIVE';
    for (let s = 0; s < crew.length; s++) {
      if (silencedSlots.has(s)) continue;
      const member = crew[s];
      let mult = 1;
      if (member.id === 'franky' && activePlayedCards.length === 5) {
        mult = member.awakened ? 2 : 1.5;
      } else if (member.id === 'jinbe' && guardBlocked) {
        mult = member.awakened ? 2 : 1.5;
      } else if (member.id === 'hancock' && isHancockHand) {
        mult = member.awakened ? 2.25 : 1.5;
      } else if (member.id === 'sanji' && member.awakened && isAllBlue) {
        mult = 2;
      } else if (member.id === 'yamato' && isYamatoHand) {
        mult = member.awakened ? 2.5 : 1.75;
      } else if (member.id === 'sabo' && scoringSuitCount >= 3) {
        mult = handType.id === 'ALL_HANDS' ? (member.awakened ? 2.5 : 1.75) : (member.awakened ? 2 : 1.5);
      } else if (member.id === 'mihawk' && activePlayedCards.length <= 3) {
        mult = member.awakened ? 2.25 : 1.5;
      } else if (member.id === 'garp' && member.awakened && bossRuleActive) {
        mult = 1.75;
      }
      if (mult > 1) {
        const prevWill = will;
        will = Math.round(will * mult * 10) / 10;
        const willGained = Math.round((will - prevWill) * 10) / 10;
        crewMultipliers.push({ slotIdx: s, mult, willGained, label: `×${mult} Will` });
        breakdown.push(`${member.name.split(' ').slice(-1)[0]}: ×${mult} Will`);
      }
    }
  }

  const crewContributions = [...crewSlotEffects.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([slotIdx, ef]) => {
      const parts = [];
      if (ef.pwr > 0) parts.push(`+${ef.pwr} PWR`);
      if (ef.will > 0) parts.push(`+${ef.will} Will`);
      if (ef.coins > 0) parts.push(`+${ef.coins}c`);
      return {
        slotIdx,
        pwr: ef.pwr || 0,
        will: ef.will,
        coins: ef.coins,
        label: parts.join(' · ') || '',
      };
    });

  // 3. Armament & Captain Power/Will bonuses
  if (armamentActive && armamentMode === 'power') {
    power += 50;
    breakdown.push(`Armament: +50 PWR`);
  }
  if (kidDamnedPunk && keptCards.length > 0) {
    power += keptCards.length * 6;
    breakdown.push(`Damned Punk: +${keptCards.length * 6} PWR`);
  }
  if (rogerDivine) {
    will += 3;
    breakdown.push(`Divine Departure: +3 Will`);
  }

  // 4. Press-Press, Gear 2nd & Gunko Will modifiers
  if (pressWillMult > 1) {
    will = Math.round(will * pressWillMult * 10) / 10;
  }
  if (luffyDoubleWill) {
    will = Math.round(will * 1.5 * 10) / 10;
    breakdown.push(`Gear 2nd: Will ×1.5`);
  }
  if (bossRuleActive && bossRule?.id === 'gunko_rule') {
    will = Math.max(0.5, Math.round(will * 0.75 * 10) / 10);
    breakdown.push(`Gunko: Will ×0.75`);
  }

  // 5. Multiply Power x Will
  let rawDamage = power * will;

  // 6. Boss damage modifiers & round down
  if (bossRuleActive && bossRule?.id === 'buggy_rule' && handType.rankOrder <= HAND_TYPES.MATCH.rankOrder) {
    rawDamage *= 0.7;
    breakdown.push(`Buggy: -30% DMG`);
  }
  if (bossRuleActive && bossRule?.id === 'krieg_rule') {
    rawDamage = Math.max(0, rawDamage - 50);
    breakdown.push(`Don Krieg: -50 DMG`);
  }
  if (bossRuleActive && bossRule?.id === 'blueno_rule' && power < 50) {
    rawDamage *= 0.6;
    breakdown.push(`Blueno: -40% DMG`);
  }
  if (bossRuleActive && bossRule?.id === 'cracker_rule' && attackNumber === 1) {
    rawDamage *= 0.5;
    breakdown.push(`Cracker: -50% DMG`);
  }
  if (bossRuleActive && bossRule?.id === 'katakuri_rule' && lastHandTypeId && lastHandTypeId === handType.id) {
    rawDamage *= 0.5;
    breakdown.push(`Katakuri: -50% DMG`);
  }
  if (bossRuleActive && bossRule?.id === 'gaban_rule' && activePlayedCards.length <= 2) {
    rawDamage *= 0.5;
    breakdown.push(`Gaban: -50% DMG`);
  }
  if (bossRuleActive && bossRule?.id === 'hody_rule' && attackNumber === 4) {
    rawDamage *= 1.15;
    breakdown.push(`Hody: +15% DMG`);
  }

  const damage = Math.floor(rawDamage);
  const isBladeAttack = scoringBladeCount >= 2;
  const scoringSet = new Set(scoringIndices);
  const scoredAllFourSuits = SUIT_ORDER.every((s) => scoringSuitsSet.has(s));

  return {
    handType,
    scoringIndices,
    scoringSet,
    effectiveCards,
    baseComboPower,
    baseComboWill,
    power,
    will,
    damage,
    cardSteps,
    coinsEarned,
    lieFailed,
    droppedLieUid,
    burnedCardUids,
    flameTransfers,
    strikeReduction,
    hormGrowthUids,
    mochiStickyUids,
    glintScoredUids,
    healScoredUids,
    azureDragonScored,
    pressWillMult,
    pressScoredUids,
    isBladeAttack,
    scoringHeartCount,
    scoringRumbleCount,
    scoringHighCount,
    scoringSuitCount,
    retriggerCount,
    scoredAllFourSuits,
    isAllBlue,
    globalFruitsOff,
    arlongRuleActive,
    moriaRuleActive,
    magellanRuleActive,
    silencedSlotIdx,
    silencedSlots: [...silencedSlots],
    bossRuleActive,
    anyBoundInAttack,
    crewContributions,
    flatCrewSteps,
    crewMultipliers,
    breakdown,
  };
}
