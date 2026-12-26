import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import {
  ARCS,
  CAPTAINS,
  CREW_CATALOG,
  DEVIL_FRUITS,
  HAND_TYPES,
  PORT_PRICES,
} from '../src/gameData.js';
import {
  computeGuard,
  createStandardDeck,
  getCardFruits,
  isBossRuleActiveForAttack,
  nextUid,
  resolveAttack,
  shuffle,
} from '../src/pokerEngine.js';

const STRATEGIES = [
  'balanced',
  'make_scene',
  'blades_allblue',
  'hearts_ace',
  'nami_hoarder',
  'casual',
];

const STRATEGY_CREW_PREF = {
  balanced: ['zoro', 'ace', 'brook', 'franky', 'jinbe', 'hancock', 'sanji', 'chopper', 'nami', 'robin', 'usopp'],
  make_scene: ['zoro', 'ace', 'hancock', 'franky', 'jinbe', 'brook', 'sanji', 'chopper', 'nami', 'robin', 'usopp'],
  blades_allblue: ['zoro', 'sanji', 'brook', 'franky', 'jinbe', 'hancock', 'chopper', 'robin', 'nami', 'ace', 'usopp'],
  hearts_ace: ['ace', 'hancock', 'brook', 'jinbe', 'franky', 'chopper', 'sanji', 'zoro', 'nami', 'robin', 'usopp'],
  nami_hoarder: ['nami', 'brook', 'franky', 'jinbe', 'hancock', 'zoro', 'ace', 'chopper', 'sanji', 'robin', 'usopp'],
  casual: ['chopper', 'sanji', 'zoro', 'nami', 'usopp', 'robin', 'franky', 'brook', 'jinbe', 'hancock', 'ace'],
};

const HARD_CONQUEROR_RULES = new Set([
  'gunko_rule', 'saturn_rule', 'lucci_awk_rule', 'kaido_rule',
  'katakuri_rule', 'doflamingo_rule', 'akainu_rule', 'foxy_rule',
  'cracker_rule', 'gaban_rule',
]);

function rollStrike(base) {
  return Math.max(1, base + Math.floor(Math.random() * 9) - 4);
}

function getSilencedSlots(bossRuleActive, rule, attackNum) {
  const set = new Set();
  if (!bossRuleActive || !rule) return set;
  if (rule.id === 'lucci_rule') set.add(attackNum - 1);
  else if (rule.id === 'lucci_awk_rule') {
    set.add(attackNum - 1);
    set.add(attackNum);
  }
  return set;
}

function advanceDream(run, crewId, amount = 1, silencedSet = new Set(), bossIdx = 0) {
  const idx = run.crew.findIndex((m) => m.id === crewId);
  if (idx < 0 || silencedSet.has(idx)) return;
  const m = run.crew[idx];
  if (m.awakened) return;
  m.progress = Math.min(m.dreamTarget, m.progress + amount);
  if (m.progress >= m.dreamTarget) {
    m.awakened = true;
    run.awakenLog[crewId] = bossIdx + 1;
  }
}

function getChopperGuard(crew, silencedSet) {
  const idx = crew.findIndex((m) => m.id === 'chopper');
  if (idx < 0 || silencedSet.has(idx)) return 0;
  return crew[idx].awakened ? 12 : 6;
}

function optimizeOpOpAndClone(hand, globalFruitsOff, armamentActive, strategy) {
  if (globalFruitsOff) return;
  const preferredSuit = strategy === 'blades_allblue' ? 'blades' : strategy === 'hearts_ace' ? 'hearts' : strategy === 'nami_hoarder' ? 'berries' : null;
  const suitCounts = new Map();
  const rankCounts = new Map();
  for (const c of hand) {
    suitCounts.set(c.suit, (suitCounts.get(c.suit) || 0) + 1);
    rankCounts.set(c.rank, (rankCounts.get(c.rank) || 0) + 1);
  }
  let topSuit = preferredSuit || 'blades';
  if (!preferredSuit) {
    let bestSC = -1;
    for (const [s, cnt] of suitCounts) {
      if (cnt > bestSC) { bestSC = cnt; topSuit = s; }
    }
  }
  let topRank = 10;
  let bestRC = -1;
  for (const [r, cnt] of rankCounts) {
    if (cnt > bestRC || (cnt === bestRC && r > topRank)) { bestRC = cnt; topRank = r; }
  }
  for (const c of hand) {
    if (c.debuff === 'seastone_bind' && !armamentActive) continue;
    const fruits = getCardFruits(c);
    if (fruits.includes('op_op')) c.chosenSuit = topSuit;
    if (fruits.includes('clone_clone')) c.chosenRank = topRank === c.rank ? null : topRank;
  }
}

function generateSmartCandidates(hand, maxSelect, mustIncludeSet) {
  const n = hand.length;
  const reqIdxs = [];
  if (mustIncludeSet && mustIncludeSet.size > 0) {
    for (let i = 0; i < n; i++) if (mustIncludeSet.has(hand[i].uid)) reqIdxs.push(i);
  }
  const seen = new Set();
  const out = [];
  const add = (idxs) => {
    const merged = reqIdxs.length ? [...new Set([...reqIdxs, ...idxs])] : idxs;
    if (merged.length === 0 || merged.length > maxSelect) return;
    merged.sort((a, b) => a - b);
    const key = merged.join(',');
    if (seen.has(key)) return;
    seen.add(key);
    out.push(merged);
  };

  const byRank = new Map();
  const bySuit = new Map();
  for (let i = 0; i < n; i++) {
    const r = hand[i].chosenRank || hand[i].rank;
    const s = hand[i].chosenSuit || hand[i].suit;
    if (!byRank.has(r)) byRank.set(r, []);
    byRank.get(r).push(i);
    if (!bySuit.has(s)) bySuit.set(s, []);
    bySuit.get(s).push(i);
  }

  const sortedByRank = [...Array(n).keys()].sort((a, b) => (hand[b].chosenRank || hand[b].rank) - (hand[a].chosenRank || hand[a].rank));
  if (sortedByRank[0] !== undefined) add([sortedByRank[0]]);
  if (reqIdxs.length > 0) add([]);

  const pairs = [];
  const trips = [];
  for (const [, idxs] of byRank) {
    if (idxs.length >= 2) { add(idxs.slice(0, 2)); pairs.push(idxs.slice(0, 2)); }
    if (idxs.length >= 3) { add(idxs.slice(0, 3)); trips.push(idxs.slice(0, 3)); }
    if (idxs.length >= 4) add(idxs.slice(0, 4));
  }
  for (let i = 0; i < pairs.length; i++) {
    for (let j = i + 1; j < pairs.length; j++) add([...pairs[i], ...pairs[j]]);
  }
  for (const tr of trips) {
    for (const pr of pairs) {
      if (!tr.some((x) => pr.includes(x))) add([...tr, ...pr]);
    }
  }

  if (maxSelect >= 5) {
    for (const [, idxs] of bySuit) {
      if (idxs.length >= 5) {
        add([...idxs].sort((a, b) => (hand[b].chosenRank || hand[b].rank) - (hand[a].chosenRank || hand[a].rank)).slice(0, 5));
      }
    }
    const uniqRanks = [...byRank.keys()].sort((a, b) => a - b);
    for (let i = 0; i + 4 < uniqRanks.length; i++) {
      if (uniqRanks[i + 4] - uniqRanks[i] <= 5) {
        add([0, 1, 2, 3, 4].map((k) => byRank.get(uniqRanks[i + k])[0]));
      }
    }
  }

  if (maxSelect >= 4 && bySuit.size === 4) {
    const ah = [];
    for (const [, idxs] of bySuit) {
      ah.push([...idxs].sort((a, b) => (hand[b].chosenRank || hand[b].rank) - (hand[a].chosenRank || hand[a].rank))[0]);
    }
    add(ah);
  }

  if (maxSelect >= 5 && n >= 5) {
    const baseLen = out.length;
    for (let k = 0; k < Math.min(baseLen, 3); k++) {
      if (out[k].length < 5) {
        const padded = [...out[k]];
        for (const i of sortedByRank) {
          if (padded.length === 5) break;
          if (!padded.includes(i)) padded.push(i);
        }
        add(padded);
      }
    }
  }

  return out;
}

function pickBestMove(run, c, bossRuleActive, effectiveStrike, maxSelect, globalFruitsOff) {
  const attackNum = c.maxAttacks + 1 - c.attacksLeft;
  const silencedSet = getSilencedSlots(bossRuleActive, c.enemy.rule, attackNum);
  const chopperBonus = getChopperGuard(run.crew, silencedSet);
  const mustInclude =
    bossRuleActive && (c.enemy.rule?.id === 'doflamingo_rule' || c.enemy.rule?.id === 'gunko_rule')
      ? new Set(c.markedUids)
      : null;

  optimizeOpOpAndClone(c.hand, globalFruitsOff, c.armamentActive, run.strategy);

  let subsets = generateSmartCandidates(c.hand, Math.min(maxSelect, c.hand.length), mustInclude);
  if (run.strategy === 'casual' && subsets.length > 6) subsets = subsets.slice(0, 6);
  else if (c._fastProbe && subsets.length > 8) subsets = subsets.slice(0, 8);

  let best = null;
  let bestScore = -Infinity;

  for (const idxs of subsets) {
    const selected = idxs.map((i) => c.hand[i]);
    const idxSet = new Set(idxs);
    const kept = [];
    for (let i = 0; i < c.hand.length; i++) if (!idxSet.has(i)) kept.push(c.hand[i]);

    const guardRes = computeGuard(kept, {
      armamentActive: c.armamentActive,
      armamentMode: c.armamentMode,
      arlongRuleActive: bossRuleActive && c.enemy.rule?.id === 'arlong_rule',
      moriaRuleActive: bossRuleActive && c.enemy.rule?.id === 'moria_rule',
      magellanRuleActive: bossRuleActive && c.enemy.rule?.id === 'magellan_rule',
      globalFruitsOff,
      chopperGuardBonus: chopperBonus,
    });

    const res = resolveAttack(selected, {
      crew: run.crew,
      handLevels: run.handLevels,
      isStormFight: false,
      bossRule: c.enemy.rule,
      attackNumber: attackNum,
      lastHandTypeId: c.lastHandTypeId,
      luffyDoubleWill: c.luffyDoubleWill,
      whitebeardQuake: c.whitebeardQuake,
      kidDamnedPunk: c.kidDamnedPunk,
      rogerDivine: c.rogerDivine,
      armamentActive: c.armamentActive,
      armamentMode: c.armamentMode,
      conquerorActive: c.conquerorActive,
      guardBlocked: guardRes.guard >= effectiveStrike,
      coins: run.coins,
      keptCards: kept,
      isPreview: true,
    });

    const adjStrike = Math.max(1, effectiveStrike - (res.strikeReduction || 0));
    const kills = res.damage >= c.resolve;
    const blocks = guardRes.guard >= adjStrike;

    let score = res.damage;
    if (kills) score += 1e7 + res.coinsEarned * 100;
    else if (!blocks) score -= run.hull <= 1 ? 5e6 : run.hull === 2 ? 25000 : 4000;
    if (run.strategy === 'blades_allblue' && res.isAllBlue) score += 800;
    if (run.strategy === 'nami_hoarder') score += res.coinsEarned * 40;

    if (score > bestScore) {
      bestScore = score;
      best = { selected, kept, res, guardRes, blocks, kills, adjStrike };
    }
  }
  return best;
}

function reorderCrewForLucci(crew, rule, attackNum) {
  if (!rule || (rule.id !== 'lucci_rule' && rule.id !== 'lucci_awk_rule')) return;
  if (crew.length <= 1) return;
  const priority = { robin: 0, usopp: 1, chopper: 2, sanji: 3, nami: 4, jinbe: 5, franky: 6, hancock: 7, brook: 8, zoro: 9, ace: 10 };
  const targetSlots = rule.id === 'lucci_awk_rule' ? [attackNum - 1, attackNum] : [attackNum - 1];
  for (const slot of targetSlots) {
    if (slot < 0 || slot >= crew.length) continue;
    let worstIdx = slot;
    let worstScore = priority[crew[slot].id] ?? 5;
    for (let i = 0; i < crew.length; i++) {
      if (targetSlots.includes(i)) continue;
      const sc = priority[crew[i].id] ?? 5;
      if (sc < worstScore) { worstScore = sc; worstIdx = i; }
    }
    if (worstIdx !== slot) [crew[slot], crew[worstIdx]] = [crew[worstIdx], crew[slot]];
  }
}

const ALL_FRUIT_IDS = Object.keys(DEVIL_FRUITS);
const ALL_HAND_IDS = Object.keys(HAND_TYPES);
const TOP_FRUITS = new Set(['tremor_tremor', 'mochi_mochi', 'clone_clone', 'op_op', 'press_press', 'barrier_barrier', 'ice_ice', 'horm_horm', 'gold_gold', 'glint_glint', 'magnet_magnet', 'azure_dragon', 'heal_heal', 'rumble_rumble']);
const TRAIN_PRIO = ['MONOCHROME', 'FULL_CREW', 'CORE', 'TRIAD', 'DOUBLE_MATCH', 'ESCALATION', 'MATCH', 'ALL_HANDS', 'OVERDRIVE', 'FIVE_OF_A_KIND', 'SOLO'];

function runPortShop(run, forcedCrewIds = null) {
  const owned = new Set(run.crew.map((m) => m.id));
  const candidates = Object.values(CREW_CATALOG).filter((m) => !owned.has(m.id) && run.bounty >= m.minBounty);
  const tavern = shuffle(candidates).slice(0, 2);
  const stockFruits = shuffle(ALL_FRUIT_IDS).slice(0, 2);
  const trainingOffers = shuffle(ALL_HAND_IDS).slice(0, 3);

  const reserveCoins = run.strategy === 'nami_hoarder' && run.crew.some((m) => m.id === 'nami') ? 250 : 0;
  const spendable = () => Math.max(0, run.coins - reserveCoins);

  while (run.hull < run.maxHull && run.coins >= PORT_PRICES.repairHull && (run.hull <= 3 || spendable() >= PORT_PRICES.repairHull)) {
    run.coins -= PORT_PRICES.repairHull;
    run.hull += 1;
  }
  if (!run.maxHullUpgraded && spendable() >= PORT_PRICES.maxHull) {
    run.coins -= PORT_PRICES.maxHull;
    run.maxHullUpgraded = true;
    run.maxHull = 6;
    run.hull = Math.min(6, run.hull + 1);
  }
  if (!forcedCrewIds && run.crew.length < 5) {
    const pref = STRATEGY_CREW_PREF[run.strategy] || STRATEGY_CREW_PREF.balanced;
    tavern.sort((a, b) => pref.indexOf(a.id) - pref.indexOf(b.id));
    for (const m of tavern) {
      if (run.crew.length < 5 && run.coins >= PORT_PRICES.crew && (run.crew.length < 3 || spendable() >= PORT_PRICES.crew)) {
        run.coins -= PORT_PRICES.crew;
        run.crew.push({ ...m, progress: 0, awakened: false });
      }
    }
  }
  if (run.crew.some((m) => m.id === 'robin') && run.poneglyphs < 3 && spendable() >= 15) {
    run.coins -= 15;
    run.poneglyphs += 1;
    advanceDream(run, 'robin', 1, new Set(), run.arcIndex);
  }
  const maxFruitsPerCard = run.captainId === 'blackbeard' ? 2 : 1;
  for (const fId of stockFruits) {
    if (spendable() < PORT_PRICES.fruit) break;
    if (!TOP_FRUITS.has(fId) && fId !== 'chop_chop') continue;
    const eligible = run.deck
      .filter((d) => getCardFruits(d).length < maxFruitsPerCard && !getCardFruits(d).includes(fId))
      .sort((a, b) => (b.rank + (b.bonusPower || 0)) - (a.rank + (a.bonusPower || 0)));
    if (eligible.length === 0) continue;
    run.coins -= PORT_PRICES.fruit;
    run.fruitsBought += 1;
    const target = eligible[0];
    if (fId === 'chop_chop' && target.rank >= 6) {
      const half = Math.max(3, Math.floor(target.rank / 2));
      const idx = run.deck.findIndex((d) => d.uid === target.uid);
      if (idx >= 0) {
        run.deck.splice(idx, 1,
          { ...target, uid: nextUid('chop'), rank: half, devilFruit: null, devilFruits: [] },
          { ...target, uid: nextUid('chop'), rank: half, devilFruit: null, devilFruits: [] }
        );
      }
    } else {
      const cur = getCardFruits(target);
      target.devilFruits = [...cur, fId];
      target.devilFruit = target.devilFruits[0];
    }
  }
  trainingOffers.sort((a, b) => TRAIN_PRIO.indexOf(a) - TRAIN_PRIO.indexOf(b));
  for (const hId of trainingOffers) {
    const lv = run.handLevels[hId] || 0;
    const cost = PORT_PRICES.training + lv * PORT_PRICES.trainingStep;
    if (spendable() >= cost) {
      run.coins -= cost;
      run.handLevels[hId] = lv + 1;
      run.trainingsBought += 1;
    }
  }
}

function simulateRun({ captainId, starterCrewId, strategy, forcedCrewIds = null }) {
  const deck = createStandardDeck();
  const crew = forcedCrewIds
    ? forcedCrewIds.map((id) => ({ ...CREW_CATALOG[id], progress: 0, awakened: false }))
    : [{ ...CREW_CATALOG[starterCrewId], progress: 0, awakened: false }];

  const run = {
    captainId, strategy, arcIndex: 0, bounty: 0, coins: 35, hakiTokens: 1,
    hull: 5, maxHull: 5, maxHullUpgraded: false, poneglyphs: 0, handLevels: {},
    deck, crew, fruitsBought: 0, trainingsBought: 0, awakenLog: {}, bossStats: [], snapshots: {},
  };

  for (let arcIdx = 0; arcIdx < ARCS.length; arcIdx++) {
    run.arcIndex = arcIdx;
    const boss = ARCS[arcIdx].boss;
    const makeScene = strategy === 'make_scene' ? run.hull >= 3 : strategy === 'casual' ? false : run.hull >= 4 && arcIdx >= 1 && arcIdx <= 18;
    const maxResolve = makeScene ? Math.round(boss.resolve * 1.25) : boss.resolve;
    const baseStrike = makeScene ? boss.strike + 4 : boss.strike;
    const maxAttacks = boss.attacks || 4;
    const globalFruitsOffStart = Boolean(boss.rule?.id === 'saturn_rule');

    const drawPile = shuffle(run.deck.map((d) => ({ ...d, debuff: null, chosenSuit: null, chosenRank: null })));
    const initHandSize = boss.rule?.id === 'caesar_rule' ? 7 : 8;
    const hand = [];
    if (!globalFruitsOffStart) {
      for (let i = drawPile.length - 1; i >= 0 && hand.length < initHandSize; i--) {
        if (getCardFruits(drawPile[i]).includes('glint_glint')) hand.push(drawPile.splice(i, 1)[0]);
      }
    }
    while (hand.length < initHandSize && drawPile.length > 0) hand.push(drawPile.shift());

    const openBinds = (boss.bindCount || 0) + (boss.rule?.id === 'mr3_rule' ? 1 : 0);
    if (openBinds > 0) {
      const cand = shuffle(hand);
      for (let i = 0; i < Math.min(openBinds, cand.length); i++) cand[i].debuff = 'seastone_bind';
    }

    const c = {
      enemy: { ...boss, resolve: maxResolve, baseStrike },
      resolve: maxResolve, maxResolve, currentStrike: rollStrike(baseStrike),
      maxAttacks, attacksLeft: maxAttacks, maneuversLeft: boss.rule?.id === 'kuro_rule' ? 1 : 2,
      drawPile, hand, discardPile: [], markedUids: [], lastHandTypeId: null,
      wapolAte: false, bellamyBonusStrike: 0, glintUsedUids: [], healFruitUsedUids: [],
      captainUsed: false, luffyDoubleWill: false, whitebeardQuake: false, kidDamnedPunk: false, rogerDivine: false,
      armamentActive: false, armamentMode: 'guard', conquerorActive: false, wasHitByStrike: false,
      damageDealtInFight: 0, bountyMult: makeScene ? 2 : 1, coinMult: makeScene ? 2 : 1, rewardCoins: boss.rewardCoins || 20,
    };

    const drawUp = (attackNum) => {
      const rAct = isBossRuleActiveForAttack(c.enemy.rule, attackNum, run.crew, c.conquerorActive);
      const lim = rAct && c.enemy.rule?.id === 'caesar_rule' ? 7 : 8;
      while (c.hand.length < lim) {
        if (c.drawPile.length === 0) {
          if (c.discardPile.length === 0) break;
          c.drawPile = shuffle(c.discardPile);
          c.discardPile = [];
        }
        c.hand.push(c.drawPile.shift());
      }
    };

    const applyMarks = (attackNum) => {
      const rId = c.enemy.rule?.id;
      if (rId !== 'doflamingo_rule' && rId !== 'gunko_rule') return;
      const rAct = isBossRuleActiveForAttack(c.enemy.rule, attackNum, run.crew, c.conquerorActive);
      if (!rAct) { c.markedUids = []; return; }
      c.markedUids = shuffle(c.hand).slice(0, rId === 'gunko_rule' ? 1 : 2).map((x) => x.uid);
    };

    let wonBoss = false;
    let deathReason = null;
    let attacksUsed = 0;

    while (c.attacksLeft > 0 && run.hull > 0 && c.resolve > 0) {
      const attackNum = c.maxAttacks + 1 - c.attacksLeft;
      applyMarks(attackNum);
      if (strategy !== 'casual') reorderCrewForLucci(run.crew, c.enemy.rule, attackNum);

      let bossRuleActive = isBossRuleActiveForAttack(c.enemy.rule, attackNum, run.crew, c.conquerorActive);
      if (bossRuleActive && !c.captainUsed && captainId === 'shanks') {
        c.captainUsed = true; c.conquerorActive = true; run.hakiTokens += 1; bossRuleActive = false; applyMarks(attackNum);
      } else if (bossRuleActive && run.hakiTokens >= 3 && HARD_CONQUEROR_RULES.has(c.enemy.rule?.id)) {
        run.hakiTokens -= 3; c.conquerorActive = true; bossRuleActive = false; applyMarks(attackNum);
      }

      const globalFruitsOff = Boolean(bossRuleActive && c.enemy.rule?.id === 'saturn_rule');
      const effectiveStrike = Math.max(1, c.currentStrike + (c.bellamyBonusStrike || 0) + (bossRuleActive && c.enemy.rule?.id === 'hody_rule' && (attackNum === 3 || attackNum === 4) ? 5 : 0));
      const maxSelect = bossRuleActive && c.enemy.rule?.id === 'foxy_rule' ? 4 : 5;

      if (!c.captainUsed && captainId === 'buggy' && c.hand.length > 0) {
        [...c.hand].sort((a, b) => b.rank - a.rank)[0].buggyDoubled = true;
        c.captainUsed = true;
      }

      const isAkainu = bossRuleActive && c.enemy.rule?.id === 'akainu_rule';
      while (c.maneuversLeft > 0 && (!isAkainu || c.hand.every((x) => x.rank < 7))) {
        c._fastProbe = true;
        const probe = pickBestMove(run, c, bossRuleActive, effectiveStrike, maxSelect, globalFruitsOff);
        c._fastProbe = false;
        if (probe && (probe.kills || (probe.blocks && probe.res.handType.rankOrder >= 7))) break;
        const markedSet = new Set(c.markedUids);
        const keepSet = new Set((probe?.selected || []).map((x) => x.uid));
        const redrawCandidates = c.hand.filter((x) => !markedSet.has(x.uid) && !keepSet.has(x.uid)).sort((a, b) => a.rank - b.rank).slice(0, 4);
        if (redrawCandidates.length === 0) break;
        const rSet = new Set(redrawCandidates.map((x) => x.uid));
        if (!globalFruitsOff) {
          for (const d of redrawCandidates) {
            if (getCardFruits(d).includes('rumble_rumble') && !d.debuff) {
              d.bonusPower = (d.bonusPower || 0) + 3;
              const dk = run.deck.find((x) => x.uid === d.uid);
              if (dk) dk.bonusPower = (dk.bonusPower || 0) + 3;
            }
          }
        }
        if (isAkainu) run.deck = run.deck.filter((d) => !rSet.has(d.uid));
        else c.discardPile.push(...redrawCandidates);
        c.hand = c.hand.filter((x) => !rSet.has(x.uid));
        c.maneuversLeft -= 1;
        drawUp(attackNum);
      }

      if (!c.captainUsed && captainId === 'law' && c.drawPile.length > 0 && c.hand.length > 0) {
        const lowCard = [...c.hand].sort((a, b) => a.rank - b.rank)[0];
        let bestDeckIdx = 0;
        for (let i = 1; i < c.drawPile.length; i++) {
          if (c.drawPile[i].rank + (c.drawPile[i].bonusPower || 0) > c.drawPile[bestDeckIdx].rank + (c.drawPile[bestDeckIdx].bonusPower || 0)) bestDeckIdx = i;
        }
        const hIdx = c.hand.findIndex((x) => x.uid === lowCard.uid);
        if (hIdx >= 0) {
          const drawn = c.drawPile[bestDeckIdx];
          c.drawPile[bestDeckIdx] = lowCard;
          c.hand[hIdx] = drawn;
          c.markedUids = c.markedUids.filter((id) => id !== lowCard.uid);
          c.captainUsed = true;
        }
      }

      if (!c.captainUsed && (c.attacksLeft <= 2 || c.resolve <= 2000)) {
        if (captainId === 'luffy') { c.luffyDoubleWill = true; c.captainUsed = true; }
        else if (captainId === 'whitebeard') { c.whitebeardQuake = true; c.captainUsed = true; }
        else if (captainId === 'kid') { c.kidDamnedPunk = true; c.captainUsed = true; }
        else if (captainId === 'roger') { c.rogerDivine = true; c.captainUsed = true; }
      }

      let move = pickBestMove(run, c, bossRuleActive, effectiveStrike, maxSelect, globalFruitsOff);
      if (!move) { c.attacksLeft = 0; break; }

      if (!move.kills && !move.blocks && run.hakiTokens >= 1 && (run.hull <= 2 || move.res.anyBoundInAttack)) {
        run.hakiTokens -= 1; c.armamentActive = true; c.armamentMode = 'guard';
        move = pickBestMove(run, c, bossRuleActive, effectiveStrike, maxSelect, globalFruitsOff) || move;
      }

      const res = resolveAttack(move.selected, {
        crew: run.crew, handLevels: run.handLevels, isStormFight: false, bossRule: c.enemy.rule,
        attackNumber: attackNum, lastHandTypeId: c.lastHandTypeId, luffyDoubleWill: c.luffyDoubleWill,
        whitebeardQuake: c.whitebeardQuake, kidDamnedPunk: c.kidDamnedPunk, rogerDivine: c.rogerDivine,
        armamentActive: c.armamentActive, armamentMode: c.armamentMode, conquerorActive: c.conquerorActive,
        guardBlocked: move.blocks, coins: run.coins, keptCards: move.kept, isPreview: false,
      });

      attacksUsed += 1; c.lastHandTypeId = res.handType.id; c.attacksLeft -= 1;
      c.damageDealtInFight += res.damage; run.coins = Math.max(0, run.coins + res.coinsEarned);
      c.resolve = Math.max(0, c.resolve - res.damage);

      const silSet = new Set(res.silencedSlots || []);
      if (res.isAllBlue) advanceDream(run, 'sanji', 1, silSet, arcIdx);
      if (res.coinsEarned > 0) advanceDream(run, 'nami', res.coinsEarned, silSet, arcIdx);
      if (move.selected.length === 5) advanceDream(run, 'franky', 1, silSet, arcIdx);
      if (res.retriggerCount > 0) advanceDream(run, 'brook', res.retriggerCount, silSet, arcIdx);
      if (res.scoringHeartCount > 0) advanceDream(run, 'ace', res.scoringHeartCount, silSet, arcIdx);
      if (['TRIAD', 'FULL_CREW', 'CORE', 'FIVE_OF_A_KIND'].includes(res.handType.id)) advanceDream(run, 'hancock', 1, silSet, arcIdx);

      for (const tr of res.flameTransfers) {
        const ht = c.hand.find((x) => x.uid === tr.targetUid);
        const dt = run.deck.find((x) => x.uid === tr.targetUid);
        if (ht) ht.bonusPower += tr.amount;
        if (dt) dt.bonusPower += tr.amount;
      }
      for (const hUid of res.hormGrowthUids || []) {
        const hc = c.hand.find((x) => x.uid === hUid);
        const dc = run.deck.find((x) => x.uid === hUid);
        if (hc) hc.bonusPower += 2;
        if (dc) dc.bonusPower += 2;
      }
      let glintBonus = 0;
      for (const gUid of res.glintScoredUids || []) {
        if (!c.glintUsedUids.includes(gUid)) { c.glintUsedUids.push(gUid); glintBonus += 1; }
      }
      for (const hlUid of res.healScoredUids || []) {
        if (!c.healFruitUsedUids.includes(hlUid)) { c.healFruitUsedUids.push(hlUid); if (run.hull < run.maxHull) run.hull += 1; }
      }
      for (const bUid of res.burnedCardUids) run.deck = run.deck.filter((x) => x.uid !== bUid);

      const playedSet = new Set(move.selected.map((x) => x.uid));
      const burnedSet = new Set(res.burnedCardUids);
      const stickySet = new Set(res.mochiStickyUids || []);
      c.discardPile.push(...c.hand.filter((x) => playedSet.has(x.uid) && !burnedSet.has(x.uid) && !stickySet.has(x.uid)));
      c.hand = c.hand.filter((x) => !playedSet.has(x.uid) || (stickySet.has(x.uid) && !burnedSet.has(x.uid)));

      let crocDrain = false;
      if (res.bossRuleActive && c.enemy.rule?.id === 'crocodile_rule') {
        if (!move.selected.some((x) => x.suit === 'hearts' || x.chosenSuit === 'hearts')) crocDrain = true;
      }

      if (c.resolve <= 0) {
        wonBoss = true;
        if (c.attacksLeft === 0) advanceDream(run, 'usopp', 1, silSet, arcIdx);
        if (res.isBladeAttack) advanceDream(run, 'zoro', 1, silSet, arcIdx);
        if (res.azureDragonScored) run.hakiTokens += 1;
        const ch = run.crew.find((m) => m.id === 'chopper');
        if (ch && (ch.awakened || c.wasHitByStrike) && run.hull < run.maxHull) run.hull += 1;
        const sj = run.crew.find((m) => m.id === 'sanji');
        if (sj && move.selected.length > 0) {
          const picks = shuffle(move.selected).slice(0, sj.awakened ? 2 : 1);
          const gain = sj.awakened ? 10 : 5;
          for (const p of picks) { const dk = run.deck.find((d) => d.uid === p.uid); if (dk) dk.bonusPower += gain; }
        }
        break;
      }

      if (res.bossRuleActive && c.enemy.rule?.id === 'kaido_rule') c.resolve = Math.min(c.maxResolve, c.resolve + Math.floor(c.maxResolve * 0.1));
      if (res.bossRuleActive && c.enemy.rule?.id === 'wapol_rule' && attackNum === 2 && !c.wapolAte && c.hand.length > 0) {
        c.wapolAte = true;
        const edible = c.hand.filter((x) => !(getCardFruits(x).includes('barrier_barrier') && !globalFruitsOff && (!x.debuff || c.armamentActive)));
        if (edible.length > 0) { edible.sort((a, b) => b.rank - a.rank); c.hand = c.hand.filter((x) => x.uid !== edible[0].uid); }
      }
      if (res.bossRuleActive && c.enemy.rule?.id === 'enel_rule' && c.hand.length > 0) {
        const vuln = c.hand.filter((x) => !(getCardFruits(x).includes('barrier_barrier') && !globalFruitsOff && (!x.debuff || c.armamentActive)));
        if (vuln.length > 0) { const lost = vuln[Math.floor(Math.random() * vuln.length)]; c.hand = c.hand.filter((x) => x.uid !== lost.uid); }
      }

      const finalStrike = Math.max(1, effectiveStrike - (res.strikeReduction || 0));
      const gRes = computeGuard(c.hand, {
        armamentActive: c.armamentActive, armamentMode: c.armamentMode, arlongRuleActive: res.arlongRuleActive,
        moriaRuleActive: res.bossRuleActive && c.enemy.rule?.id === 'moria_rule',
        magellanRuleActive: res.bossRuleActive && c.enemy.rule?.id === 'magellan_rule',
        globalFruitsOff, chopperGuardBonus: getChopperGuard(run.crew, silSet),
      });

      if (gRes.guard >= finalStrike) {
        advanceDream(run, 'jinbe', 1, silSet, arcIdx);
        advanceDream(run, 'chopper', 1, silSet, arcIdx);
        const zIdx = run.crew.findIndex((m) => m.id === 'zoro');
        if (zIdx >= 0 && !silSet.has(zIdx) && gRes.keptBlades > 0) {
          const cDmg = Math.floor(res.damage * 0.1 * gRes.keptBlades);
          c.resolve = Math.max(0, c.resolve - cDmg); c.damageDealtInFight += cDmg;
          if (c.resolve <= 0) {
            wonBoss = true;
            if (res.azureDragonScored) run.hakiTokens += 1;
            const ch = run.crew.find((m) => m.id === 'chopper');
            if (ch && (ch.awakened || c.wasHitByStrike) && run.hull < run.maxHull) run.hull += 1;
            const sj = run.crew.find((m) => m.id === 'sanji');
            if (sj && move.selected.length > 0) {
              const picks = shuffle(move.selected).slice(0, sj.awakened ? 2 : 1);
              const gain = sj.awakened ? 10 : 5;
              for (const p of picks) { const dk = run.deck.find((d) => d.uid === p.uid); if (dk) dk.bonusPower += gain; }
            }
            break;
          }
        }
      } else {
        run.hull -= 1; c.wasHitByStrike = true;
        if (run.hull <= 0) { deathReason = 'hull'; break; }
      }

      if (res.bossRuleActive && c.enemy.rule?.id === 'bellamy_rule') c.bellamyBonusStrike += 3;
      c.luffyDoubleWill = false; c.whitebeardQuake = false; c.kidDamnedPunk = false; c.rogerDivine = false;
      c.armamentActive = false; c.conquerorActive = false; c.maneuversLeft = (crocDrain ? 1 : 2) + glintBonus;
      if (c.attacksLeft <= 0) { deathReason = 'attacks'; break; }

      c.currentStrike = rollStrike(c.enemy.baseStrike);
      const nextAtk = c.maxAttacks + 1 - c.attacksLeft;
      drawUp(nextAtk);
      if (c.enemy.rule?.id === 'mr3_rule' && isBossRuleActiveForAttack(c.enemy.rule, nextAtk, run.crew, false)) {
        const unb = c.hand.filter((x) => !x.debuff);
        if (unb.length > 0) unb[Math.floor(Math.random() * unb.length)].debuff = 'seastone_bind';
      }
    }

    run.bossStats.push({ bossIdx: arcIdx, won: wonBoss, deathReason, attacksUsed, remainingResolve: c.resolve, maxResolve: c.maxResolve });
    if (!wonBoss) {
      return {
        wonRun: false, diedAtBoss: arcIdx + 1, deathReason: deathReason || 'attacks',
        bounty: run.bounty, crewIds: run.crew.map((m) => m.id), awakenLog: run.awakenLog, bossStats: run.bossStats,
      };
    }

    run.bounty += c.damageDealtInFight * c.bountyMult;
    run.coins += c.rewardCoins * c.coinMult;
    run.hakiTokens += 1;
    if (arcIdx < ARCS.length - 1) runPortShop(run, forcedCrewIds);
  }

  return {
    wonRun: true, diedAtBoss: null, deathReason: null,
    bounty: run.bounty, crewIds: run.crew.map((m) => m.id), awakenLog: run.awakenLog, bossStats: run.bossStats,
  };
}

// ============================================================================
// WORKER THREAD EXECUTION
// ============================================================================
if (!isMainThread) {
  const { organicJobs, compJobs } = workerData;
  const bossAgg = ARCS.map(() => ({ reached: 0, won: 0, diedHull: 0, diedAttacks: 0, totalAttacksWin: 0, totalRemPctLoss: 0 }));
  const byCaptain = {};
  const byStrategy = {};
  const byCrew = {};
  const dreamAwakenSum = {};
  const dreamAwakenCnt = {};
  let totalOrganic = 0;
  let totalOrganicWins = 0;

  for (const job of organicJobs) {
    for (let r = 0; r < job.runs; r++) {
      const res = simulateRun(job);
      totalOrganic += 1;
      if (res.wonRun) totalOrganicWins += 1;
      const maxBoss = res.wonRun ? 27 : res.diedAtBoss;

      byCaptain[job.captainId] = byCaptain[job.captainId] || { runs: 0, wins: 0, maxBossSum: 0, bountySum: 0 };
      byCaptain[job.captainId].runs += 1;
      if (res.wonRun) byCaptain[job.captainId].wins += 1;
      byCaptain[job.captainId].maxBossSum += maxBoss;
      byCaptain[job.captainId].bountySum += res.bounty;

      byStrategy[job.strategy] = byStrategy[job.strategy] || { runs: 0, wins: 0, maxBossSum: 0 };
      byStrategy[job.strategy].runs += 1;
      if (res.wonRun) byStrategy[job.strategy].wins += 1;
      byStrategy[job.strategy].maxBossSum += maxBoss;

      for (const cid of res.crewIds) {
        byCrew[cid] = byCrew[cid] || { runs: 0, wins: 0, maxBossSum: 0 };
        byCrew[cid].runs += 1;
        if (res.wonRun) byCrew[cid].wins += 1;
        byCrew[cid].maxBossSum += maxBoss;
      }
      for (const [cid, bNum] of Object.entries(res.awakenLog)) {
        dreamAwakenSum[cid] = (dreamAwakenSum[cid] || 0) + bNum;
        dreamAwakenCnt[cid] = (dreamAwakenCnt[cid] || 0) + 1;
      }
      for (const bs of res.bossStats) {
        const b = bossAgg[bs.bossIdx];
        b.reached += 1;
        if (bs.won) { b.won += 1; b.totalAttacksWin += bs.attacksUsed; }
        else {
          if (bs.deathReason === 'hull') b.diedHull += 1; else b.diedAttacks += 1;
          b.totalRemPctLoss += Math.round((bs.remainingResolve / bs.maxResolve) * 100);
        }
      }
    }
  }

  const compResults = [];
  const capIds = Object.keys(CAPTAINS);
  for (const job of compJobs) {
    let wins = 0; let bossSum = 0; let maxBoss = 0;
    for (let r = 0; r < job.runs; r++) {
      const res = simulateRun({
        captainId: capIds[r % capIds.length],
        starterCrewId: job.comp[0],
        strategy: 'balanced',
        forcedCrewIds: job.comp,
      });
      const reached = res.wonRun ? 27 : res.diedAtBoss;
      if (res.wonRun) wins += 1;
      bossSum += reached;
      if (reached > maxBoss) maxBoss = reached;
    }
    compResults.push({ comp: job.comp.join('+'), wins, runs: job.runs, bossSum, maxBoss });
  }

  parentPort.postMessage({ totalOrganic, totalOrganicWins, bossAgg, byCaptain, byStrategy, byCrew, dreamAwakenSum, dreamAwakenCnt, compResults });
} else {
  // ============================================================================
  // MAIN THREAD: FAN OUT ACROSS ALL CPU CORES
  // ============================================================================
  const t0 = Date.now();
  const TARGET_TOTAL = Number(process.argv[2]) || 100000;
  const numWorkers = Math.max(1, os.cpus().length);

  const captainIds = Object.keys(CAPTAINS);
  const starterIds = Object.values(CREW_CATALOG).filter((m) => m.starter).map((m) => m.id);
  const allCrewIds = Object.keys(CREW_CATALOG);
  const all5Comps = [];
  (function gen5(start, cur) {
    if (cur.length === 5) { all5Comps.push([...cur]); return; }
    for (let i = start; i < allCrewIds.length; i++) { cur.push(allCrewIds[i]); gen5(i + 1, cur); cur.pop(); }
  })(0, []);

  // Split ~85% organic matrix (288 combos) and ~15% exhaustive 462 5-crew comps
  const organicRunsPerCell = Math.max(1, Math.round((TARGET_TOTAL * 0.86) / (captainIds.length * starterIds.length * STRATEGIES.length)));
  const compRunsPerTeam = Math.max(1, Math.round((TARGET_TOTAL * 0.14) / all5Comps.length));

  const organicJobs = [];
  for (const captainId of captainIds) {
    for (const starterCrewId of starterIds) {
      for (const strategy of STRATEGIES) {
        organicJobs.push({ captainId, starterCrewId, strategy, runs: organicRunsPerCell });
      }
    }
  }
  const compJobs = all5Comps.map((comp) => ({ comp, runs: compRunsPerTeam }));

  const workerBuckets = Array.from({ length: numWorkers }, () => ({ organicJobs: [], compJobs: [] }));
  organicJobs.forEach((j, i) => workerBuckets[i % numWorkers].organicJobs.push(j));
  compJobs.forEach((j, i) => workerBuckets[i % numWorkers].compJobs.push(j));

  const thisFile = fileURLToPath(import.meta.url);
  const results = await Promise.all(
    workerBuckets.map(
      (bucket) =>
        new Promise((resolve, reject) => {
          const w = new Worker(thisFile, { workerData: bucket });
          w.on('message', resolve);
          w.on('error', reject);
        })
    )
  );

  // Aggregate all worker results
  let totalOrganic = 0; let totalOrganicWins = 0;
  const bossAgg = ARCS.map((a, i) => ({ num: i + 1, name: a.boss.name, resolve: a.boss.resolve, reached: 0, won: 0, diedHull: 0, diedAttacks: 0, totalAttacksWin: 0, totalRemPctLoss: 0 }));
  const byCaptain = {}; const byStrategy = {}; const byCrew = {};
  const dreamAwakenSum = {}; const dreamAwakenCnt = {};
  const compResults = [];

  for (const r of results) {
    totalOrganic += r.totalOrganic;
    totalOrganicWins += r.totalOrganicWins;
    r.bossAgg.forEach((b, i) => {
      bossAgg[i].reached += b.reached;
      bossAgg[i].won += b.won;
      bossAgg[i].diedHull += b.diedHull;
      bossAgg[i].diedAttacks += b.diedAttacks;
      bossAgg[i].totalAttacksWin += b.totalAttacksWin;
      bossAgg[i].totalRemPctLoss += b.totalRemPctLoss;
    });
    for (const [k, v] of Object.entries(r.byCaptain)) {
      byCaptain[k] = byCaptain[k] || { runs: 0, wins: 0, maxBossSum: 0, bountySum: 0 };
      byCaptain[k].runs += v.runs; byCaptain[k].wins += v.wins; byCaptain[k].maxBossSum += v.maxBossSum; byCaptain[k].bountySum += v.bountySum;
    }
    for (const [k, v] of Object.entries(r.byStrategy)) {
      byStrategy[k] = byStrategy[k] || { runs: 0, wins: 0, maxBossSum: 0 };
      byStrategy[k].runs += v.runs; byStrategy[k].wins += v.wins; byStrategy[k].maxBossSum += v.maxBossSum;
    }
    for (const [k, v] of Object.entries(r.byCrew)) {
      byCrew[k] = byCrew[k] || { runs: 0, wins: 0, maxBossSum: 0 };
      byCrew[k].runs += v.runs; byCrew[k].wins += v.wins; byCrew[k].maxBossSum += v.maxBossSum;
    }
    for (const [k, v] of Object.entries(r.dreamAwakenSum)) dreamAwakenSum[k] = (dreamAwakenSum[k] || 0) + v;
    for (const [k, v] of Object.entries(r.dreamAwakenCnt)) dreamAwakenCnt[k] = (dreamAwakenCnt[k] || 0) + v;
    compResults.push(...r.compResults);
  }

  compResults.forEach((c) => {
    c.winRate = +((c.wins / c.runs) * 100).toFixed(1);
    c.avgBoss = +(c.bossSum / c.runs).toFixed(2);
  });
  compResults.sort((a, b) => b.winRate - a.winRate || b.avgBoss - a.avgBoss);

  const totalComp = all5Comps.length * compRunsPerTeam;
  const totalAll = totalOrganic + totalComp;
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);

  console.log(`\n======================================================================`);
  console.log(`GRAND LINE GAMBLE — 100K BALANCE SIMULATION (${totalAll.toLocaleString()} runs on ${numWorkers} cores in ${elapsed}s)`);
  console.log(`Organic Matrix: ${totalOrganic.toLocaleString()} runs (8 Captains × 6 Starters × 6 Strategies × ${organicRunsPerCell})`);
  console.log(`Exhaustive 5-Crew Teams: ${all5Comps.length} unique C(11,5) comps × ${compRunsPerTeam} runs = ${totalComp.toLocaleString()}`);
  console.log(`Overall Organic Win Rate: ${((totalOrganicWins / totalOrganic) * 100).toFixed(3)}% (${totalOrganicWins}/${totalOrganic})`);
  console.log(`======================================================================\n`);

  console.log(`--- 1. BOSS-BY-BOSS MORTALITY TABLE (#1 Alvida -> #27 Gunko) ---`);
  console.log(`#   Boss                  Resolve   Reach%  Kill%   HullL   AtkL  AvgAtk  AvgRemHP%`);
  for (const b of bossAgg) {
    const reachPct = ((b.reached / totalOrganic) * 100).toFixed(2).padStart(6);
    const killPct = b.reached ? ((b.won / b.reached) * 100).toFixed(1).padStart(5) : '  0.0';
    const avgAtk = b.won ? (b.totalAttacksWin / b.won).toFixed(2) : '  - ';
    const losses = b.diedHull + b.diedAttacks;
    const avgRem = losses ? (b.totalRemPctLoss / losses).toFixed(0).padStart(4) + '%' : '   - ';
    console.log(
      `${String(b.num).padStart(2)}  ${b.name.padEnd(21)} ${String(b.resolve).padStart(7)}  ${reachPct}% ${killPct}%  ${String(b.diedHull).padStart(5)} ${String(b.diedAttacks).padStart(6)}    ${String(avgAtk).padStart(4)}     ${avgRem}`
    );
  }

  console.log(`\n--- 2. CAPTAIN BALANCE (8 Captains) ---`);
  for (const [id, d] of Object.entries(byCaptain).sort((a, b) => (b[1].wins / b[1].runs) - (a[1].wins / a[1].runs) || (b[1].maxBossSum / b[1].runs) - (a[1].maxBossSum / a[1].runs))) {
    console.log(`${id.padEnd(12)} Win: ${((d.wins / d.runs) * 100).toFixed(2).padStart(6)}% | Avg Boss: ${(d.maxBossSum / d.runs).toFixed(2).padStart(5)} | Avg Bounty: ${Math.round(d.bountySum / d.runs).toLocaleString()}`);
  }

  console.log(`\n--- 3. STRATEGY BALANCE (6 Playstyles) ---`);
  for (const [id, d] of Object.entries(byStrategy).sort((a, b) => (b[1].wins / b[1].runs) - (a[1].wins / a[1].runs) || (b[1].maxBossSum / b[1].runs) - (a[1].maxBossSum / a[1].runs))) {
    console.log(`${id.padEnd(16)} Win: ${((d.wins / d.runs) * 100).toFixed(2).padStart(6)}% | Avg Boss: ${(d.maxBossSum / d.runs).toFixed(2).padStart(5)}`);
  }

  console.log(`\n--- 4. CREWMATE PERFORMANCE & DREAM AWAKENING ---`);
  for (const [id, d] of Object.entries(byCrew).sort((a, b) => (b[1].maxBossSum / b[1].runs) - (a[1].maxBossSum / a[1].runs))) {
    const awkCnt = dreamAwakenCnt[id] || 0;
    const avgAwkBoss = awkCnt ? (dreamAwakenSum[id] / awkCnt).toFixed(1) : 'never';
    const awkRate = ((awkCnt / d.runs) * 100).toFixed(0);
    console.log(`${id.padEnd(10)} Runs: ${String(d.runs).padStart(6)} | Win: ${((d.wins / d.runs) * 100).toFixed(2).padStart(5)}% | AvgBoss: ${(d.maxBossSum / d.runs).toFixed(2).padStart(5)} | Awaken: ${awkRate.padStart(3)}% (avg Boss ${avgAwkBoss})`);
  }

  console.log(`\n--- 5. TOP 10 & BOTTOM 5 OF ALL 462 5-CREW COMBINATIONS ---`);
  console.log(`TOP 10:`);
  for (const c of compResults.slice(0, 10)) {
    console.log(`  ${c.comp.padEnd(42)} Win: ${String(c.winRate).padStart(5)}% | AvgBoss: ${String(c.avgBoss).padStart(5)} | MaxBoss: ${c.maxBoss}`);
  }
  console.log(`BOTTOM 5:`);
  for (const c of compResults.slice(-5)) {
    console.log(`  ${c.comp.padEnd(42)} Win: ${String(c.winRate).padStart(5)}% | AvgBoss: ${String(c.avgBoss).padStart(5)} | MaxBoss: ${c.maxBoss}`);
  }
}
