import {
  ARCS,
  CAPTAINS,
  CREW_CATALOG,
  DEBUFF_TYPES,
  DEVIL_FRUITS,
  HAND_TYPES,
  MAP_SPACE_TYPES,
  PORT_PRICES,
  STAKES,
  SUITS,
  SUIT_ORDER,
  rankLabel,
  rankPower,
} from './gameData.js?v=97';
import {
  computeGuard,
  createStandardDeck,
  evaluatePokerHand,
  getCardFruits,
  getUsoppLieFailChance,
  isBossRuleActiveForAttack,
  nextUid,
  resolveAttack,
  shuffle,
} from './pokerEngine.js?v=96';
import { audio } from './audioManager.js?v=56';
import {
  applyStaticTranslations,
  getLang,
  setLang,
  t,
  tCaptain,
  tCrew,
  tDebuff,
  tFruit,
  tHand,
  tRule,
  tStake,
  tSuitName,
} from './i18n.js?v=96';

const $ = (id) => document.getElementById(id);
const FRUIT_ICONS = {
  gum_gum: 'gesture',
  flame_flame: 'local_fire_department',
  chop_chop: 'content_cut',
  op_op: 'medical_services',
  clone_clone: 'content_copy',
  tremor_tremor: 'vibration',
  rumble_rumble: 'bolt',
  barrier_barrier: 'shield',
  gold_gold: 'payments',
  glint_glint: 'wb_sunny',
  mochi_mochi: 'bubble_chart',
  ice_ice: 'ac_unit',
  horm_horm: 'science',
  press_press: 'south',
  heal_heal: 'healing',
  magnet_magnet: 'attractions',
  azure_dragon: 'cyclone',
};
const SAVE_KEY = 'grand_line_gamble_save_v1';
const ANIM_SPEED_KEY = 'grand_line_gamble_anim_speed';
const BEST_BOUNTY_KEY = 'grand_line_gamble_best_bounty';
const RUN_HISTORY_KEY = 'grand_line_gamble_run_history_v1';
const STAKES_PROGRESS_KEY = 'grand_line_gamble_stakes_v1';
const TUTORIAL_DONE_KEY = 'grand_line_gamble_tutorial_done';
const PORT_TIP_DONE_KEY = 'grand_line_gamble_port_tip_done';
const UNLOCKED_CAPTAINS_KEY = 'grand_line_gamble_unlocks_v1';

function getStakesProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(STAKES_PROGRESS_KEY) || '{}');
    return {
      maxUnlockedTier: Math.max(1, Math.min(STAKES.length, Number(raw.maxUnlockedTier) || 1)),
      clearedIds: Array.isArray(raw.clearedIds) ? raw.clearedIds : [],
    };
  } catch {
    return { maxUnlockedTier: 1, clearedIds: [] };
  }
}

function recordStakeVictory(stakeId) {
  const stake = STAKES.find((s) => s.id === stakeId) || STAKES[0];
  const prog = getStakesProgress();
  if (!prog.clearedIds.includes(stake.id)) prog.clearedIds.push(stake.id);
  const nextTier = Math.min(STAKES.length, stake.tier + 1);
  const unlockedNew = nextTier > prog.maxUnlockedTier;
  prog.maxUnlockedTier = Math.max(prog.maxUnlockedTier, nextTier);
  try {
    localStorage.setItem(STAKES_PROGRESS_KEY, JSON.stringify(prog));
  } catch {}
  return unlockedNew ? STAKES.find((s) => s.tier === nextTier) : null;
}

function getActiveStake() {
  return STAKES.find((s) => s.id === state.stakeId) || STAKES[0];
}

function getMaxSelect(c, bossRuleActive) {
  const baseMax = getActiveStake().maxSelect || 5;
  return bossRuleActive && c?.enemy?.rule?.id === 'foxy_rule' ? Math.min(baseMax, 4) : baseMax;
}

function loadRunHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(RUN_HISTORY_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function recordRunHistory(won) {
  const stage = won ? ARCS.length : Math.min(ARCS.length, (state.arcIndex || 0) + 1);
  const bossObj = ARCS[Math.min(ARCS.length - 1, state.arcIndex || 0)]?.boss;
  const entry = {
    captainId: state.captainId || 'luffy',
    stakeId: state.stakeId || 'grand_line',
    stage,
    bossName: bossObj?.name || '',
    bounty: state.bounty || 0,
    won: Boolean(won),
    ts: Date.now(),
  };
  const history = loadRunHistory();
  history.unshift(entry);
  try {
    localStorage.setItem(RUN_HISTORY_KEY, JSON.stringify(history.slice(0, 100)));
  } catch {}
}

function renderRunLeaderboard() {
  const bestEl = $('lb-best-list');
  const recentEl = $('lb-recent-list');
  if (!bestEl || !recentEl) return;

  const history = loadRunHistory();
  const renderRow = (entry, rankBadgeHtml) => {
    const cap = CAPTAINS[entry.captainId] || CAPTAINS.luffy;
    const st = STAKES.find((s) => s.id === entry.stakeId) || STAKES[0];
    const stakePill = st.tier > 1 ? `<span class="font-mono text-[9px] font-bold px-1 py-0.5 rounded border ${st.badge} shrink-0">${st.short}</span>` : '';
    const stageText = entry.won
      ? `👑 ${t('lbCleared', { n: ARCS.length, total: ARCS.length })}`
      : t('lbStageBoss', { n: entry.stage, total: ARCS.length, boss: entry.bossName || `#${entry.stage}` });
    return `
      <div class="flex items-center justify-between gap-2 rounded-md bg-dark-surface-container border border-dark-outline-variant/60 px-2.5 py-1.5 text-xs">
        <div class="flex items-center gap-2 min-w-0">
          ${rankBadgeHtml}
          <img src="${cap.img}" alt="${cap.name}" class="w-6 h-6 rounded-sm object-cover object-top border border-gold/40 shrink-0">
          <div class="min-w-0">
            <div class="flex items-center gap-1 font-label text-[11px] text-dark-on-surface"><span class="truncate">${cap.name}</span>${stakePill}</div>
            <div class="font-mono text-[10px] ${entry.won ? 'text-gold' : 'text-dark-on-surface-variant'} truncate">${stageText}</div>
          </div>
        </div>
        <div class="font-mono text-[11px] font-bold text-on-gold-container tabular-nums shrink-0">${(entry.bounty || 0).toLocaleString()} ฿</div>
      </div>
    `;
  };

  if (history.length === 0) {
    const emptyHtml = `<div class="text-xs text-dark-outline py-2 text-center">${t('lbEmpty')}</div>`;
    bestEl.innerHTML = emptyHtml;
    recentEl.innerHTML = emptyHtml;
    return;
  }

  const top3 = [...history]
    .sort((a, b) => Number(b.won) - Number(a.won) || (b.stage || 0) - (a.stage || 0) || (b.bounty || 0) - (a.bounty || 0))
    .slice(0, 3);
  const rankColors = ['text-gold', 'text-dark-on-surface', 'text-amber-500'];
  bestEl.innerHTML = top3
    .map((entry, idx) => renderRow(entry, `<span class="font-mono text-[11px] font-bold ${rankColors[idx] || 'text-dark-outline'} w-5 text-center shrink-0">#${idx + 1}</span>`))
    .join('');

  const last3 = history.slice(0, 3);
  recentEl.innerHTML = last3
    .map((entry) =>
      renderRow(
        entry,
        `<span class="font-mono text-[9px] font-bold px-1.5 py-0.5 rounded ${entry.won ? 'bg-gold text-on-gold' : 'bg-dark-error-container text-dark-on-error-container'} shrink-0">${entry.won ? t('lbWinBadge') : t('lbKoBadge')}</span>`
      )
    )
    .join('');
}

function getUnlockedCaptains() {
  const unlocked = new Set(
    Object.values(CAPTAINS)
      .filter((c) => c.unlockedByDefault)
      .map((c) => c.id)
  );
  try {
    const raw = localStorage.getItem(UNLOCKED_CAPTAINS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) arr.forEach((id) => unlocked.add(id));
    }
  } catch {}
  return unlocked;
}

function isCaptainUnlocked(capId) {
  return getUnlockedCaptains().has(capId);
}

function unlockCaptain(capId) {
  if (!CAPTAINS[capId]) return false;
  const unlocked = getUnlockedCaptains();
  if (unlocked.has(capId)) return false;
  unlocked.add(capId);
  try {
    localStorage.setItem(UNLOCKED_CAPTAINS_KEY, JSON.stringify([...unlocked]));
  } catch {}
  const cap = CAPTAINS[capId];
  const msg = t('unlockedToast', { name: cap.name });
  addLog(msg);
  state.postFightNotes = state.postFightNotes || [];
  state.postFightNotes.push(msg);
  audio.play('finisher_ready', 1.0, 0.45);
  return true;
}

const ANIM_SPEED_STEPS = [0.5, 0.75, 1, 2, 3];
let animSpeed = (() => {
  try {
    const v = Number(localStorage.getItem(ANIM_SPEED_KEY));
    if (!Number.isNaN(v) && v >= 0.5 && v <= 3) return v;
  } catch {}
  return 1;
})();

function scaledMs(ms) {
  return Math.max(10, Math.round(ms / animSpeed));
}

const state = {
  phase: 'captain', // 'captain' | 'route' | 'combat' | 'port'
  captainId: 'luffy',
  stakeId: 'grand_line',
  arcIndex: 0,
  stepIndex: 0, // 0, 1, 2 -> then 3 = Boss
  shipCol: 2,   // 0..4 in the 5-column island grid
  visitedCols: [], // chosen column per cleared step in current arc
  bounty: 0,
  coins: 35,
  hakiTokens: 1,
  hull: 5,
  maxHull: 5,
  maxHullUpgraded: false,
  poneglyphs: 0,
  visitedSpaceTypes: new Set(),
  handSortMode: 'rank', // 'none' | 'rank' | 'suit'
  mobileTapMode: 'play', // 'play' | 'redraw' (for touchscreens)
  handLevels: {},
  deck: [],
  crew: [], // max 5
  fruits: [], // consumable Devil Fruit IDs
  arcMap: [], // array of 3 steps, each [spaceA, spaceB]
  portStock: null,
  postFightNotes: [],
  hakiSpentInRun: 0,
  fruitsFedInRun: 0,
  makeSceneWinsInRun: 0,
  combat: null,
  log: [],
};

function saveGameState() {
  if (state.phase === 'captain') return;
  if (state.combat?.animating) return;
  try {
    const payload = {
      ...state,
      visitedSpaceTypes: Array.from(state.visitedSpaceTypes || []),
      combat: state.combat ? { ...state.combat, animating: false, mode: null, activeFruitIdx: null } : null,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

function clearSavedGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}

function loadSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (!saved || (saved.phase !== 'combat' && saved.phase !== 'port')) return false;
    if (!Array.isArray(saved.deck) || !Array.isArray(saved.crew)) return false;

    Object.assign(state, saved);
    state.visitedSpaceTypes = new Set(saved.visitedSpaceTypes || []);
    // Refresh crew text & metadata from catalog so updated descriptions apply to resumed runs
    state.crew = state.crew
      .map((m) => (CREW_CATALOG[m.id] ? { ...CREW_CATALOG[m.id], progress: m.progress || 0, awakened: Boolean(m.awakened) } : m))
      .filter(Boolean);

    if (state.combat) {
      state.combat.animating = false;
      state.combat.mode = null;
      state.combat.activeFruitIdx = null;
    }

    if (state.phase === 'combat' && state.combat) {
      showView('combat');
      renderCombat();
      return true;
    }
    if (state.phase === 'port' && state.portStock) {
      showView('port');
      renderPortView();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function restartRun() {
  clearSavedGame();
  if ($('end-modal')) $('end-modal').hidden = true;
  if ($('boss-prep-modal')) $('boss-prep-modal').hidden = true;
  if ($('observation-modal')) $('observation-modal').hidden = true;
  if ($('usopp-lie-modal')) $('usopp-lie-modal').hidden = true;
  if ($('tutorial-overlay')) $('tutorial-overlay').hidden = true;
  if ($('settings-modal')) $('settings-modal').hidden = true;
  if ($('info-modal')) $('info-modal').hidden = true;
  $('crew-drawer-shell')?.removeAttribute('data-mobile-open');
  $('skills-drawer-shell')?.removeAttribute('data-mobile-open');
  renderCaptainSelection();
}

function addLog(msg) {
  state.log.unshift(msg);
  if (state.log.length > 80) state.log.pop();
}

function showView(name) {
  state.phase = name;
  $('captain-view').hidden = name !== 'captain';
  $('route-view').hidden = name !== 'route';
  $('combat-view').hidden = name !== 'combat';
  $('port-view').hidden = name !== 'port';
}

function getArcBoss(arcIndex) {
  const arc = ARCS[arcIndex];
  if (arcIndex === 0 && state.captainId === 'buggy' && arc.altBossForBuggy) {
    return arc.altBossForBuggy;
  }
  return arc.boss;
}

function bossNameOnly(arc) {
  return arc.id === 'east_blue' && state.captainId === 'buggy' && arc.altBossForBuggy
    ? arc.altBossForBuggy.name
    : arc.boss.name;
}

// ============================================================================
// CAPTAIN SELECTION
// ============================================================================

let setupCaptainId = 'luffy';
let setupStarterCrewId = 'zoro';
let setupStakeId = 'grand_line';

function renderCaptainSelection() {
  showView('captain');
  const unlocked = getUnlockedCaptains();
  const capGrid = $('captain-cards-grid');
  capGrid.innerHTML = '';

  Object.values(CAPTAINS).forEach((rawCap) => {
    const cap = tCaptain(rawCap);
    const isUnlocked = unlocked.has(cap.id);
    const selected = setupCaptainId === cap.id;
    const shortName = cap.name.split(' ').slice(-1)[0];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `relative text-left rounded-lg p-1.5 md:p-2.5 flex flex-col justify-between gap-1 md:gap-2 transition-all cursor-pointer border-2 ${
      selected
        ? isUnlocked
          ? 'bg-dark-surface-container-high border-gold ring-2 ring-gold/40 shadow-2xl'
          : 'bg-dark-surface-container-high border-dark-error/70 ring-2 ring-dark-error/30 shadow-xl'
        : isUnlocked
        ? 'bg-dark-surface-container-low border-dark-outline-variant hover:border-dark-secondary'
        : 'bg-dark-surface-container-lowest border-dark-outline-variant/50 opacity-70 hover:opacity-95'
    }`;
    card.innerHTML = `
      ${!isUnlocked ? '<span class="absolute top-1.5 right-1.5 z-10 inline-flex items-center justify-center w-5 h-5 rounded-full bg-dark-surface-container-lowest/90 border border-dark-outline-variant text-dark-error"><span class="material-symbols-outlined text-[13px]" aria-hidden="true">lock</span></span>' : ''}
      <div class="space-y-1 md:space-y-2">
        <div class="flex flex-col md:flex-row items-center gap-1 md:gap-2.5 text-center md:text-left">
          <img src="${cap.img}" alt="${cap.name}" class="w-12 h-14 md:w-12 md:h-14 rounded-md object-cover object-top border-2 ${!isUnlocked ? 'grayscale opacity-70 border-dark-outline-variant' : selected ? 'border-gold' : 'border-dark-outline-variant'} shrink-0">
          <div class="min-w-0">
            <span class="hidden md:block font-label text-[10px] uppercase tracking-wider truncate ${!isUnlocked ? 'text-dark-error' : selected ? 'text-gold' : 'text-dark-secondary'}">${cap.title}</span>
            <h2 class="font-headline text-[12px] md:text-title-md text-dark-on-surface truncate"><span class="md:hidden">${shortName}</span><span class="hidden md:inline">${cap.name}</span></h2>
            <span class="md:hidden font-label text-[9px] ${isUnlocked ? 'text-gold' : 'text-dark-error'} truncate block">${isUnlocked ? cap.activeName : '🔒'}</span>
          </div>
        </div>
        <div class="hidden md:block rounded-md bg-dark-surface-dim border border-dark-outline-variant p-2 text-[11px] leading-snug">
          ${isUnlocked
            ? `<div><strong class="text-gold">${cap.activeName}:</strong> <span class="text-dark-on-surface">${cap.activeDesc}</span></div>`
            : `<div class="text-dark-error"><strong>${t('unlockMissionLabel')}</strong> ${cap.unlockText || ''}</div><div class="text-dark-on-surface-variant mt-0.5"><strong class="text-gold">${cap.activeName}:</strong> ${cap.activeDesc}</div>`}
        </div>
      </div>
    `;
    card.addEventListener('click', () => {
      setupCaptainId = cap.id;
      audio.play('card_slot');
      renderCaptainSelection();
    });
    capGrid.appendChild(card);
  });

  const mobileCapDetail = $('mobile-captain-detail');
  if (mobileCapDetail) {
    const cap = tCaptain(CAPTAINS[setupCaptainId]);
    const isUnlocked = unlocked.has(cap.id);
    mobileCapDetail.innerHTML = isUnlocked
      ? `<div><strong class="text-gold">${cap.name} — ${cap.activeName}:</strong> <span class="text-dark-on-surface">${cap.activeDesc}</span></div>`
      : `<div class="text-dark-error"><strong>🔒 ${t('unlockMissionLabel')}</strong> ${cap.unlockText || ''}</div><div><strong class="text-gold">${cap.name} — ${cap.activeName}:</strong> <span class="text-dark-on-surface-variant">${cap.activeDesc}</span></div>`;
  }

  const crewGrid = $('starter-crew-grid');
  if (crewGrid) {
    crewGrid.innerHTML = '';
    const starters = Object.values(CREW_CATALOG).filter((m) => m.starter);
    if (!starters.some((m) => m.id === setupStarterCrewId)) {
      setupStarterCrewId = starters[0]?.id || 'zoro';
    }
    starters.forEach((rawM) => {
      const m = tCrew(rawM);
      const selected = setupStarterCrewId === m.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.dataset.tipCrewId = m.id;
      card.dataset.tipCrewProgress = '0';
      card.dataset.tipCrewAwakened = '0';
      card.className = `text-left rounded-md p-1.5 md:p-2.5 flex flex-col justify-between gap-1 md:gap-2 transition-all cursor-pointer border-2 ${
        selected
          ? 'bg-dark-surface-container-high border-dark-secondary ring-2 ring-dark-secondary/40 shadow-xl'
          : 'bg-dark-surface-container-low border-dark-outline-variant hover:border-gold/60'
      }`;
      card.innerHTML = `
        <div class="flex flex-col md:flex-row items-center gap-1 md:gap-2 text-center md:text-left">
          <img src="${m.img}" alt="${m.name}" class="w-10 h-11 rounded-sm object-cover object-top border ${selected ? 'border-dark-secondary' : 'border-dark-outline-variant'} shrink-0">
          <div class="min-w-0">
            <div class="font-title text-[12px] md:text-body-md font-bold text-dark-on-surface truncate">${m.name.split(' ').slice(-1)[0]}</div>
            <div class="hidden md:block font-label text-[10px] text-dark-tertiary">${m.role}</div>
          </div>
        </div>
        <div class="hidden md:block text-[11px] text-dark-on-surface-variant leading-snug line-clamp-3">${m.effectText}</div>
        <div class="hidden md:block text-[10px] text-gold leading-tight">${t('dreamLabel')} ${m.dreamText}</div>
      `;
      card.addEventListener('click', () => {
        setupStarterCrewId = m.id;
        audio.play('card_slot');
        renderCaptainSelection();
      });
      crewGrid.appendChild(card);
    });
  }

  const mobileCrewDetail = $('mobile-crew-detail');
  if (mobileCrewDetail) {
    const m = tCrew(CREW_CATALOG[setupStarterCrewId]);
    mobileCrewDetail.innerHTML = `
      <div><strong class="text-dark-secondary">${m.name} (${m.role}):</strong> <span class="text-dark-on-surface">${m.effectText}</span></div>
      <div class="text-gold"><strong>${t('dreamLabel')}</strong> ${m.dreamText}</div>
    `;
  }

  const selectedCap = tCaptain(CAPTAINS[setupCaptainId]);
  const capUnlocked = unlocked.has(setupCaptainId);
  const capShort = selectedCap.name.split(' ').slice(-1)[0];
  const crewShort = CREW_CATALOG[setupStarterCrewId].name.split(' ').slice(-1)[0];
  const label = $('start-run-label');
  if (label) {
    label.textContent = capUnlocked
      ? t('setSail', { cap: capShort, crew: crewShort })
      : t('lockedCaptainBtn', { mission: selectedCap.unlockText || '' });
  }
  // 3. Sea Tier (Stakes) selector
  const stakesGrid = $('stakes-grid');
  const stakeProg = getStakesProgress();
  const selStakeObj = STAKES.find((s) => s.id === setupStakeId) || STAKES[0];
  if (selStakeObj.tier > stakeProg.maxUnlockedTier) setupStakeId = 'grand_line';
  if (stakesGrid) {
    stakesGrid.innerHTML = '';
    STAKES.forEach((rawS) => {
      const s = tStake(rawS);
      const isUnlocked = s.tier <= stakeProg.maxUnlockedTier;
      const isCleared = stakeProg.clearedIds.includes(s.id);
      const isSelected = setupStakeId === s.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = [
        'rounded-lg p-2.5 text-left border-2 transition-all flex flex-col justify-between gap-1',
        !isUnlocked
          ? 'bg-dark-surface-container-low border-dark-outline-variant/50 opacity-55 cursor-not-allowed'
          : isSelected
          ? 'bg-dark-surface-container border-dark-primary ring-2 ring-dark-primary/40 shadow-lg cursor-pointer'
          : 'bg-dark-surface-container-low border-dark-outline-variant hover:border-dark-primary/60 cursor-pointer',
      ].join(' ');
      btn.innerHTML = `
        <div class="flex items-center justify-between gap-1">
          <span class="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border ${s.badge}">${s.short}</span>
          ${isCleared ? `<span class="font-label text-[10px] text-gold">👑 ${t('stakeClearedBadge')}</span>` : !isUnlocked ? `<span class="material-symbols-outlined text-[14px] text-dark-outline" aria-hidden="true">lock</span>` : ''}
        </div>
        <div class="font-title text-label-lg ${isUnlocked ? s.color : 'text-dark-on-surface-variant'} leading-tight">${s.name}</div>
        <div class="font-body text-[11px] text-dark-on-surface-variant leading-snug">${isUnlocked ? s.desc : t('stakeLockedHint', { n: s.tier - 1 })}</div>
      `;
      if (isUnlocked) {
        btn.addEventListener('click', () => {
          setupStakeId = s.id;
          audio.play('card_slot');
          renderCaptainSelection();
        });
      }
      stakesGrid.appendChild(btn);
    });
  }

  const startBtn = $('start-run-btn');
  if (startBtn) {
    startBtn.disabled = !capUnlocked;
    startBtn.onclick = () => {
      if (isCaptainUnlocked(setupCaptainId)) startRun(setupCaptainId, setupStarterCrewId, setupStakeId);
    };
  }
  renderRunLeaderboard();
}

function startRun(captainId, starterCrewId = 'zoro', stakeId = 'grand_line') {
  audio.ensureLoaded();
  audio.play('card_recruit');
  state.captainId = captainId;
  state.stakeId = stakeId || 'grand_line';
  state.arcIndex = 0;
  state.stepIndex = 0;
  state.shipCol = 2;
  state.visitedCols = [];
  state.bounty = 0;
  state.coins = 35;
  state.hakiTokens = 1;
  state.hull = 5;
  state.maxHull = 5;
  state.maxHullUpgraded = false;
  state.poneglyphs = 0;
  state.visitedSpaceTypes = new Set();
  state.handSortMode = 'rank';
  state.handLevels = {};
  state.hakiSpentInRun = 0;
  state.fruitsFedInRun = 0;
  state.makeSceneWinsInRun = 0;
  state.chopperHealCharge = 0;
  state.deck = createStandardDeck();
  const starter = CREW_CATALOG[starterCrewId] || CREW_CATALOG.zoro;
  state.crew = [{ ...starter, progress: 0, awakened: false }];
  state.fruits = ['gum_gum'];
  state.log = [`Set sail under Captain ${CAPTAINS[captainId].name} with ${starter.name} in slot 1!`];
  $('end-modal').hidden = true;
  $('boss-prep-modal').hidden = true;
  startBossFight(false);
}

// ============================================================================
// MAP & ARC PROGRESSION (3 Steps + Boss)
// ============================================================================

function generateArcMap() {
  const poolTypes = ['fight', 'storm', 'port', 'treasure'];
  if (state.bounty >= 1000) poolTypes.push('elite');

  const steps = [];
  for (let s = 0; s < 3; s++) {
    const row = [];
    for (let col = 0; col < 5; col++) {
      if (state.arcIndex === 0 && s === 0) {
        row.push('fight');
      } else {
        row.push(poolTypes[Math.floor(Math.random() * poolTypes.length)]);
      }
    }
    steps.push(row);
  }
  state.arcMap = steps;
}

function getClosestThreeCols(shipCol) {
  const cols = [0, 1, 2, 3, 4].sort((a, b) => Math.abs(a - shipCol) - Math.abs(b - shipCol) || a - b);
  return new Set(cols.slice(0, 3));
}

function enterRoutePhase() {
  if (state.hull <= 0) {
    endRun(false, 'Your ship hull reached 0!');
    return;
  }
  if (state.stepIndex >= 3) {
    openBossPrepModal();
    return;
  }
  showView('route');
  renderRouteView();
}

function renderRouteView() {
  const arc = ARCS[state.arcIndex];
  const cap = CAPTAINS[state.captainId];
  $('route-cap-img').src = cap.img;
  $('route-cap-name').textContent = cap.name;
  $('route-arc-label').textContent = `Arc ${state.arcIndex + 1} / ${ARCS.length} · ${arc.name}`;
  $('route-hull').textContent = state.hull;
  $('route-max-hull').textContent = state.maxHull;
  $('route-bounty').textContent = state.bounty.toLocaleString();
  $('route-coins').textContent = state.coins;
  $('route-haki').textContent = state.hakiTokens;
  $('route-poneglyphs').textContent = state.poneglyphs;

  const nami = state.crew.find((m) => m.id === 'nami');
  const robin = state.crew.find((m) => m.id === 'robin');
  const mapRevealed = Boolean(nami?.awakened);

  $('route-step-title').textContent = `Step ${state.stepIndex + 1} of 3 — Chart Your Path to ${bossNameOnly(arc)}`;
  $('route-map-status').textContent = mapRevealed
    ? 'Whole Voyage Revealed (Nami Awakened)'
    : `Ship at Col ${state.shipCol + 1} · 3 closest islands in range`;

  const choicesEl = $('route-choices');
  choicesEl.innerHTML = '';
  const reachableCols = getClosestThreeCols(state.shipCol);

  // Arc Boss Destination Row at the TOP (sailing bottom -> top)
  const boss = getArcBoss(state.arcIndex);
  const showRule = Boolean((robin && state.stepIndex >= 1) || mapRevealed);
  const bossRow = document.createElement('div');
  bossRow.className = 'rounded-md bg-dark-surface-container-high border border-dark-primary/50 p-3 flex flex-wrap items-center justify-between gap-3';
  bossRow.innerHTML = `
    <div class="flex items-center gap-3">
      <img src="${boss.img}" alt="${boss.name}" class="w-11 h-11 rounded-sm object-cover object-top border border-dark-primary">
      <div>
        <div class="text-[10px] font-mono uppercase text-dark-primary font-bold">STEP 4 · ARC BOSS</div>
        <div class="font-headline text-title-md text-dark-on-surface">${boss.name} <span class="text-xs font-normal text-dark-on-surface-variant">(${boss.title})</span></div>
        <div class="text-[11px] text-dark-on-surface-variant">${showRule ? `Rule: ${boss.rule.name} — ${boss.rule.desc}` : 'Recruit Robin to reveal Boss Rule 2 steps early.'}</div>
      </div>
    </div>
    <div class="font-mono text-xs text-right">
      <div class="text-dark-primary font-bold">Resolve: ${boss.resolve}</div>
      <div class="text-gold">Strike: ${boss.strike}</div>
    </div>
  `;
  choicesEl.appendChild(bossRow);

  const ISLAND_SHAPES = [
    '62% 38% 34% 66% / 44% 62% 38% 56%',
    '35% 65% 58% 42% / 64% 32% 68% 36%',
    '72% 28% 44% 56% / 36% 70% 30% 64%',
    '41% 59% 29% 71% / 58% 42% 58% 42%',
    '52% 48% 68% 32% / 34% 56% 44% 66%',
    '28% 72% 46% 54% / 68% 34% 66% 32%',
    '64% 36% 62% 38% / 48% 36% 64% 52%',
    '45% 55% 36% 64% / 70% 44% 56% 30%',
    '58% 42% 72% 28% / 40% 64% 36% 60%',
    '33% 67% 52% 48% / 46% 68% 32% 54%',
    '68% 32% 39% 61% / 55% 38% 62% 45%',
    '48% 52% 64% 36% / 62% 46% 54% 38%',
  ];
  // Large organic vertical & horizontal jitter (in % of sea canvas) so islands never sit in a line
  const Y_JITTER = [-9, 8, -6, 9, -8, 7, -9, 8, -4, 9, -7, 6, -8, 7, -5];
  const X_JITTER = [-2, 2, -1.5, 2, -2, 1.5, -2, 1, 2, -1.5, 2, -2, 1.5, -2, 2];
  const ROTATIONS = [-4, 3, -2, 4, -3, 2, -4, 3, -1, 4, -3, 2];
  const BASE_Y = [80, 50, 20]; // Step 1 (bottom), Step 2 (mid), Step 3 (top)

  const seaCanvas = document.createElement('div');
  seaCanvas.style.position = 'relative';
  seaCanvas.style.width = '100%';
  seaCanvas.style.height = '560px';
  seaCanvas.className = 'relative w-full rounded-lg bg-dark-surface-dim border border-dark-outline-variant/60 overflow-hidden';

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'pointer-events-none absolute inset-0 w-full h-full');
  seaCanvas.appendChild(svg);

  const coords = state.arcMap.map((rowSpaces, sIdx) =>
    rowSpaces.map((_, colIdx) => {
      const idx = sIdx * 5 + colIdx;
      const x = 10 + colIdx * 20 + X_JITTER[idx % X_JITTER.length];
      const y = BASE_Y[sIdx] + Y_JITTER[idx % Y_JITTER.length];
      return { x, y };
    })
  );

  // Draw past visited trail (teal) and dashed sea routes to 3 closest islands on current step (gold)
  for (let v = 0; v < state.visitedCols.length; v++) {
    const fromX = v === 0 ? 50 : coords[v - 1][state.visitedCols[v - 1]].x;
    const fromY = v === 0 ? 97 : coords[v - 1][state.visitedCols[v - 1]].y;
    const to = coords[v][state.visitedCols[v]];
    const trail = document.createElementNS(svgNS, 'line');
    trail.setAttribute('x1', String(fromX));
    trail.setAttribute('y1', String(fromY));
    trail.setAttribute('x2', String(to.x));
    trail.setAttribute('y2', String(to.y));
    trail.setAttribute('stroke', '#44E2CD');
    trail.setAttribute('stroke-width', '0.6');
    trail.setAttribute('stroke-opacity', '0.85');
    svg.appendChild(trail);
  }

  if (state.stepIndex < state.arcMap.length) {
    const startX = state.stepIndex === 0 ? 50 : coords[state.stepIndex - 1][state.shipCol].x;
    const startY = state.stepIndex === 0 ? 97 : coords[state.stepIndex - 1][state.shipCol].y;
    reachableCols.forEach((colIdx) => {
      const target = coords[state.stepIndex][colIdx];
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', String(startX));
      line.setAttribute('y1', String(startY));
      line.setAttribute('x2', String(target.x));
      line.setAttribute('y2', String(target.y));
      line.setAttribute('stroke', '#F59E0B');
      line.setAttribute('stroke-width', '0.45');
      line.setAttribute('stroke-dasharray', '1.4 1.2');
      line.setAttribute('stroke-opacity', '0.65');
      svg.appendChild(line);
    });
  }

  for (let sIdx = state.arcMap.length - 1; sIdx >= 0; sIdx--) {
    const rowSpaces = state.arcMap[sIdx];
    const isPast = sIdx < state.stepIndex;
    const isCurrent = sIdx === state.stepIndex;
    const isFuture = sIdx > state.stepIndex;

    rowSpaces.forEach((spaceId, colIdx) => {
      const sp = MAP_SPACE_TYPES[spaceId];
      const inRange = isCurrent && reachableCols.has(colIdx);
      const isCurrentCol = colIdx === state.shipCol;
      const idx = sIdx * 5 + colIdx;
      const { x, y } = coords[sIdx][colIdx];
      const shape = ISLAND_SHAPES[(sIdx * 7 + colIdx * 3) % ISLAND_SHAPES.length];
      const rot = ROTATIONS[idx % ROTATIONS.length];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = !inRange;

      const wasVisited = isPast && state.visitedCols[sIdx] === colIdx;
      const isShipHere = isPast && sIdx === state.stepIndex - 1 && wasVisited;

      let statusLabel = `S${sIdx + 1}`;
      let cardCls = 'bg-dark-surface-container-low border-dark-outline-variant opacity-75 cursor-default';
      if (isPast) {
        if (isShipHere) {
          statusLabel = '⛵ Here';
          cardCls = 'bg-dark-secondary-container/60 border-dark-secondary ring-2 ring-dark-secondary/40 cursor-default z-10';
        } else if (wasVisited) {
          statusLabel = '✓ Visited';
          cardCls = 'bg-dark-surface-container border-dark-secondary/50 opacity-70 cursor-default';
        } else {
          statusLabel = 'Skipped';
          cardCls = 'bg-dark-surface-container-low border-dark-outline-variant opacity-25 cursor-default';
        }
      } else if (isCurrent) {
        if (inRange) {
          statusLabel = isCurrentCol ? '★ Ahead' : 'In Range';
          cardCls = 'bg-dark-surface-container-high border-gold/80 ring-2 ring-gold/30 hover:border-gold hover:scale-105 cursor-pointer shadow-2xl z-20';
        } else {
          statusLabel = 'Too Far';
          cardCls = 'bg-dark-surface-container-low border-dark-outline-variant opacity-30 cursor-not-allowed';
        }
      }

      btn.style.position = 'absolute';
      btn.style.left = `${x}%`;
      btn.style.top = `${y}%`;
      btn.style.borderRadius = shape;
      btn.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
      btn.className = `absolute w-32 px-2.5 py-2.5 border-2 flex flex-col items-center justify-center gap-0.5 text-center transition-all duration-state-change ${cardCls}`;
      btn.innerHTML = `
        <span class="text-[9px] font-mono uppercase tracking-wider ${inRange ? 'text-gold font-bold' : 'text-dark-outline'}">${statusLabel}</span>
        <div class="flex items-center justify-center gap-1 font-title text-body-sm font-bold ${inRange || isFuture ? 'text-dark-on-surface' : 'text-dark-outline'}">
          <span class="material-symbols-outlined text-base ${inRange ? 'text-gold' : isFuture ? 'text-dark-secondary' : 'text-dark-outline'}">${sp.icon}</span>
          <span>${sp.name}</span>
        </div>
        <span class="font-mono text-[10px] text-dark-secondary">${sp.rewardText}</span>
      `;
      btn.dataset.tipTitle = `${sp.name} (Step ${sIdx + 1})`;
      btn.dataset.tip = sp.desc;
      if (inRange) {
        btn.addEventListener('click', () => {
          state.shipCol = colIdx;
          state.visitedCols[sIdx] = colIdx;
          enterSpace(spaceId);
        });
      }
      seaCanvas.appendChild(btn);
    });
  }

  choicesEl.appendChild(seaCanvas);

  // Intel box (Robin / Nami Awakened future arcs)
  const intelLines = [];
  if (mapRevealed && ARCS[state.arcIndex + 1]) {
    intelLines.push(`<div class="font-bold text-gold">Nami Awakened — Upcoming Arcs:</div>`);
    ARCS.slice(state.arcIndex + 1).forEach((a, i) => {
      const b = getArcBoss(state.arcIndex + 1 + i);
      intelLines.push(`<div class="text-dark-on-surface-variant">• ${a.name}: <strong>${b.name}</strong> (${b.resolve} Resolve) — ${b.rule.desc}</div>`);
    });
  } else {
    intelLines.push(`<div class="text-dark-on-surface-variant">Plan your 3-step route above to reach <strong class="text-dark-primary">${boss.name}</strong>.</div>`);
  }
  $('route-intel-box').innerHTML = intelLines.join('');

  // Crew Roster
  $('route-crew-count').textContent = state.crew.length;
  const crewList = $('route-crew-list');
  crewList.innerHTML = '';
  state.crew.forEach((m, idx) => {
    const div = document.createElement('div');
    div.className = 'rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-2.5 flex items-center gap-2.5';
    div.innerHTML = `
      <img src="${m.img}" alt="${m.name}" class="w-10 h-12 rounded-sm object-cover object-top border border-dark-outline-variant">
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-1">
          <span class="font-bold text-xs text-dark-on-surface truncate">Slot ${idx + 1}: ${m.name}</span>
          ${m.awakened ? '<span class="px-1.5 py-0.5 rounded bg-gold text-on-gold text-[10px] font-bold">AWAKENED</span>' : `<span class="text-[10px] font-mono text-dark-secondary">${m.progress}/${m.dreamTarget}</span>`}
        </div>
        <div class="text-[11px] text-dark-on-surface-variant truncate">${m.awakened ? m.awakenedText : m.effectText}</div>
        <div class="text-[10px] text-dark-outline truncate">Dream: ${m.dreamText}</div>
      </div>
    `;
    crewList.appendChild(div);
  });
}

function markSpaceVisited(spaceId) {
  const before = state.visitedSpaceTypes.size;
  state.visitedSpaceTypes.add(spaceId);
  if (state.visitedSpaceTypes.size > before) {
    advanceDream('nami', 1);
  }
}

function enterSpace(spaceId) {
  markSpaceVisited(spaceId);
  const arc = ARCS[state.arcIndex];

  if (spaceId === 'port') {
    enterPortPhase();
    return;
  }

  if (spaceId === 'treasure') {
    const roll = Math.random();
    let rewardHtml = '';
    if (roll < 0.34) {
      state.coins += 15;
      addLog('Treasure Space: Found 15 coins!');
      rewardHtml = `
        <div class="flex items-center gap-3 p-3 rounded-md bg-dark-surface-container-low border border-gold/40">
          <span class="material-symbols-outlined text-3xl text-gold">payments</span>
          <div>
            <div class="font-title text-title-md text-gold">+15 Coins</div>
            <div class="text-xs text-dark-on-surface-variant">Spend coins at Port taverns, Black Markets, Training, or Shipyards.</div>
          </div>
        </div>`;
    } else if (roll < 0.67) {
      const fIds = Object.keys(DEVIL_FRUITS);
      const fId = fIds[Math.floor(Math.random() * fIds.length)];
      const fruit = DEVIL_FRUITS[fId];
      state.fruits.push(fId);
      addLog(`Treasure Space: Found ${fruit.name}!`);
      rewardHtml = `
        <div class="flex items-center gap-3 p-3 rounded-md bg-dark-surface-container-low border border-dark-primary/40">
          <span class="material-symbols-outlined text-3xl text-dark-primary">eco</span>
          <div>
            <div class="font-title text-title-md text-dark-primary">${fruit.name}</div>
            <div class="text-xs text-dark-on-surface-variant">${fruit.cardEffect}</div>
          </div>
        </div>`;
    } else {
      state.poneglyphs += 1;
      advanceDream('robin', 1);
      addLog(`Treasure Space: Found a Poneglyph! (${state.poneglyphs}/3)`);
      rewardHtml = `
        <div class="flex items-center gap-3 p-3 rounded-md bg-dark-surface-container-low border border-dark-secondary/40">
          <span class="material-symbols-outlined text-3xl text-dark-secondary">history_edu</span>
          <div>
            <div class="font-title text-title-md text-dark-secondary">Ancient Poneglyph (${state.poneglyphs}/3)</div>
            <div class="text-xs text-dark-on-surface-variant">Counts toward Robin's Dream (3 Poneglyphs).</div>
          </div>
        </div>`;
    }
    audio.play('relic_trigger', 1.0, 0.5);
    state.stepIndex += 1;
    enterRoutePhase();
    $('info-modal-title').textContent = 'Treasure Found!';
    $('info-modal-body').innerHTML = rewardHtml;
    $('info-modal').hidden = false;
    return;
  }

  // Fight, Elite, or Storm
  const isElite = spaceId === 'elite';
  const isStorm = spaceId === 'storm';
  const resolve = isElite ? Math.round(arc.marineResolve * 1.5) : arc.marineResolve;
  const strike = isElite ? arc.marineStrike + 4 : arc.marineStrike;
  const rewardCoins = isElite ? 20 : isStorm ? 15 : 10;

  startCombat({
    stageLabel: `${arc.name} · ${MAP_SPACE_TYPES[spaceId].name}`,
    isBoss: false,
    isStormFight: isStorm,
    bindCount: state.arcIndex < 4 ? 1 : 2,
    enemy: {
      name: isElite ? `Elite ${arc.marineName}` : arc.marineName,
      title: arc.marineTitle,
      img: arc.marineImg,
      resolve,
      baseStrike: strike,
      rule: null,
    },
    rewardCoins,
    bountyMult: 1,
    coinMult: 1,
  });
}

function openBossPrepModal() {
  const arc = ARCS[state.arcIndex];
  const boss = getArcBoss(state.arcIndex);
  const lr = tRule(boss.rule);
  const scaledResolve = Math.round(boss.resolve * (getActiveStake().resolveMult || 1));
  $('prep-boss-name').textContent = `${arc.name} · ${boss.name}`;
  $('prep-boss-desc').textContent = t('bossPrepDesc', {
    arc: arc.name,
    resolve: scaledResolve.toLocaleString(),
    strike: boss.strike,
    rule: lr.name,
    desc: lr.desc,
  });
  $('boss-prep-modal').hidden = false;
}

function startBossFight(makeAScene) {
  $('boss-prep-modal').hidden = true;
  markSpaceVisited('boss');
  const arc = ARCS[state.arcIndex];
  const boss = getArcBoss(state.arcIndex);
  const stake = getActiveStake();
  const baseRes = Math.round(boss.resolve * (stake.resolveMult || 1));
  const resolve = makeAScene ? Math.round(baseRes * 1.25) : baseRes;
  const strike = makeAScene ? boss.strike + 4 : boss.strike;
  const stakeTag = stake.tier > 1 ? ` · ${stake.short}` : '';

  startCombat({
    stageLabel: `Boss ${state.arcIndex + 1}/${ARCS.length} · ${arc.name}${stakeTag}`,
    isBoss: true,
    isStormFight: false,
    bindCount: boss.bindCount || 0,
    enemy: {
      ...boss,
      resolve,
      baseStrike: strike,
    },
    rewardCoins: boss.rewardCoins || 25,
    bountyMult: makeAScene ? 2 : 1,
    coinMult: makeAScene ? 2 : 1,
  });
}

// ============================================================================
// COMBAT PHASE
// ============================================================================

function getSilencedSlots(bossRuleActive, rule, attackNum) {
  const set = new Set();
  if (!bossRuleActive || !rule) return set;
  if (rule.id === 'lucci_rule') {
    set.add(attackNum - 1);
  } else if (rule.id === 'saturn_rule') {
    set.add(attackNum - 1);
    set.add(attackNum);
  }
  return set;
}

function isSlotSilenced(silenced, idx) {
  if (silenced instanceof Set) return silenced.has(idx);
  if (Array.isArray(silenced)) return silenced.includes(idx);
  return idx === silenced;
}

function getHandLimit(c) {
  const base = getActiveStake().handSize || 8;
  if (!c) return base;
  const attackNum = (c.maxAttacks || 4) + 1 - c.attacksLeft;
  const active = isBossRuleActiveForAttack(c.enemy.rule, attackNum, state.crew, c.conquerorActive);
  if (active && c.enemy.rule?.id === 'caesar_rule') return Math.max(5, base - 1);
  return base;
}

function getEffectiveStrike(c, bossRuleActive, attackNum) {
  if (!c) return 0;
  let strike = c.currentStrike + (c.bellamyBonusStrike || 0);
  if (bossRuleActive && c.enemy.rule?.id === 'hody_rule' && (attackNum === 3 || attackNum === 4)) {
    strike += 5;
  }
  if (bossRuleActive && c.enemy.rule?.id === 'lucci_awk_rule') {
    strike += (attackNum - 1) * 4;
  }
  return Math.max(1, strike);
}

function rollNextStrike(baseStrike) {
  const delta = Math.floor(Math.random() * 9) - 4; // -4 to +4
  return Math.max(1, baseStrike + delta);
}

function startCombat(encounter) {
  audio.play('card_slot');
  const isFirstFightTutorial = state.arcIndex === 0 && state.stepIndex === 0 && !encounter.isBoss;
  const drawPile = shuffle(state.deck.map((c) => ({ ...c, debuff: null, chosenSuit: null, chosenRank: null })));
  const baseHandSize = getActiveStake().handSize || 8;
  const initialHandSize = encounter.enemy.rule?.id === 'caesar_rule' ? Math.max(5, baseHandSize - 1) : baseHandSize;
  const globalFruitsOffStart = Boolean(
    encounter.isStormFight || encounter.enemy.rule?.id === 'gaban_rule' || encounter.enemy.rule?.id === 'blackbeard_rule'
  );
  const hand = [];
  if (!globalFruitsOffStart) {
    for (let i = drawPile.length - 1; i >= 0 && hand.length < initialHandSize; i--) {
      if (getCardFruits(drawPile[i]).includes('glint_glint')) {
        hand.push(drawPile.splice(i, 1)[0]);
      }
    }
  }
  while (hand.length < initialHandSize && drawPile.length > 0) {
    hand.push(drawPile.shift());
  }

  // Opening binds (Morgan, Saturn, or Marines)
  const openingBinds = (encounter.bindCount || 0) + (encounter.enemy.rule?.id === 'mr3_rule' ? 1 : 0);
  if (openingBinds > 0) {
    const candidates = shuffle(hand);
    for (let i = 0; i < Math.min(openingBinds, candidates.length); i++) {
      candidates[i].debuff = 'seastone_bind';
    }
  }

  state.combat = {
    ...encounter,
    resolve: encounter.enemy.resolve,
    maxResolve: encounter.enemy.resolve,
    currentStrike: rollNextStrike(encounter.enemy.baseStrike),
    maxAttacks: encounter.enemy.attacks || 4,
    attacksLeft: encounter.enemy.attacks || 4,
    maneuversLeft: (encounter.enemy.rule?.id === 'kuro_rule' ? 1 : 2) + (state.crew.some((m) => m.id === 'carrot' && m.awakened) ? 1 : 0),
    maneuversUsedThisRound: 0,
    drawPile,
    hand,
    discardPile: [],
    selectedUids: [],
    redrawUids: [],
    lawSwapUids: [],
    markedUids: [], // Doflamingo (2) or Gunko (1)
    lieOverrides: {},
    lastHandTypeId: null,
    wapolAte: false,
    bellamyBonusStrike: 0,
    glintUsedUids: [],
    healFruitUsedUids: [],
    luffyDoubleWill: false,
    whitebeardQuake: false,
    kidDamnedPunk: false,
    rogerDivine: false,
    armamentActive: false,
    armamentMode: 'power',
    conquerorActive: false,
    captainUsed: false,
    mode: null,
    activeFruitIdx: null,
    chopperCuresUsed: 0,
    wasHitByStrike: false,
    damageDealtInFight: 0,
    isFirstFightTutorial,
  };

  runChopperAutoCure();
  applyDoflamingoMarks();
  applyHandSort(state.combat.hand);

  showView('combat');
  renderCombat();
  maybeStartFirstTimeTutorial();
  if (!isFirstFightTutorial && state.combat.enemy?.rule) {
    showBossRuleSplash(state.combat.enemy);
  }
}

let activeBossSplashCleanup = null;
function showBossRuleSplash(enemy) {
  if (!enemy?.rule) return;
  if (activeBossSplashCleanup) activeBossSplashCleanup();

  const lr = tRule(enemy.rule);
  const overlay = document.createElement('div');
  overlay.id = 'boss-rule-splash';
  overlay.className =
    'fixed inset-0 z-50 flex items-center justify-center p-4 bg-dark-scrim/65 backdrop-blur-[2px] cursor-pointer transition-opacity duration-200 opacity-0';
  overlay.innerHTML = `
    <div class="w-full max-w-md rounded-xl bg-dark-surface-container border-2 border-dark-primary shadow-2xl p-gutter-lg text-center space-y-3 transform transition-transform duration-200 scale-95">
      <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-dark-primary-container text-dark-on-primary-container font-label text-label-sm uppercase tracking-wider">
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">warning</span>
        <span>${t('bossRuleSplashBadge')}</span>
      </div>
      <div class="flex flex-col items-center gap-2">
        ${enemy.img ? `<img src="${enemy.img}" alt="${enemy.name}" class="w-16 h-16 rounded-md object-cover object-top border-2 border-gold/70 shadow-lg">` : ''}
        <div class="font-headline text-headline-md text-gold leading-tight">${enemy.name}</div>
      </div>
      <div class="rounded-lg bg-dark-surface-container-low border border-dark-primary/40 px-4 py-3 space-y-1">
        <div class="font-title text-title-md text-dark-primary">${lr.name}</div>
        <p class="font-body text-body-md text-dark-on-surface text-pretty">${lr.desc}</p>
      </div>
      <div class="font-label text-[11px] text-dark-outline uppercase tracking-wider">${t('clickToDismiss')}</div>
    </div>
  `;
  document.body.appendChild(overlay);
  const cardEl = overlay.firstElementChild;

  requestAnimationFrame(() => {
    overlay.classList.remove('opacity-0');
    overlay.classList.add('opacity-100');
    if (cardEl) {
      cardEl.classList.remove('scale-95');
      cardEl.classList.add('scale-100');
    }
  });

  let closed = false;
  const dismiss = () => {
    if (closed) return;
    closed = true;
    clearTimeout(autoTimer);
    document.removeEventListener('keydown', onKey);
    activeBossSplashCleanup = null;
    overlay.classList.remove('opacity-100');
    overlay.classList.add('opacity-0');
    if (cardEl) {
      cardEl.classList.remove('scale-100');
      cardEl.classList.add('scale-95');
    }
    setTimeout(() => overlay.remove(), 180);
  };
  const onKey = (e) => {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') dismiss();
  };

  overlay.addEventListener('click', dismiss);
  document.addEventListener('keydown', onKey);
  const autoTimer = setTimeout(dismiss, Math.max(800, Math.round(1500 / Math.max(0.5, state.animSpeed || 1))));
  activeBossSplashCleanup = dismiss;
}

function applyDoflamingoMarks() {
  const c = state.combat;
  const ruleId = c?.enemy?.rule?.id;
  if (!c || (ruleId !== 'doflamingo_rule' && ruleId !== 'gunko_rule')) return;
  const attackNum = (c.maxAttacks || 4) + 1 - c.attacksLeft;
  const ruleActive = isBossRuleActiveForAttack(c.enemy.rule, attackNum, state.crew, c.conquerorActive);
  if (!ruleActive) {
    c.markedUids = [];
    return;
  }
  const count = ruleId === 'gunko_rule' ? 1 : 2;
  const picks = shuffle(c.hand).slice(0, count);
  c.markedUids = picks.map((p) => p.uid);
}

function getChopperGuardBonus(silencedSlots = -1) {
  const idx = state.crew.findIndex((m) => m.id === 'chopper');
  if (idx < 0 || isSlotSilenced(silencedSlots, idx)) return 0;
  return state.crew[idx].awakened ? 12 : 6;
}

function runChopperAutoCure() {
  // Chopper now grants passive Guard (+6 / +12) and heals Hull on win
}

function advanceDream(crewId, amount = 1, silencedSlots = -1) {
  const idx = state.crew.findIndex((m) => m.id === crewId);
  if (idx < 0 || isSlotSilenced(silencedSlots, idx)) return;
  const member = state.crew[idx];
  if (member.awakened) return;
  member.progress = Math.min(member.dreamTarget, member.progress + amount);
  if (member.progress >= member.dreamTarget) {
    member.awakened = true;
    audio.play('finisher_ready', 1.0, 0.35);
    addLog(`★ ${member.name} achieved their Dream and AWAKENED: ${member.awakenedText}!`);
  } else {
    addLog(`${member.name}'s Dream progressed: ${member.progress}/${member.dreamTarget}`);
  }
}

function applyHandSort(hand) {
  if (!hand || state.handSortMode === 'none') return;
  if (state.handSortMode === 'rank') {
    hand.sort((a, b) => b.rank - a.rank || SUIT_ORDER.indexOf(a.suit) - SUIT_ORDER.indexOf(b.suit));
  } else if (state.handSortMode === 'suit') {
    hand.sort((a, b) => {
      const sa = SUIT_ORDER.indexOf(a.devilFruit === 'op_op' && a.chosenSuit ? a.chosenSuit : a.suit);
      const sb = SUIT_ORDER.indexOf(b.devilFruit === 'op_op' && b.chosenSuit ? b.chosenSuit : b.suit);
      return sa - sb || b.rank - a.rank;
    });
  }
}

function drawUpToEight() {
  const c = state.combat;
  const limit = getHandLimit(c);
  while (c.hand.length < limit) {
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) break;
      c.drawPile = shuffle(c.discardPile);
      c.discardPile = [];
    }
    c.hand.push(c.drawPile.shift());
  }
  applyHandSort(c.hand);
}

function findSuggestedTutorialHand(hand) {
  // Suggest best 2-card Match or highest Solo card for first fight tutorial
  const byRank = new Map();
  hand.forEach((c) => {
    if (!byRank.has(c.rank)) byRank.set(c.rank, []);
    byRank.get(c.rank).push(c);
  });
  for (const [, group] of byRank) {
    if (group.length >= 2) {
      return `Suggested: Match of ${rankLabel(group[0].rank)}s`;
    }
  }
  const best = [...hand].sort((a, b) => b.rank - a.rank)[0];
  return best ? `Suggested: Play ${rankLabel(best.rank)}${SUITS[best.suit].symbol} (Solo) & keep the rest for Guard` : '';
}

function renderCombat() {
  const c = state.combat;
  if (!c) return;

  const attackNum = (c.maxAttacks || 4) + 1 - c.attacksLeft;
  const bossRuleActive = isBossRuleActiveForAttack(c.enemy.rule, attackNum, state.crew, c.conquerorActive);
  const globalFruitsOff = Boolean(
    c.isStormFight || (bossRuleActive && (c.enemy.rule?.id === 'blackbeard_rule' || c.enemy.rule?.id === 'gaban_rule'))
  );
  const effectiveStrike = getEffectiveStrike(c, bossRuleActive, attackNum);
  const maxSelect = getMaxSelect(c, bossRuleActive);

  $('combat-stage-badge').textContent = c.stageLabel;
  $('combat-hull').textContent = state.hull;
  $('combat-max-hull').textContent = state.maxHull;
  $('combat-bounty').textContent = state.bounty.toLocaleString();
  $('combat-coins').textContent = state.coins;
  $('combat-deck-count').textContent = c.drawPile.length;
  $('combat-discard-count').textContent = c.discardPile.length;
  $('combat-haki').textContent = state.hakiTokens;
  const mCrewBadge = $('mobile-crew-badge');
  if (mCrewBadge) mCrewBadge.textContent = `${state.crew.length}/5`;
  const mSkillsBadge = $('mobile-skills-badge');
  if (mSkillsBadge) {
    mSkillsBadge.textContent = state.fruits.length > 0 ? `${state.hakiTokens}·${state.fruits.length}🍎` : String(state.hakiTokens);
  }
  $('attacks-left').textContent = c.attacksLeft;
  if ($('attacks-max')) $('attacks-max').textContent = c.maxAttacks || 4;
  $('maneuvers-left').textContent = c.maneuversLeft;

  $('combat-hazard-badge').hidden = !globalFruitsOff;
  if (globalFruitsOff) {
    $('combat-hazard-badge').textContent = c.isStormFight
      ? 'Storm: Fruits Off'
      : c.enemy.rule?.id === 'gaban_rule'
      ? 'Gaban: Fruits Off'
      : 'Blackbeard: Fruits Off';
  }

  $('combat-goal-threat').textContent = t('goalThreat', {
    resolve: c.resolve,
    attacks: c.attacksLeft,
    s: c.attacksLeft === 1 ? '' : 's',
    strike: effectiveStrike,
  });
  $('abilities-panel').hidden = false;
  if (c.isFirstFightTutorial) {
    $('combat-tutorial-hint').hidden = false;
    $('combat-tutorial-hint').textContent = findSuggestedTutorialHand(c.hand);
  } else {
    $('combat-tutorial-hint').hidden = true;
  }

  // Enemy
  const enemyImgEl = $('enemy-img');
  enemyImgEl.onerror = () => {
    if (c.enemy.fallbackImg && !enemyImgEl.src.endsWith(c.enemy.fallbackImg)) {
      enemyImgEl.src = c.enemy.fallbackImg;
    }
  };
  enemyImgEl.src = c.enemy.img;
  $('enemy-name').textContent = c.enemy.name;
  $('enemy-title').textContent = c.enemy.title;
  $('enemy-resolve').textContent = c.resolve.toLocaleString();
  $('enemy-resolve-max').textContent = c.maxResolve.toLocaleString();
  $('enemy-resolve-bar').style.width = `${Math.max(0, Math.min(100, (c.resolve / c.maxResolve) * 100))}%`;
  $('enemy-strike').textContent = effectiveStrike;

  const ruleBadge = $('enemy-rule-badge');
  if (c.enemy.rule) {
    const lr = tRule(c.enemy.rule);
    ruleBadge.dataset.tipTitle = lr.name;
    ruleBadge.dataset.tip = lr.desc;
    ruleBadge.textContent = c.conquerorActive
      ? t('conqCancelled', { rule: lr.name })
      : !bossRuleActive
      ? t('robinInactive', { rule: lr.name, n: attackNum })
      : t('bossRulePrefix', { rule: lr.name, desc: lr.desc });
  } else {
    const ld = tDebuff(DEBUFF_TYPES.seastone_bind);
    ruleBadge.dataset.tipTitle = ld.name;
    ruleBadge.dataset.tip = ld.desc;
    ruleBadge.textContent = t('marineBindBadge', { n: c.bindCount, s: c.bindCount > 1 ? 's' : '' });
  }

  // Compute live preview BEFORE rendering Crew Slots so active crew buffs light up directly on their slots
  const silencedSlots = getSilencedSlots(bossRuleActive, c.enemy.rule, attackNum);
  const hasActiveUsopp = state.crew.some((m, idx) => m.id === 'usopp' && !silencedSlots.has(idx));
  if (!hasActiveUsopp && c.lieOverrides && Object.keys(c.lieOverrides).length > 0) {
    c.lieOverrides = {};
  }
  const chopperGuardBonus = getChopperGuardBonus(silencedSlots);

  // Use visual hand order (left-to-right) so Brook always triggers on leftmost / rightmost card in hand
  const selectedCards = c.hand.filter((card) => c.selectedUids.includes(card.uid));
  const keptCards = c.hand.filter((card) => !c.selectedUids.includes(card.uid));
  const guardRes = computeGuard(keptCards, {
    armamentActive: c.armamentActive,
    armamentMode: c.armamentMode,
    arlongRuleActive: bossRuleActive && c.enemy.rule?.id === 'arlong_rule',
    moriaRuleActive: bossRuleActive && c.enemy.rule?.id === 'moria_rule',
    magellanRuleActive: bossRuleActive && c.enemy.rule?.id === 'magellan_rule',
    globalFruitsOff,
    chopperGuardBonus,
  });
  let previewStrike = effectiveStrike;
  const prePreview =
    selectedCards.length > 0
      ? resolveAttack(selectedCards, {
          crew: state.crew,
          handLevels: state.handLevels,
          isStormFight: c.isStormFight,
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
          isFullHull: state.hull >= state.maxHull,
          maneuversUsedThisRound: c.maneuversUsedThisRound || 0,
          bossesDefeated: state.arcIndex,
          hakiTokens: state.hakiTokens,
          guardValue: guardRes.guard,
          coins: state.coins,
          keptCards,
          lieOverrides: hasActiveUsopp ? c.lieOverrides : {},
          isPreview: true,
        })
      : null;
  if (prePreview?.strikeReduction > 0) {
    previewStrike = Math.max(1, effectiveStrike - prePreview.strikeReduction);
  }
  const blocked = guardRes.guard >= previewStrike;
  const preview =
    prePreview && blocked !== (guardRes.guard >= effectiveStrike)
      ? resolveAttack(selectedCards, {
          crew: state.crew,
          handLevels: state.handLevels,
          isStormFight: c.isStormFight,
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
          guardBlocked: blocked,
          isFullHull: state.hull >= state.maxHull,
          maneuversUsedThisRound: c.maneuversUsedThisRound || 0,
          bossesDefeated: state.arcIndex,
          hakiTokens: state.hakiTokens,
          guardValue: guardRes.guard,
          coins: state.coins,
          keptCards,
          lieOverrides: hasActiveUsopp ? c.lieOverrides : {},
          isPreview: true,
        })
      : prePreview;
  const hullDmg = c.enemy.hullDamage || 1;
  $('enemy-strike').textContent = hullDmg > 1 ? `${previewStrike} (-${hullDmg} Hull)` : previewStrike;

  const activeCrewBuffs = new Map();
  if (chopperGuardBonus > 0) {
    const chIdx = state.crew.findIndex((m) => m.id === 'chopper');
    if (chIdx >= 0) activeCrewBuffs.set(chIdx, { full: `+${chopperGuardBonus} ${t('guardLabel')}`, pills: [`+${chopperGuardBonus} ${t('guardLabel')}`], short: `+${chopperGuardBonus}🛡` });
  }
  if (preview) {
    if (preview.retriggerCount > 0) {
      const bIdx = state.crew.findIndex((m) => m.id === 'brook');
      if (bIdx >= 0) activeCrewBuffs.set(bIdx, { full: `↻ ×${preview.retriggerCount}`, pills: [`↻ ×${preview.retriggerCount}`], short: '↻' });
    }
    for (const cc of preview.crewContributions || []) {
      const existing = activeCrewBuffs.get(cc.slotIdx);
      const pills = existing?.pills ? [...existing.pills] : [];
      if (cc.pwr > 0) pills.push(`+${cc.pwr} PWR`);
      if (cc.will > 0) pills.push(`+${cc.will} ${t('willLabel')}`);
      if (cc.coins > 0) pills.push(`+${cc.coins}c`);
      const shortVal = cc.will > 0 ? `+${cc.will}W` : cc.pwr > 0 ? `+${cc.pwr}P` : `+${cc.coins}c`;
      activeCrewBuffs.set(cc.slotIdx, { full: pills.join(' · ') || cc.label, pills, short: shortVal });
    }
    for (const cm of preview.crewMultipliers || []) {
      activeCrewBuffs.set(cm.slotIdx, { full: cm.label, pills: [cm.label], short: `×${cm.mult}` });
    }
  }

  // Crew Slots (1..5) + Mobile Inline Avatar Strip
  $('combat-crew-count').textContent = state.crew.length;
  const crewGrid = $('combat-crew-slots');
  const mobileAvatars = $('mobile-crew-avatars');
  crewGrid.innerHTML = '';
  if (mobileAvatars) mobileAvatars.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const m = state.crew[i];
    const activeBuff = activeCrewBuffs.get(i);
    if (mobileAvatars) {
      const av = document.createElement('button');
      av.type = 'button';
      av.className = m
        ? `relative w-9 h-9 rounded-md overflow-hidden border-2 transition-all ${
            activeBuff
              ? 'border-gold ring-2 ring-gold/70 scale-105'
              : m.awakened
              ? 'border-gold/70'
              : silencedSlots.has(i)
              ? 'border-dark-error opacity-50'
              : 'border-dark-outline-variant'
          } shrink-0 cursor-pointer`
        : 'w-9 h-9 rounded-md border border-dashed border-dark-outline-variant bg-dark-surface-container flex items-center justify-center text-dark-outline shrink-0 cursor-pointer';
      av.innerHTML = m
        ? `<img src="${m.img}" alt="${m.name}" class="w-full h-full object-cover object-top">${
            activeBuff
              ? `<span class="absolute inset-x-0 bottom-0 bg-gold text-on-gold font-mono text-[9px] font-bold leading-tight text-center">${activeBuff.short}</span>`
              : m.awakened
              ? '<span class="absolute bottom-0 right-0 px-0.5 bg-gold text-on-gold text-[8px] font-bold leading-none">★</span>'
              : ''
          }`
        : '<span class="material-symbols-outlined text-[14px]" aria-hidden="true">person_add</span>';
      av.addEventListener('click', () => {
        $('crew-drawer-shell')?.setAttribute('data-mobile-open', 'true');
      });
      mobileAvatars.appendChild(av);
    }
    const slot = document.createElement('article');
    if (!m) {
      slot.className = 'h-full min-h-20 lg:min-h-32 rounded-md bg-dark-surface-container-low border border-dashed border-dark-outline-variant p-2.5 lg:p-gutter-md flex flex-col items-center justify-center gap-gutter-xs';
      slot.innerHTML = `
        <span class="material-symbols-outlined text-title-md text-dark-outline" aria-hidden="true">person_add</span>
        <span class="font-label text-label-sm text-dark-outline">${t('slotEmpty', { n: i + 1 })}</span>
      `;
    } else {
      const lm = tCrew(m);
      const isSilenced = silencedSlots.has(i);
      slot.className = `relative h-full rounded-md bg-dark-surface-container-high border transition-all ${
        isSilenced
          ? 'border-dark-error opacity-60'
          : activeBuff
          ? 'border-gold ring-1 ring-gold/60 shadow-2xl'
          : 'border-dark-outline-variant/80 shadow-xl'
      } p-2.5 lg:p-gutter-md flex flex-col justify-between gap-gutter-xs`;
      slot.dataset.tipCrewId = m.id;
      slot.dataset.tipCrewProgress = String(m.progress || 0);
      slot.dataset.tipCrewAwakened = m.awakened ? '1' : '0';
      const namiRate = m.id === 'nami' && !isSilenced ? Math.floor(Math.min(250, Math.max(0, state.coins)) / (m.awakened ? 25 : 50)) : 0;
      const slotPillsHtml = activeBuff
        ? `<div class="flex flex-wrap items-center gap-1">${(activeBuff.pills || [activeBuff.full])
            .map((p) => `<span class="px-2 py-0.5 rounded-full bg-gold text-on-gold font-mono text-[10px] font-bold leading-none">${p}</span>`)
            .join('')}</div>`
        : namiRate > 0
        ? `<span class="px-2 py-0.5 rounded-full bg-dark-surface-container text-gold border border-gold/40 font-mono text-[10px] font-bold leading-none">+${namiRate} ${t('willLabel')}/♦</span>`
        : '<span></span>';
      slot.innerHTML = `
        <header class="flex items-center gap-2 lg:gap-gutter-sm">
          <img src="${m.img}" alt="${m.name}" class="w-9 h-9 lg:w-11 lg:h-11 rounded-sm object-cover object-top border ${activeBuff ? 'border-gold' : 'border-dark-secondary/60'} shrink-0">
          <div class="flex flex-col min-w-0 flex-1">
            <div class="flex items-center justify-between gap-gutter-xs">
              <h3 class="font-title text-label-lg lg:text-title-md text-dark-on-surface truncate">${m.name.split(' ').slice(-1)[0]}</h3>
              <span class="font-mono text-[11px] lg:text-mono-sm ${m.awakened ? 'text-gold font-bold' : 'text-dark-secondary'} tabular-nums">${m.awakened ? '★' : `${m.progress}/${m.dreamTarget}`}</span>
            </div>
            <span class="font-label text-[10px] lg:text-label-sm text-dark-tertiary truncate">${lm.role}</span>
          </div>
        </header>
        <p class="font-body text-[11px] lg:text-body-sm text-dark-on-surface text-pretty leading-snug">
          ${isSilenced ? t('silencedLucci') : m.awakened ? lm.awakenedText : lm.effectText}
        </p>
        <div class="flex items-center justify-between gap-1 pt-0.5">
          ${slotPillsHtml}
          <div class="flex gap-1">
            ${i > 0 ? `<button data-move="-1" type="button" class="px-1.5 py-0.5 rounded bg-dark-surface-container text-[10px] text-dark-on-surface-variant hover:text-gold cursor-pointer">◀</button>` : ''}
            ${i < state.crew.length - 1 ? `<button data-move="1" type="button" class="px-1.5 py-0.5 rounded bg-dark-surface-container text-[10px] text-dark-on-surface-variant hover:text-gold cursor-pointer">▶</button>` : ''}
          </div>
        </div>
      `;
      slot.querySelectorAll('button[data-move]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const dir = Number(btn.dataset.move);
          const tmp = state.crew[i];
          state.crew[i] = state.crew[i + dir];
          state.crew[i + dir] = tmp;
          renderCombat();
        });
      });
    }
    crewGrid.appendChild(slot);
  }

  // Captain Power (icon-only circle)
  const capBtn = $('captain-power-btn');
  const capInfo = tCaptain(CAPTAINS[state.captainId]);
  capBtn.dataset.tipTitle = `${capInfo.name} — ${capInfo.activeName}`;
  capBtn.dataset.tip = capInfo.activeDesc;
  capBtn.innerHTML = `<span class="material-symbols-outlined text-[16px]" aria-hidden="true">${CAPTAINS[state.captainId]?.icon || 'electric_bolt'}</span>`;
  if (CAPTAINS[state.captainId]?.isPassiveOnly) {
    capBtn.disabled = true;
  } else if (state.captainId === 'law') {
    capBtn.disabled = c.captainUsed || c.drawPile.length === 0;
  } else {
    capBtn.disabled = c.captainUsed;
  }

  // Haki
  $('haki-obs-btn').disabled = state.hakiTokens < 2 || c.drawPile.length === 0;
  $('haki-arm-grd-btn').disabled = state.hakiTokens < 1 || c.armamentActive;
  $('haki-conq-btn').disabled = state.hakiTokens < 3 || c.conquerorActive || !c.enemy.rule;

  // Devil Fruits (icon-only circles)
  const fruitBar = $('devil-fruit-bar');
  fruitBar.innerHTML = '';
  $('fruit-target-banner').hidden = c.mode !== 'feed_fruit';
  state.fruits.forEach((fId, idx) => {
    const f = tFruit(DEVIL_FRUITS[fId]);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.ariaLabel = f.name;
    btn.className = `w-8 h-8 rounded-full inline-flex items-center justify-center border cursor-pointer ${f.badge}`;
    btn.innerHTML = `<span class="material-symbols-outlined text-[16px]" aria-hidden="true">${FRUIT_ICONS[fId] || 'eco'}</span>`;
    btn.dataset.tipTitle = f.name;
    btn.dataset.tip = `${f.cardEffect} ${t('feedFruitTipSuffix')}`;
    btn.addEventListener('click', () => {
      c.mode = c.mode === 'feed_fruit' && c.activeFruitIdx === idx ? null : 'feed_fruit';
      c.activeFruitIdx = c.mode === 'feed_fruit' ? idx : null;
      $('skills-drawer-shell')?.removeAttribute('data-mobile-open');
      renderCombat();
    });
    fruitBar.appendChild(btn);
  });

  // Usopp Lie (always clickable even when cards are already selected)
  const hasUsopp = state.crew.some((m, idx) => m.id === 'usopp' && !silencedSlots.has(idx));
  $('usopp-lie-btn').hidden = !hasUsopp || c.isFirstFightTutorial;
  $('usopp-lie-btn').disabled = Boolean(c.animating);

  // Helper Bar
  const helperBar = $('mode-helper-bar');
  const helperText = $('mode-helper-text');
  const helperActions = $('mode-helper-actions');
  helperActions.innerHTML = '';
  if (c.mode === 'law_swap') {
    helperBar.hidden = false;
    helperText.textContent = t('lawSelectPrompt');
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'px-2.5 py-1 rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant cursor-pointer';
    cancel.textContent = t('cancelBtn');
    cancel.onclick = () => { c.mode = null; renderCombat(); };
    helperActions.appendChild(cancel);
  } else if (c.mode === 'buggy_chop') {
    helperBar.hidden = false;
    helperText.textContent = t('buggyPrompt');
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'px-2.5 py-1 rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant cursor-pointer';
    cancel.textContent = t('cancelBtn');
    cancel.onclick = () => { c.mode = null; renderCombat(); };
    helperActions.append(cancel);
  } else if (c.mode === 'usopp_pick_card') {
    helperBar.hidden = false;
    const usopp = state.crew.find((m) => m.id === 'usopp');
    helperText.textContent = t('usoppPickPrompt', { status: usopp?.awakened ? t('usoppAwkStatus') : t('usoppFailStatus') });
    if (Object.keys(c.lieOverrides || {}).length > 0) {
      const clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'px-2.5 py-1 rounded bg-dark-error-container text-dark-on-error-container font-label text-label-sm cursor-pointer';
      clr.textContent = t('clearLieBtn');
      clr.onclick = () => { c.lieOverrides = {}; c.mode = null; renderCombat(); };
      helperActions.appendChild(clr);
    }
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'px-2.5 py-1 rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant cursor-pointer';
    cancel.textContent = t('cancelBtn');
    cancel.onclick = () => { c.mode = null; renderCombat(); };
    helperActions.appendChild(cancel);
  } else {
    helperBar.hidden = true;
  }

  // Live Preview Readout (using precomputed guardRes & preview)
  $('selected-count').textContent = `${selectedCards.length} / ${maxSelect}`;
  $('preview-guard').textContent = guardRes.guard;
  $('preview-strike-val').textContent = previewStrike;
  $('preview-guard-box').className = `rounded-md px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs border ${
    blocked
      ? 'bg-dark-secondary-container/40 border-dark-secondary/40 text-dark-secondary'
      : 'bg-dark-error-container/50 border-dark-error text-dark-error'
  }`;

  if (preview) {
    const lh = tHand(preview.handType);
    $('preview-hand-name').textContent = `${lh.name} (${selectedCards.length}/${maxSelect})`;
    $('preview-power').textContent = preview.power;
    $('preview-will').textContent = preview.will;
    $('preview-damage').textContent = '???';
    const dreamHints = [];
    if (preview.isBladeAttack) {
      dreamHints.push(c.isBoss ? t('zoroDreamHintBoss') : t('zoroDreamHintNormal'));
    }
    if (preview.isAllBlue) dreamHints.push(t('sanjiDreamHint'));
    $('preview-dream-hint').textContent = dreamHints.join(' · ') || (blocked ? t('guardBlocksStrike') : t('guardBelowStrike', { n: hullDmg }));

    const lv = state.handLevels[preview.handType.id] || 0;
    const extraCount = selectedCards.length - preview.scoringIndices.length;
    const parts = [
      `<span class="text-dark-on-surface font-semibold">${lh.name}${lv > 0 ? ` Lv.${lv + 1}` : ''}</span> <span class="text-dark-on-surface-variant font-mono">(${preview.baseComboPower}×${preview.baseComboWill})</span>`,
    ];
    for (const [slotIdx, buff] of activeCrewBuffs.entries()) {
      const m = state.crew[slotIdx];
      if (!m) continue;
      const shortName = m.name.split(' ').slice(-1)[0];
      parts.push(`<span class="text-gold font-mono">${shortName} ${buff.full}</span>`);
    }
    if (c.luffyDoubleWill) parts.push(`<span class="text-gold font-mono">${t('gear2Tag')}</span>`);
    if (c.whitebeardQuake) parts.push(`<span class="text-gold font-mono">Quake Punch ↻ ×2</span>`);
    if (c.kidDamnedPunk && keptCards.length > 0) parts.push(`<span class="text-gold font-mono">Damned Punk +${keptCards.length * 6} PWR</span>`);
    if (c.rogerDivine) parts.push(`<span class="text-gold font-mono">Divine Departure (+3 Will)</span>`);
    if (preview.pressWillMult > 1) parts.push(`<span class="text-dark-tertiary font-mono font-bold">Press ×${preview.pressWillMult} Will</span>`);
    if (extraCount > 0) parts.push(`<span class="text-dark-on-surface-variant">${t('extraCountTag', { n: extraCount })}</span>`);
    const boundBadge = preview.anyBoundInAttack
      ? ` <span class="inline-flex items-center px-2 py-0.5 rounded-full bg-dark-primary-container text-dark-on-primary-container text-[10px] font-bold">${t('boundBadge')}</span>`
      : '';
    $('preview-breakdown').innerHTML = `<span class="text-[11px] leading-snug">${parts.join(' <span class="text-dark-outline">·</span> ')}</span>${boundBadge}`;
  } else {
    $('preview-hand-name').textContent = t('selectCards');
    $('preview-power').textContent = '0';
    $('preview-will').textContent = '0';
    $('preview-damage').textContent = '0';
    const armedTags = [];
    if (c.luffyDoubleWill) armedTags.push(`<span class="text-gold font-mono">${t('gear2Tag')}</span>`);
    if (c.whitebeardQuake) armedTags.push(`<span class="text-gold font-mono">Quake Punch ↻ ×2</span>`);
    if (c.kidDamnedPunk) armedTags.push(`<span class="text-gold font-mono">Damned Punk (+6 PWR/kept)</span>`);
    if (c.rogerDivine) armedTags.push(`<span class="text-gold font-mono">Divine Departure (All Score · +3 Will)</span>`);
    $('preview-breakdown').innerHTML = armedTags.length > 0
      ? `<span class="text-[11px] leading-snug">${armedTags.join(' <span class="text-dark-outline">·</span> ')}</span>`
      : `<span class="text-[11px] text-dark-on-surface-variant">${t('playedAttackKeptGuard')}</span>`;
    $('preview-dream-hint').textContent = blocked ? t('guardBlocksStrike') : t('guardBelowStrike', { n: hullDmg });
  }

  // Doflamingo / Gunko mark requirement check
  const missingMarked =
    bossRuleActive &&
    (c.enemy.rule?.id === 'doflamingo_rule' || c.enemy.rule?.id === 'gunko_rule') &&
    c.markedUids.some((uid) => !c.selectedUids.includes(uid));

  $('attack-btn').disabled =
    Boolean(c.animating) ||
    selectedCards.length === 0 ||
    selectedCards.length > maxSelect ||
    c.attacksLeft <= 0 ||
    c.mode !== null ||
    missingMarked;
  $('redraw-count').textContent = c.redrawUids.length;
  $('maneuver-btn').disabled = Boolean(c.animating) || c.redrawUids.length === 0 || c.maneuversLeft <= 0 || c.mode !== null;

  // Render 8-card Fanned Hand (5:7 aspect ratio)
  $('hand-count').textContent = c.hand.length;
  const sortRankBtn = $('sort-rank-btn');
  const sortSuitBtn = $('sort-suit-btn');
  const activeSortCls = 'inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-gold-container text-on-gold-container font-label text-label-sm border border-gold cursor-pointer';
  const idleSortCls = 'inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container-high text-dark-on-surface font-label text-label-sm border border-dark-outline-variant hover:bg-dark-surface-bright transition-colors duration-state-change ease-state-change cursor-pointer';
  if (sortRankBtn) {
    const on = state.handSortMode === 'rank';
    sortRankBtn.className = on ? activeSortCls : idleSortCls;
    sortRankBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  if (sortSuitBtn) {
    const on = state.handSortMode === 'suit';
    sortSuitBtn.className = on ? activeSortCls : idleSortCls;
    sortSuitBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  const handEl = $('hand-cards');
  handEl.innerHTML = '';
  const totalHand = c.hand.length;
  const mid = (totalHand - 1) / 2;

  // Responsive card fan geometry: Z Fold 7 Closed (<520px), Z Fold 7 Open (520-1023px), Desktop (1024px+)
  const vw = window.innerWidth;
  const isClosedMobile = vw < 520;
  const isFoldOpen = vw >= 520 && vw < 1024;
  const cardWidthCls = isClosedMobile ? 'w-[64px] p-1' : isFoldOpen ? 'w-24 p-1.5' : 'w-28 p-gutter-sm';
  const overlapPx = isClosedMobile ? -18 : isFoldOpen ? -14 : -18;
  const angleStep = isClosedMobile ? 1.8 : isFoldOpen ? 2.6 : 3.2;
  const arcStep = isClosedMobile ? 1.1 : isFoldOpen ? 1.7 : 2.2;
  const rankTextCls = isClosedMobile ? 'text-title-md' : 'text-headline-md';
  const cornerIconCls = isClosedMobile ? 'w-3 h-3' : 'w-4 h-4';
  const centerIconCls = isClosedMobile ? 'w-6 h-6' : isFoldOpen ? 'w-8 h-8' : 'w-9 h-9';
  const heartCenterIconCls = isClosedMobile ? 'w-7 h-7' : isFoldOpen ? 'w-10 h-10' : 'w-11 h-11';

  // Update mobile Tap Mode buttons
  const tapPlayBtn = $('tap-mode-play-btn');
  const tapRedrawBtn = $('tap-mode-redraw-btn');
  if (tapPlayBtn && tapRedrawBtn) {
    const isRedrawMode = state.mobileTapMode === 'redraw';
    tapPlayBtn.className = `px-2 py-0.5 rounded cursor-pointer ${!isRedrawMode ? 'bg-gold text-on-gold font-bold' : 'text-dark-on-surface-variant'}`;
    tapRedrawBtn.className = `px-2 py-0.5 rounded cursor-pointer ${isRedrawMode ? 'bg-dark-secondary-container text-dark-on-secondary-container font-bold' : 'text-dark-on-surface-variant'}`;
  }

  c.hand.forEach((card, idx) => {
    const cardFruits = getCardFruits(card);
    const opOpActive = cardFruits.includes('op_op') && !globalFruitsOff && (!card.debuff || c.armamentActive);
    const cloneActive = cardFruits.includes('clone_clone') && !globalFruitsOff && (!card.debuff || c.armamentActive);
    const suitKey = opOpActive && card.chosenSuit ? card.chosenSuit : card.suit;
    const suitInfo = SUITS[suitKey];
    const isSelected = c.selectedUids.includes(card.uid);
    const isRedraw = c.redrawUids.includes(card.uid);
    const isLawPick = c.mode === 'law_swap' && (c.lawSwapUids || []).includes(card.uid);
    const isMarked = c.markedUids.includes(card.uid);
    const baseShownRank = cloneActive && card.chosenRank ? card.chosenRank : card.rank;
    const lieRank = hasActiveUsopp ? c.lieOverrides[card.uid] : null;
    const displayRank = lieRank ? `${rankLabel(lieRank)}*` : cloneActive && card.chosenRank ? `${rankLabel(card.chosenRank)}≈` : rankLabel(card.rank);
    const isScoring = preview && isSelected && preview.scoringSet.has(selectedCards.findIndex((sc) => sc.uid === card.uid));
    const cardTriggerCount =
      preview && isSelected ? preview.cardSteps.filter((st) => st.uid === card.uid).length : 0;
    const isRetriggered = cardTriggerCount >= 2;
    const retriggerSources = [];
    if (isRetriggered) {
      if (preview.cardSteps.some((st) => st.uid === card.uid && st.brookSlotIdx >= 0)) retriggerSources.push('Brook');
      if (cardFruits.includes('tremor_tremor') && !globalFruitsOff && (!card.debuff || c.armamentActive)) retriggerSources.push('Tremor-Tremor');
      if (c.whitebeardQuake) retriggerSources.push('Whitebeard Quake Punch');
    }
    const retriggerTip = retriggerSources.length > 0
      ? `Activates ${cardTriggerCount}× (${retriggerSources.join(' + ')})`
      : t('tipBrookBody');
    const isKidKeptBuff = Boolean(c.kidDamnedPunk && !isSelected);
    const effRank = lieRank || baseShownRank;
    const baseRawPwr = rankPower(effRank);
    let hoverPwr = baseRawPwr + (card.bonusPower || 0);
    const cardIsBound = Boolean(card.debuff && !c.armamentActive);
    if (cardIsBound || (bossRuleActive && c.enemy.rule?.id === 'arlong_rule' && suitKey === 'berries')) {
      hoverPwr = 0;
    } else {
      if (!globalFruitsOff && cardFruits.length >= 2) hoverPwr += 15;
      if (!globalFruitsOff && cardFruits.includes('magnet_magnet')) {
        const sameSuitKept = keptCards.filter((kc) => {
          const ks = getCardFruits(kc).includes('op_op') && !globalFruitsOff && (!kc.debuff || c.armamentActive) && kc.chosenSuit ? kc.chosenSuit : kc.suit;
          return ks === suitKey && kc.uid !== card.uid;
        }).length;
        hoverPwr += sameSuitKept * 4;
      }
      if (bossRuleActive && c.enemy.rule?.id === 'alvida_rule' && effRank % 2 === 1) {
        hoverPwr = Math.max(1, hoverPwr - 2);
      }
      const hasDoubleSuitCrew = state.crew.some((m, sIdx) => {
        if (silencedSlots.has(sIdx) || !m.awakened) return false;
        if (m.id === 'zoro' && suitKey === 'blades') return true;
        if (m.id === 'ace' && suitKey === 'hearts') return true;
        if (m.id === 'chopper' && suitKey === 'fists' && state.hull >= state.maxHull) return true;
        return false;
      });
      if (hasDoubleSuitCrew && !preview?.anyBoundInAttack) hoverPwr *= 2;
    }
    const hoverPwrCls =
      hoverPwr < baseRawPwr
        ? 'border-dark-error text-dark-error'
        : hoverPwr > baseRawPwr
        ? 'border-gold text-gold'
        : 'border-dark-secondary/70 text-dark-secondary';

    const offset = idx - mid;
    const angle = offset * angleStep;
    const arcY = Math.abs(offset) * Math.abs(offset) * arcStep;
    const liftY = isSelected ? arcY - (isClosedMobile ? 16 : 22) : isRedraw ? arcY - 10 : arcY;

    const wrapper = document.createElement('div');
    wrapper.className = 'group relative transition-transform duration-card-hover ease-card-hover hover:!z-50';
    wrapper.style.marginLeft = idx === 0 ? '0px' : `${overlapPx}px`;
    wrapper.style.zIndex = isSelected ? String(30 + idx) : isRedraw ? String(20 + idx) : String(10 + idx);
    wrapper.style.transform = `rotate(${angle.toFixed(1)}deg) translateY(${liftY.toFixed(1)}px)`;

    const el = document.createElement('div');
    el.dataset.uid = card.uid;
    el.style.touchAction = 'none';
    el.className = [
      `relative ${cardWidthCls} aspect-[5/7] rounded-md bg-card-face text-card-ink shadow-2xl flex flex-col justify-between text-left transition-transform duration-card-hover ease-card-hover select-none cursor-pointer`,
      card.debuff
        ? 'border-2 border-dark-primary-container'
        : isLawPick
        ? 'border-2 border-dark-secondary ring-2 ring-dark-secondary -translate-y-2'
        : isSelected
        ? 'border-2 border-gold ring-2 ring-gold -translate-y-2'
        : isRedraw
        ? 'border-2 border-dark-secondary ring-2 ring-dark-secondary -translate-y-1'
        : isMarked
        ? 'border-2 border-dark-primary'
        : 'border-2 border-dark-outline-variant hover:-translate-y-3',
    ].join(' ');

    const suitLabel = tSuitName(suitKey);
    const fruitObjs = cardFruits.map((fid) => DEVIL_FRUITS[fid] ? tFruit(DEVIL_FRUITS[fid]) : null).filter(Boolean);
    const fruitObj = fruitObjs[0] || null;
    const fruitBadgeHtml = [...fruitObjs]
      .reverse()
      .map(
        (f) =>
          `<span class="text-[8px] sm:text-[9px] font-bold px-1 py-0.5 rounded bg-gold-container text-on-gold-container truncate max-w-[54px] sm:max-w-[66px] leading-tight" data-tip-title="${f.name}" data-tip="${f.cardEffect}">${f.short}</span>`
      )
      .join('');
    const debuffObj = card.debuff ? tDebuff(DEBUFF_TYPES[card.debuff]) : null;
    const previewComboName = preview?.handType ? tHand(preview.handType).name : '';

    el.innerHTML = `
      <span class="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-100 absolute -top-7 left-1/2 -translate-x-1/2 z-50 px-2 py-0.5 rounded-full bg-dark-surface-container-lowest border ${hoverPwrCls} font-mono text-[11px] font-bold shadow-xl whitespace-nowrap">+${hoverPwr}</span>
      <header class="relative z-10 flex items-start justify-between w-full">
        <div class="flex flex-col items-center gap-0.5 leading-none">
          ${cloneActive
            ? `<button data-rank-cycle="1" type="button" class="font-headline ${rankTextCls} leading-none ${suitInfo.color} tabular-nums px-0.5 rounded bg-gold/25 border border-gold cursor-pointer" data-tip-title="${fruitObj?.name || 'Clone-Clone'}" data-tip="${t('tipCloneRank')}">${displayRank}</button>`
            : `<span class="font-headline ${rankTextCls} leading-none ${suitInfo.color} tabular-nums">${displayRank}</span>`}
          <button data-suit-cycle="1" type="button" class="inline-flex items-center justify-center ${opOpActive ? 'p-0.5 rounded bg-dark-secondary/20 border border-dark-secondary cursor-pointer' : ''}" data-tip-title="${suitLabel}" data-tip="${opOpActive ? t('tipOpOpSuit') : t('suitSuffix', { name: suitLabel })}"><img src="${suitInfo.icon}" alt="${suitLabel}" class="${cornerIconCls} object-contain pointer-events-none select-none"></button>
        </div>
      </header>
      <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5">
        <img src="${suitInfo.icon}" alt="${suitLabel}" class="${suitKey === 'hearts' ? heartCenterIconCls : centerIconCls} object-contain select-none">
        ${isRetriggered ? `<span class="pointer-events-auto font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-gold-container text-gold border border-gold/50 font-bold" data-tip-title="↻ ×${cardTriggerCount}" data-tip="${retriggerTip}">↻ ×${cardTriggerCount}</span>` : ''}
        ${isKidKeptBuff ? `<span class="pointer-events-auto font-mono text-[9px] px-1.5 py-0.5 rounded-full bg-gold-container text-on-gold-container border border-gold/50 font-bold" data-tip-title="Damned Punk" data-tip="Adds +6 Power to your next attack while kept in hand.">+6 PWR</span>` : ''}
        ${card.buggyDoubled ? `<span class="pointer-events-auto font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-gold text-on-gold font-bold" data-tip-title="${t('tipBuggyTitle')}" data-tip="${t('tipBuggyBody')}">×2</span>` : ''}
        ${card.bonusPower > 0 ? `<span class="pointer-events-auto font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-dark-secondary-container text-dark-on-secondary-container font-bold" data-tip-title="${t('tipBonusPwrTitle')}" data-tip="${t('tipBonusPwrBody', { n: card.bonusPower })}">+${card.bonusPower}</span>` : ''}
        ${debuffObj ? `<span class="pointer-events-auto font-label text-[10px] px-1 rounded bg-dark-primary-container text-dark-on-primary-container" data-tip-title="${debuffObj.name}" data-tip="${debuffObj.desc}">${t('boundBadge')}</span>` : ''}
        ${isMarked ? `<span class="pointer-events-auto font-label text-[10px] px-1 rounded bg-dark-error-container text-dark-on-error-container" data-tip-title="${t('tipMarkedTitle')}" data-tip="${t('tipMarkedBody')}">${t('markedBadge')}</span>` : ''}
      </div>
      <footer class="relative z-10 flex items-end justify-between w-full gap-0.5">
        <div class="flex flex-col items-start gap-0.5 min-w-0">
          ${fruitBadgeHtml}
          ${isScoring
            ? `<span class="font-label text-[10px] font-bold uppercase px-1 rounded bg-gold text-on-gold leading-tight">${t('scoreBadge')}</span>`
            : isSelected
            ? `<span class="font-label text-[10px] font-bold uppercase text-card-muted leading-tight" data-tip-title="${t('tipExtraTitle')}" data-tip="${t('tipExtraBody', { combo: previewComboName })}">${t('extraBadge')}</span>`
            : isRedraw
            ? `<span class="font-label text-[10px] font-bold uppercase text-suit-blades leading-tight">${t('redrawBadge')}</span>`
            : ''}
        </div>
        <img src="${suitInfo.icon}" alt="${suitLabel}" class="${cornerIconCls} object-contain pointer-events-none select-none shrink-0">
      </footer>
    `;

    const suitBtn = el.querySelector('[data-suit-cycle]');
    if (opOpActive) {
      suitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cur = card.chosenSuit || card.suit;
        const nextIdx = (SUIT_ORDER.indexOf(cur) + 1) % SUIT_ORDER.length;
        card.chosenSuit = SUIT_ORDER[nextIdx];
        renderCombat();
      });
    }
    const rankBtn = el.querySelector('[data-rank-cycle]');
    if (cloneActive && rankBtn) {
      rankBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const handRanks = [...new Set(c.hand.map((x) => x.rank))].sort((a, b) => b - a);
        const cur = card.chosenRank || card.rank;
        const idxR = handRanks.indexOf(cur);
        const nextRank = handRanks[(idxR + 1) % handRanks.length] || card.rank;
        card.chosenRank = nextRank === card.rank ? null : nextRank;
        audio.play('card_slot');
        renderCombat();
      });
    }

    let gestureHandled = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest?.('[data-suit-cycle]') || e.target.closest?.('[data-rank-cycle]')) return;
      if (c.animating) return;

      gestureHandled = false;
      const startX = e.clientX;
      const startY = e.clientY;
      const pid = e.pointerId;
      const fromIdx = idx;

      let dragMode = false;
      let ghost = null;
      let hoverIdx = fromIdx;
      let offsetX = 0;
      let offsetY = 0;
      let slotEls = [];

      const clearShakes = () => {
        slotEls.forEach((item) => {
          item.cardEl.classList.remove('animate-obs-shake', 'border-gold', 'ring-2', 'ring-gold/60');
        });
      };

      const startDrag = (curX, curY) => {
        if (dragMode) return;
        dragMode = true;
        gestureHandled = true;
        const rect = el.getBoundingClientRect();
        offsetX = curX - rect.left;
        offsetY = curY - rect.top;

        slotEls = [...handEl.children].map((w, j) => ({
          idx: j,
          wrapper: w,
          cardEl: w.querySelector('[data-uid]'),
        })).filter((x) => x.cardEl);

        ghost = el.cloneNode(true);
        ghost.className = `fixed z-[120] pointer-events-none ${cardWidthCls} aspect-[5/7] rounded-md bg-card-face text-card-ink border-2 border-gold ring-2 ring-gold shadow-2xl flex flex-col justify-between select-none`;
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ghost.style.left = `${rect.left}px`;
        ghost.style.top = `${rect.top}px`;
        ghost.style.transform = 'scale(1.1) rotate(-3deg)';
        document.body.appendChild(ghost);

        el.classList.add('opacity-30', 'border-dashed');
        audio.play('card_slot');
      };

      const holdTimer = setTimeout(() => {
        startDrag(startX, startY);
      }, 220);

      const onMove = (ev) => {
        if (ev.pointerId !== pid) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;

        if (!dragMode) {
          // Vertical swipe cancels hold-to-drag so Swipe ↑/↓ still feels instant
          if (Math.abs(dy) >= 18 && Math.abs(dy) > Math.abs(dx)) {
            clearTimeout(holdTimer);
            return;
          }
          // Horizontal drag immediately starts reordering
          if (Math.abs(dx) >= 18 && Math.abs(dx) > Math.abs(dy)) {
            clearTimeout(holdTimer);
            startDrag(ev.clientX, ev.clientY);
          } else {
            return;
          }
        }

        ghost.style.left = `${ev.clientX - offsetX}px`;
        ghost.style.top = `${ev.clientY - offsetY}px`;

        let found = fromIdx;
        let bestDist = Infinity;
        for (const item of slotEls) {
          const r = item.wrapper.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const dist = Math.abs(ev.clientX - cx);
          if (dist < bestDist) {
            bestDist = dist;
            found = item.idx;
          }
        }

        if (found !== hoverIdx) {
          clearShakes();
          hoverIdx = found;
          if (hoverIdx !== fromIdx && slotEls[hoverIdx]) {
            slotEls[hoverIdx].cardEl.classList.add('animate-obs-shake', 'border-gold', 'ring-2', 'ring-gold/60');
            audio.play('card_hover', 1.0, 0.35);
          }
        }
      };

      const cleanup = () => {
        clearTimeout(holdTimer);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        if (ghost) ghost.remove();
        clearShakes();
        el.classList.remove('opacity-30', 'border-dashed');
      };

      const onUp = (ev) => {
        if (ev.pointerId !== pid) return;
        cleanup();
        if (dragMode) {
          if (hoverIdx !== fromIdx) {
            const [moved] = c.hand.splice(fromIdx, 1);
            c.hand.splice(hoverIdx, 0, moved);
            state.handSortMode = 'none'; // Turn off Sort filter once player manually repositions
            audio.play('card_slot');
            renderCombat();
          }
          return;
        }
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.abs(dy) >= 22 && Math.abs(dy) > Math.abs(dx)) {
          gestureHandled = true;
          if (dy > 0) {
            onCardRightClick(card); // Drag/Swipe DOWN -> toggle Redraw
          } else {
            onCardClick(card); // Drag/Swipe UP -> toggle Play
          }
        }
      };

      const onCancel = (ev) => {
        if (ev.pointerId !== pid) return;
        cleanup();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    });

    el.addEventListener('click', () => {
      if (gestureHandled) {
        gestureHandled = false;
        return;
      }
      onCardClick(card);
    });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      onCardRightClick(card);
    });
    wrapper.appendChild(el);
    handEl.appendChild(wrapper);
  });

  saveGameState();
}

function onCardClick(card) {
  const c = state.combat;
  if (!c) return;
  if (c.mode === 'feed_fruit') {
    feedFruitToCard(card);
    return;
  }
  if (c.mode === 'usopp_pick_card') {
    openUsoppLieModal(card);
    return;
  }
  if (c.mode === 'buggy_chop') {
    executeBuggyChop(card);
    return;
  }
  if (c.mode === 'law_swap') {
    openLawDeckModal(card);
    return;
  }
  c.redrawUids = c.redrawUids.filter((id) => id !== card.uid);
  const attackNum = (c.maxAttacks || 4) + 1 - c.attacksLeft;
  const bossRuleActive = isBossRuleActiveForAttack(c.enemy.rule, attackNum, state.crew, c.conquerorActive);
  const maxSelect = getMaxSelect(c, bossRuleActive);
  const idx = c.selectedUids.indexOf(card.uid);
  if (idx >= 0) {
    c.selectedUids.splice(idx, 1);
    audio.play('card_unslot');
  } else if (c.selectedUids.length < maxSelect) {
    c.selectedUids.push(card.uid);
    audio.play('card_slot');
  }
  renderCombat();
}

function onCardRightClick(card) {
  const c = state.combat;
  if (!c || c.mode !== null) return;
  if (c.markedUids.includes(card.uid)) {
    const el = $('hand-cards')?.querySelector(`[data-uid="${card.uid}"]`);
    if (el) pulseEl(el);
    return;
  }
  c.selectedUids = c.selectedUids.filter((id) => id !== card.uid);
  const idx = c.redrawUids.indexOf(card.uid);
  if (idx >= 0) {
    c.redrawUids.splice(idx, 1);
    audio.play('card_unslot');
  } else if (c.redrawUids.length < 5) {
    c.redrawUids.push(card.uid);
    audio.play('discard_select');
  }
  renderCombat();
}

function feedFruitToCard(card) {
  const c = state.combat;
  const fruitId = state.fruits[c.activeFruitIdx];
  const existingFruits = getCardFruits(card);
  const maxFruits = state.captainId === 'blackbeard' ? 2 : 1;

  if (fruitId === 'chop_chop') {
    if (card.rank < 6) {
      const el = $('hand-cards')?.querySelector(`[data-uid="${card.uid}"]`);
      if (el) pulseEl(el);
      addLog('Chop-Chop Fruit requires a card of value 6 or higher!');
      return;
    }
    state.fruits.splice(c.activeFruitIdx, 1);
    c.mode = null;
    c.activeFruitIdx = null;
    state.fruitsFedInRun = (state.fruitsFedInRun || 0) + 1;
    if (state.fruitsFedInRun >= 3) unlockCaptain('blackbeard');

    if (existingFruits.length >= maxFruits) {
      audio.play('defeat');
      c.hand = c.hand.filter((x) => x.uid !== card.uid);
      state.deck = state.deck.filter((x) => x.uid !== card.uid);
      c.selectedUids = c.selectedUids.filter((id) => id !== card.uid);
      c.redrawUids = c.redrawUids.filter((id) => id !== card.uid);
      addLog(`Fed too many Devil Fruits (${existingFruits.length + 1}) to ${rankLabel(card.rank)} — card was DESTROYED!`);
      renderCombat();
      return;
    }

    const updatedFruits = [...existingFruits, 'chop_chop'];
    const half = Math.max(3, Math.floor(rankPower(card.rank) / 2));
    const c1 = { ...card, uid: nextUid('chop'), rank: half, devilFruit: updatedFruits[0], devilFruits: [...updatedFruits] };
    const c2 = { ...card, uid: nextUid('chop'), rank: half, devilFruit: updatedFruits[0], devilFruits: [...updatedFruits] };
    const hIdx = c.hand.findIndex((x) => x.uid === card.uid);
    if (hIdx >= 0) c.hand.splice(hIdx, 1, c1, c2);
    const dIdx = state.deck.findIndex((x) => x.uid === card.uid);
    if (dIdx >= 0) state.deck.splice(dIdx, 1, { ...c1, devilFruits: [...updatedFruits] }, { ...c2, devilFruits: [...updatedFruits] });
    c.selectedUids = c.selectedUids.filter((id) => id !== card.uid);
    c.redrawUids = c.redrawUids.filter((id) => id !== card.uid);
    applyHandSort(c.hand);
    audio.play('guard_break');
    addLog(`Chop-Chop Fruit: Split ${rankLabel(card.rank)}${SUITS[card.suit].symbol} into two permanent ${rankLabel(half)}${SUITS[card.suit].symbol}s!`);
    renderCombat();
    return;
  }

  state.fruits.splice(c.activeFruitIdx, 1);
  c.mode = null;
  c.activeFruitIdx = null;
  state.fruitsFedInRun = (state.fruitsFedInRun || 0) + 1;
  if (state.fruitsFedInRun >= 3) unlockCaptain('blackbeard');

  if (existingFruits.length >= maxFruits) {
    audio.play('defeat');
    c.hand = c.hand.filter((x) => x.uid !== card.uid);
    state.deck = state.deck.filter((x) => x.uid !== card.uid);
    c.selectedUids = c.selectedUids.filter((id) => id !== card.uid);
    addLog(`Fed too many Devil Fruits (${existingFruits.length + 1}) to ${rankLabel(card.rank)} — card was DESTROYED!`);
  } else {
    const updatedFruits = [...existingFruits, fruitId];
    card.devilFruits = updatedFruits;
    card.devilFruit = updatedFruits[0];
    const deckCard = state.deck.find((x) => x.uid === card.uid);
    if (deckCard) {
      deckCard.devilFruits = [...updatedFruits];
      deckCard.devilFruit = updatedFruits[0];
    }
    audio.play('relic_trigger');
    addLog(`Fed ${DEVIL_FRUITS[fruitId].name} to ${rankLabel(card.rank)}${SUITS[card.suit].symbol}!`);
  }
  renderCombat();
}

function openLawDeckModal(handCard) {
  const c = state.combat;
  if (!c || !handCard || c.drawPile.length === 0) return;
  const modal = $('law-deck-modal');
  const grid = $('law-deck-cards');
  const sub = $('law-deck-subtitle');
  if (!modal || !grid) return;

  const hSuit = SUITS[handCard.suit];
  if (sub) {
    sub.textContent = t('lawModalSub', { card: `${rankLabel(handCard.rank)}${hSuit.symbol}` });
  }

  // Sort by suit then rank descending so the popup NEVER reveals draw order
  const sortedDeck = [...c.drawPile].sort(
    (a, b) => SUIT_ORDER.indexOf(a.suit) - SUIT_ORDER.indexOf(b.suit) || b.rank - a.rank
  );

  grid.innerHTML = '';
  sortedDeck.forEach((deckCard) => {
    const s = SUITS[deckCard.suit];
    const fruitObj = deckCard.devilFruit ? tFruit(DEVIL_FRUITS[deckCard.devilFruit]) : null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'relative w-16 sm:w-[70px] aspect-[5/7] rounded-md bg-card-face text-card-ink p-1.5 shadow-xl flex flex-col justify-between text-left transition-transform hover:-translate-y-1.5 cursor-pointer border-2 border-dark-outline-variant hover:border-dark-secondary';
    btn.innerHTML = `
      <header class="relative z-10 flex items-start justify-between w-full">
        <div class="flex flex-col items-center gap-0.5 leading-none">
          <span class="font-headline text-title-md leading-none ${s.color} tabular-nums">${rankLabel(deckCard.rank)}</span>
          <img src="${s.icon}" alt="${s.name}" class="w-3 h-3 object-contain pointer-events-none select-none">
        </div>
        ${fruitObj ? `<span class="text-[8px] font-bold px-1 py-0.5 rounded bg-gold-container text-on-gold-container truncate max-w-[34px]">${DEVIL_FRUITS[deckCard.devilFruit].short}</span>` : ''}
      </header>
      <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5">
        <img src="${s.icon}" alt="${s.name}" class="${deckCard.suit === 'hearts' ? 'w-8 h-8' : 'w-7 h-7'} object-contain select-none">
        ${deckCard.bonusPower > 0 ? `<span class="font-mono text-[9px] px-1 rounded-full bg-dark-secondary-container text-dark-on-secondary-container font-bold">+${deckCard.bonusPower}</span>` : ''}
      </div>
      <footer class="relative z-10 flex items-center justify-end w-full">
        <img src="${s.icon}" alt="${s.name}" class="w-3 h-3 object-contain pointer-events-none select-none">
      </footer>
    `;
    btn.addEventListener('click', () => {
      const hIdx = c.hand.findIndex((x) => x.uid === handCard.uid);
      const dIdx = c.drawPile.findIndex((x) => x.uid === deckCard.uid);
      if (hIdx < 0 || dIdx < 0) return;

      c.hand[hIdx] = deckCard;
      c.drawPile[dIdx] = handCard;

      // Preserve selection state if the swapped hand card was selected; clear redraw/mark/lie on old card
      const sIdx = c.selectedUids.indexOf(handCard.uid);
      if (sIdx >= 0) c.selectedUids[sIdx] = deckCard.uid;
      c.redrawUids = c.redrawUids.filter((id) => id !== handCard.uid);
      c.markedUids = c.markedUids.filter((id) => id !== handCard.uid);
      if (c.lieOverrides && c.lieOverrides[handCard.uid]) delete c.lieOverrides[handCard.uid];

      c.captainUsed = true;
      c.mode = null;
      modal.hidden = true;
      applyHandSort(c.hand);
      audio.play('synergy_bond', 1.0, 0.5);
      addLog(`Law Room: Swapped ${rankLabel(handCard.rank)}${hSuit.symbol} with ${rankLabel(deckCard.rank)}${s.symbol} from the deck!`);
      renderCombat();
      const newEl = $('hand-cards')?.querySelector(`[data-uid="${deckCard.uid}"]`);
      if (newEl) pulseEl(newEl);
    });
    grid.appendChild(btn);
  });

  modal.hidden = false;
}

function executeBuggyChop(targetCard) {
  const c = state.combat;
  const card = targetCard || c.hand.find((x) => x.uid === c.selectedUids[0]);
  if (!card || card.buggyDoubled) return;
  card.buggyDoubled = true;
  c.captainUsed = true;
  c.mode = null;
  audio.play('guard_break');
  addLog(`Buggy Chop: ${rankLabel(card.rank)}${SUITS[card.suit].symbol} now counts as TWO cards for combos this fight!`);
  renderCombat();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, scaledMs(ms)));
}

function floatNumberOn(el, text, pillClass = 'bg-gold text-on-gold') {
  if (!el) return;
  const badge = document.createElement('div');
  badge.className = `animate-mod-float pointer-events-none absolute -top-2 left-1/2 z-50 px-2 py-0.5 rounded-full ${pillClass} font-mono text-mono-sm font-bold shadow-lg whitespace-nowrap`;
  badge.textContent = text;
  el.appendChild(badge);
  setTimeout(() => badge.remove(), 760);
}

function pulseEl(el) {
  if (!el) return;
  el.classList.remove('animate-crew-pop');
  void el.offsetWidth;
  el.classList.add('animate-crew-pop');
}

async function animateCount(el, from, to, durationMs = 180) {
  if (!el || from === to) {
    if (el) el.textContent = to;
    return;
  }
  const steps = Math.min(12, Math.max(4, Math.abs(to - from)));
  const stepMs = Math.max(12, Math.floor(durationMs / steps));
  for (let i = 1; i <= steps; i++) {
    const val = Math.round(from + ((to - from) * i) / steps);
    el.textContent = val;
    await sleep(stepMs);
  }
  el.textContent = to;
}

async function flyNumberTo(sourceEl, targetEl, text, pillClass = 'bg-gold text-on-gold', durationMs = 130) {
  if (!sourceEl || !targetEl) return;
  const peekMs = scaledMs(45);
  const flyMs = scaledMs(durationMs);
  let sRect = sourceEl.getBoundingClientRect();
  if (sRect.width === 0 && sRect.height === 0) {
    const fallback = $('mobile-crew-avatars') || $('enemy-stage');
    if (fallback) sRect = fallback.getBoundingClientRect();
  }
  const tRect = targetEl.getBoundingClientRect();
  const startX = sRect.left + sRect.width / 2;
  const startY = sRect.top + 10;
  const peekY = sRect.top - 18;
  const endX = tRect.left + tRect.width / 2;
  const endY = tRect.top + tRect.height / 2;

  const badge = document.createElement('div');
  badge.className = `pointer-events-none fixed px-2.5 py-0.5 rounded-full ${pillClass} font-mono text-mono-sm font-bold border-2 border-dark-background shadow-2xl whitespace-nowrap`;
  badge.textContent = text;
  badge.style.zIndex = '5';
  badge.style.left = `${startX}px`;
  badge.style.top = `${startY}px`;
  badge.style.transform = 'translate(-50%, -50%) scale(0.8)';
  badge.style.transition = `top ${peekMs}ms ease-out, transform ${peekMs}ms ease-out`;
  document.body.appendChild(badge);

  // Peek up from behind the top edge of the card
  void badge.offsetWidth;
  badge.style.top = `${peekY}px`;
  badge.style.transform = 'translate(-50%, -50%) scale(1.15)';
  await new Promise((r) => setTimeout(r, peekMs + 5));

  // Bring to front and fly to the counter
  badge.style.zIndex = '120';
  badge.style.transition = `left ${flyMs}ms cubic-bezier(0.2, 0.8, 0.2, 1), top ${flyMs}ms cubic-bezier(0.2, 0.8, 0.2, 1), transform ${flyMs}ms ease-in, opacity ${flyMs}ms ease-in`;
  void badge.offsetWidth;
  badge.style.left = `${endX}px`;
  badge.style.top = `${endY}px`;
  badge.style.transform = 'translate(-50%, -50%) scale(0.85)';
  badge.style.opacity = '0.9';

  await new Promise((r) => setTimeout(r, flyMs));
  badge.remove();
}

async function playAttackSequence(res, hadArmamentPwr, hadGear2nd) {
  const handEl = $('hand-cards');
  const crewGrid = $('combat-crew-slots');
  const pwrEl = $('preview-power');
  const willEl = $('preview-will');
  const dmgEl = $('preview-damage');
  const coinsEl = $('combat-coins');

  let runningPwr = res.baseComboPower;
  let runningWill = 0;
  let runningCoins = state.coins;
  let pitch = 0.82;
  const tickSound = () => {
    audio.play('step_tick', pitch, 0.45);
    pitch = Math.min(1.95, pitch + 0.08);
  };

  const scoreCardAnim = (el) => {
    if (!el) return;
    el.classList.remove('animate-card-score');
    void el.offsetWidth;
    el.classList.add('animate-card-score');
  };

  const glowCardAnim = (el) => {
    if (!el) return;
    el.classList.remove('animate-card-glow');
    void el.offsetWidth;
    el.classList.add('animate-card-glow');
  };

  pwrEl.textContent = runningPwr;
  willEl.textContent = runningWill;
  dmgEl.textContent = '???';
  await sleep(35);

  // Order card steps strictly RIGHT TO LEFT by their visual position in hand
  const handOrder = new Map((state.combat?.hand || []).map((card, idx) => [card.uid, idx]));
  const rtlSteps = res.cardSteps
    .map((step, origIdx) => ({ step, origIdx, handIdx: handOrder.has(step.uid) ? handOrder.get(step.uid) : origIdx }))
    .sort((a, b) => b.handIdx - a.handIdx || (a.step.isRetrigger ? 1 : 0) - (b.step.isRetrigger ? 1 : 0))
    .map((x) => x.step);

  // PHASE 1: Card Power from RIGHT TO LEFT -> flies into #preview-power
  const keptCardsForAnim = (state.combat?.hand || []).filter((hc) => !(state.combat?.selectedUids || []).includes(hc.uid));
  for (let i = 0; i < rtlSteps.length; i++) {
    const step = rtlSteps[i];
    const cardEl = handEl?.querySelector(`[data-uid="${step.uid}"]`);
    const handCardObj = (state.combat?.hand || []).find((hc) => hc.uid === step.uid);
    // Magnet-Magnet: visually pull +4 from matching-suit kept cards into this card
    if (
      cardEl &&
      handCardObj &&
      !step.isRetrigger &&
      getCardFruits(handCardObj).includes('magnet_magnet') &&
      state.combat?.enemy?.rule?.id !== 'yami_darkness'
    ) {
      const magSuit = handCardObj.overrideSuit || handCardObj.suit;
      const matchingKept = keptCardsForAnim.filter((kc) => (kc.overrideSuit || kc.suit) === magSuit);
      if (matchingKept.length > 0) {
        const pullFlights = matchingKept.map((kc) => {
          const kcEl = handEl?.querySelector(`[data-uid="${kc.uid}"]`);
          if (kcEl) pulseEl(kcEl);
          return flyNumberTo(kcEl, cardEl, '🧲 +4', 'bg-slate-400 text-slate-950', 110);
        });
        audio.play('relic_trigger', 1.15, 0.35);
        await Promise.all(pullFlights);
      }
    }
    if (cardEl) scoreCardAnim(cardEl);
    if (step.isRetrigger && step.brookSlotIdx >= 0) {
      pulseEl(crewGrid?.children?.[step.brookSlotIdx]);
    }
    tickSound();
    await flyNumberTo(
      cardEl,
      pwrEl,
      step.isRetrigger ? `↻ +${step.powerAdded}` : `+${step.powerAdded}`,
      step.isRetrigger ? 'bg-gold text-on-gold' : 'bg-dark-secondary text-dark-on-secondary',
      125
    );
    const prevPwr = runningPwr;
    runningPwr += step.powerAdded;
    pulseEl(pwrEl);
    await animateCount(pwrEl, prevPwr, runningPwr, 65);
    await sleep(25);
  }

  // Eustass Kid Damned Punk: kept cards fire +6 PWR each into #preview-power
  if (state.combat?.kidDamnedPunk && keptCardsForAnim.length > 0) {
    const kidFlights = keptCardsForAnim.map((kc) => {
      const kcEl = handEl?.querySelector(`[data-uid="${kc.uid}"]`);
      if (kcEl) pulseEl(kcEl);
      return flyNumberTo(kcEl, pwrEl, '⚡ +6', 'bg-red-500 text-white', 120);
    });
    tickSound();
    await Promise.all(kidFlights);
    const prevPwr = runningPwr;
    runningPwr += keptCardsForAnim.length * 6;
    pulseEl(pwrEl);
    await animateCount(pwrEl, prevPwr, runningPwr, 75);
    await sleep(25);
  }

  if (hadArmamentPwr) {
    const prevPwr = runningPwr;
    runningPwr += 50;
    pulseEl(pwrEl);
    tickSound();
    await animateCount(pwrEl, prevPwr, runningPwr, 90);
    await sleep(30);
  }

  // PHASE 2: Combo Base Will divided across scoring cards (RIGHT TO LEFT) -> glows card & flies into #preview-will
  const nCards = Math.max(1, rtlSteps.length);
  const basePerCard = Math.floor(res.baseComboWill / nCards);
  let remainder = res.baseComboWill % nCards;

  for (let i = 0; i < rtlSteps.length; i++) {
    const share = basePerCard + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
    if (share <= 0) continue;

    const step = rtlSteps[i];
    const cardEl = handEl?.querySelector(`[data-uid="${step.uid}"]`);
    if (cardEl) glowCardAnim(cardEl);
    tickSound();
    await flyNumberTo(cardEl, willEl, `+${share} Will`, 'bg-dark-primary text-dark-on-primary', 125);
    const prevWill = runningWill;
    runningWill += share;
    pulseEl(willEl);
    await animateCount(willEl, prevWill, runningWill, 60);
    await sleep(25);
  }

  // PHASE 3: Crewmates (RIGHT TO LEFT across cards, 1 pop per trigger) -> flies off crewmate into #preview-will
  for (let i = 0; i < rtlSteps.length; i++) {
    const step = rtlSteps[i];
    for (const ct of step.crewTriggers) {
      const slotEl = crewGrid?.children?.[ct.slotIdx];
      if (slotEl) pulseEl(slotEl);
      tickSound();
      if (ct.willAdded > 0 && ct.coinsAdded > 0) {
        await Promise.all([
          flyNumberTo(slotEl, willEl, ct.label, 'bg-gold text-on-gold', 95),
          flyNumberTo(slotEl, coinsEl || willEl, ct.coinLabel || `+${ct.coinsAdded}c`, 'bg-gold-container text-on-gold-container border border-gold', 95),
        ]);
        const prevWill = runningWill;
        runningWill += ct.willAdded;
        runningCoins += ct.coinsAdded;
        pulseEl(willEl);
        if (coinsEl) {
          coinsEl.textContent = runningCoins;
          pulseEl(coinsEl);
        }
        await animateCount(willEl, prevWill, runningWill, 50);
      } else if (ct.willAdded > 0) {
        await flyNumberTo(slotEl, willEl, ct.label, 'bg-gold text-on-gold', 135);
        const prevWill = runningWill;
        runningWill += ct.willAdded;
        pulseEl(willEl);
        await animateCount(willEl, prevWill, runningWill, 65);
      } else if (ct.coinsAdded > 0) {
        await flyNumberTo(slotEl, coinsEl || willEl, ct.label, 'bg-gold text-on-gold', 95);
        runningCoins += ct.coinsAdded;
        if (coinsEl) {
          coinsEl.textContent = runningCoins;
          pulseEl(coinsEl);
        }
      }
      await sleep(30);
    }
  }

  // PHASE 3a: Flat Crewmates (Carrot, Bonney, Kuma, Rayleigh, Garp, Awakened Yamato)
  for (const fc of res.flatCrewSteps || []) {
    const slotEl = crewGrid?.children?.[fc.slotIdx];
    if (slotEl) pulseEl(slotEl);
    tickSound();
    const flights = [];
    if (fc.pwrAdded > 0) flights.push(flyNumberTo(slotEl, pwrEl, `+${fc.pwrAdded} PWR`, 'bg-dark-secondary text-dark-on-secondary', 120));
    if (fc.willAdded > 0) flights.push(flyNumberTo(slotEl, willEl, `+${fc.willAdded} Will`, 'bg-gold text-on-gold', 120));
    await Promise.all(flights);
    if (fc.pwrAdded > 0) {
      const prevP = runningPwr;
      runningPwr += fc.pwrAdded;
      pulseEl(pwrEl);
      await animateCount(pwrEl, prevP, runningPwr, 60);
    }
    if (fc.willAdded > 0) {
      const prevW = runningWill;
      runningWill += fc.willAdded;
      pulseEl(willEl);
      await animateCount(willEl, prevW, runningWill, 60);
    }
    await sleep(25);
  }

  // PHASE 3b: Multiplicative Crewmates (Slot 1 -> Slot 5) -> flies ×Will into #preview-will
  for (const cm of res.crewMultipliers || []) {
    const slotEl = crewGrid?.children?.[cm.slotIdx];
    if (slotEl) pulseEl(slotEl);
    tickSound();
    await flyNumberTo(slotEl, willEl, cm.label, 'bg-dark-primary-container text-dark-on-primary-container', 140);
    const prevWill = runningWill;
    runningWill = Math.round(runningWill * cm.mult * 10) / 10;
    pulseEl(willEl);
    await animateCount(willEl, prevWill, runningWill, 75);
    await sleep(30);
  }

  // PHASE 3c: Press-Press Fruit (×1.35 Will when scoring & highest rank) -> flies from card into #preview-will
  for (const pUid of res.pressScoredUids || []) {
    const cardEl = handEl?.querySelector(`[data-uid="${pUid}"]`);
    if (cardEl) pulseEl(cardEl);
    tickSound();
    await flyNumberTo(cardEl || pwrEl, willEl, '⬇ ×1.35 Will', 'bg-dark-tertiary-container text-dark-on-tertiary-container', 140);
    const prevWill = runningWill;
    runningWill = Math.round(runningWill * 1.35 * 10) / 10;
    pulseEl(willEl);
    await animateCount(willEl, prevWill, runningWill, 75);
    await sleep(30);
  }

  if (hadGear2nd) {
    const prevWill = runningWill;
    runningWill = Math.round(runningWill * 1.5 * 10) / 10;
    pulseEl(willEl);
    tickSound();
    await animateCount(willEl, prevWill, runningWill, 90);
    await sleep(30);
  }

  // PHASE 4: Reveal total damage over ???, then strike the boss
  pwrEl.textContent = res.power;
  willEl.textContent = res.will;
  pulseEl(dmgEl);
  tickSound();
  await animateCount(dmgEl, 0, res.damage, 130);
  await sleep(140);
}

async function animateCardsOut(uids) {
  const handEl = $('hand-cards');
  const outWrappers = uids
    .map((uid) => handEl?.querySelector(`[data-uid="${uid}"]`)?.parentElement)
    .filter(Boolean);
  if (outWrappers.length === 0) return;

  const popMs = scaledMs(95);
  const outMs = scaledMs(190);
  const staggerMs = scaledMs(30);

  outWrappers.forEach((w) => {
    w.style.transition = `transform ${popMs}ms ease-out`;
    w.style.zIndex = '60';
    w.style.transform = `${w.style.transform} translateY(-24px) scale(1.06)`;
  });
  await new Promise((r) => setTimeout(r, popMs));

  audio.play('discard_redraw');
  outWrappers.forEach((w, idx) => {
    setTimeout(() => {
      w.style.transition = `transform ${outMs}ms cubic-bezier(0.4, 0, 1, 1), opacity ${outMs}ms ease-in`;
      w.style.transform = 'translateX(280px) translateY(-20px) rotate(18deg) scale(0.84)';
      w.style.opacity = '0';
    }, idx * staggerMs);
  });
  await new Promise((r) => setTimeout(r, outMs + outWrappers.length * staggerMs));
}

async function animateCardsIn(uids) {
  const handEl = $('hand-cards');
  const inWrappers = uids
    .map((uid) => handEl?.querySelector(`[data-uid="${uid}"]`)?.parentElement)
    .filter(Boolean);
  if (inWrappers.length === 0) return;

  const inMs = scaledMs(220);
  const staggerMs = scaledMs(45);
  const finalTransforms = inWrappers.map((w) => w.style.transform);

  inWrappers.forEach((w) => {
    w.style.transition = 'none';
    w.style.opacity = '0';
    w.style.transform = 'translateX(-180px) translateY(-34px) rotate(-14deg) scale(0.84)';
  });
  void handEl?.offsetWidth;

  inWrappers.forEach((w, idx) => {
    setTimeout(() => {
      w.style.transition = `transform ${inMs}ms cubic-bezier(0.2, 0.9, 0.25, 1), opacity ${Math.max(40, Math.round(inMs * 0.7))}ms ease-out`;
      w.style.opacity = '1';
      w.style.transform = finalTransforms[idx];
      audio.play('card_slot', 0.95 + idx * 0.06, 0.35);
    }, idx * staggerMs);
  });

  await new Promise((r) => setTimeout(r, inMs + inWrappers.length * staggerMs));
  inWrappers.forEach((w) => {
    w.style.transition = '';
  });
}

async function executeAttack() {
  const c = state.combat;
  if (!c || c.animating) return;
  const selected = c.hand.filter((card) => c.selectedUids.includes(card.uid));
  if (!selected.length || c.attacksLeft <= 0) return;

  c.animating = true;
  $('attack-btn').disabled = true;
  $('maneuver-btn').disabled = true;

  const attackNum = (c.maxAttacks || 4) + 1 - c.attacksLeft;
  const hadArmamentPwr = c.armamentActive && c.armamentMode === 'power';
  const hadGear2nd = c.luffyDoubleWill;
  const bossRuleActiveNow = isBossRuleActiveForAttack(c.enemy.rule, attackNum, state.crew, c.conquerorActive);
  const silencedNow = getSilencedSlots(bossRuleActiveNow, c.enemy.rule, attackNum);
  const chopperGuardNow = getChopperGuardBonus(silencedNow);
  const effectiveStrikeNow = getEffectiveStrike(c, bossRuleActiveNow, attackNum);
  const globalFruitsOffNow = Boolean(
    c.isStormFight || (bossRuleActiveNow && (c.enemy.rule?.id === 'blackbeard_rule' || c.enemy.rule?.id === 'gaban_rule'))
  );
  const keptBeforeAttack = c.hand.filter((card) => !c.selectedUids.includes(card.uid));
  const preGuardRes = computeGuard(keptBeforeAttack, {
    armamentActive: c.armamentActive,
    armamentMode: c.armamentMode,
    arlongRuleActive: bossRuleActiveNow && c.enemy.rule?.id === 'arlong_rule',
    moriaRuleActive: bossRuleActiveNow && c.enemy.rule?.id === 'moria_rule',
    magellanRuleActive: bossRuleActiveNow && c.enemy.rule?.id === 'magellan_rule',
    globalFruitsOff: globalFruitsOffNow,
    chopperGuardBonus: chopperGuardNow,
  });
  const preGuardBlocked = preGuardRes.guard >= effectiveStrikeNow;

  const res = resolveAttack(selected, {
    crew: state.crew,
    handLevels: state.handLevels,
    isStormFight: c.isStormFight,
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
    guardBlocked: preGuardBlocked,
    isFullHull: state.hull >= state.maxHull,
    maneuversUsedThisRound: c.maneuversUsedThisRound || 0,
    bossesDefeated: state.arcIndex,
    hakiTokens: state.hakiTokens,
    guardValue: preGuardRes.guard,
    coins: state.coins,
    keptCards: keptBeforeAttack,
    lieOverrides: c.lieOverrides,
    isPreview: false,
  });
  const finalStrikeNow = Math.max(1, effectiveStrikeNow - (res.strikeReduction || 0));
  if (res.strikeReduction > 0) {
    const iceCard = selected.find((x) => getCardFruits(x).includes('ice_ice'));
    const iceEl = iceCard ? $('hand-cards')?.querySelector(`[data-uid="${iceCard.uid}"]`) : null;
    if (iceEl && $('enemy-strike')) {
      await flyNumberTo(iceEl, $('enemy-strike'), `❄️ -${res.strikeReduction}`, 'bg-dark-secondary text-dark-on-secondary', 180);
      pulseEl($('enemy-strike'));
    }
    addLog(`Ice-Ice Fruit: Froze ${c.enemy.name}, lowering Strike by -${res.strikeReduction} (${finalStrikeNow})!`);
  }
  c.lastHandTypeId = res.handType.id;

  // If Usopp's Lie was caught, play breaking sound and visually drop that card before scoring the rest
  if (res.lieFailed && res.droppedLieUid) {
    const handEl = $('hand-cards');
    const caughtCardEl = handEl?.querySelector(`[data-uid="${res.droppedLieUid}"]`);
    const caughtWrapper = caughtCardEl?.parentElement;
    audio.play('lie_break', 1.0, 0.75);
    addLog("Usopp's Lie was CAUGHT! That card broke and dropped — scoring the remaining cards.");
    if (caughtCardEl) {
      caughtCardEl.classList.add('border-dark-error', 'ring-2', 'ring-dark-error');
      floatNumberOn(caughtCardEl, t('lieBustedBadge'), 'bg-dark-primary-container text-dark-on-primary-container border border-gold');
    }
    if (caughtWrapper) {
      const dropMs = scaledMs(280);
      caughtWrapper.style.transition = `transform ${dropMs}ms ease-in, opacity ${dropMs}ms ease-in`;
      caughtWrapper.style.transform = `${caughtWrapper.style.transform} translateY(55px) rotate(16deg) scale(0.82)`;
      caughtWrapper.style.opacity = '0.25';
    }
    await sleep(360);
  }

  await playAttackSequence(res, hadArmamentPwr, hadGear2nd);

  // Crocodile rule: attack without a heart costs 1 maneuver on next round
  let crocodileDrained = false;
  if (res.bossRuleActive && c.enemy.rule?.id === 'crocodile_rule') {
    const hasHeart = selected.some((x) => x.suit === 'hearts' || x.chosenSuit === 'hearts');
    if (!hasHeart) {
      crocodileDrained = true;
      addLog('Crocodile Desert Drain: No ♥ played, -1 maneuver next round.');
    }
  }

  c.attacksLeft -= 1;
  c.damageDealtInFight += res.damage;
  if (res.damage >= 3000) unlockCaptain('whitebeard');
  state.coins = Math.max(0, state.coins + res.coinsEarned);
  c.resolve = Math.max(0, c.resolve - res.damage);

  // Animate damage hitting the enemy Resolve bar in sync with impact SFX
  audio.play(res.damage >= 250 ? 'clash_heavy' : 'clash_impact', 1.0, 0.55);
  $('enemy-resolve').textContent = c.resolve.toLocaleString();
  $('enemy-resolve-bar').style.width = `${Math.max(0, Math.min(100, (c.resolve / c.maxResolve) * 100))}%`;
  const enemyStage = $('enemy-stage');
  if (enemyStage) {
    enemyStage.classList.add('relative');
    enemyStage.classList.remove('animate-enemy-shake');
    void enemyStage.offsetWidth;
    enemyStage.classList.add('animate-enemy-shake');
    const dmgPop = document.createElement('div');
    dmgPop.className = 'animate-mod-float pointer-events-none absolute top-4 left-1/2 z-50 px-4 py-1 rounded-full bg-dark-primary-container text-dark-on-primary-container font-headline text-headline-md border-2 border-gold shadow-2xl whitespace-nowrap';
    dmgPop.textContent = `-${res.damage} DMG`;
    enemyStage.appendChild(dmgPop);
    setTimeout(() => dmgPop.remove(), 900);
  }
  addLog(`Attack ${attackNum}: ${res.handType.name} → ${res.damage} DMG!`);
  await sleep(520);

  const silencedArr = res.silencedSlots || [];
  if (res.isAllBlue) advanceDream('sanji', 1, silencedArr);
  if (res.coinsEarned > 0) advanceDream('nami', res.coinsEarned, silencedArr);
  if (selected.length === 5) advanceDream('franky', 1, silencedArr);
  if (res.retriggerCount > 0) advanceDream('brook', res.retriggerCount, silencedArr);
  if (res.scoringHeartCount > 0) advanceDream('ace', res.scoringHeartCount, silencedArr);
  if (res.scoringRumbleCount > 0) {
    advanceDream('chopper', res.scoringRumbleCount, silencedArr);
    const chIdx = state.crew.findIndex((m) => m.id === 'chopper');
    if (chIdx >= 0 && !isSlotSilenced(silencedArr, chIdx) && state.hull < state.maxHull) {
      const ch = state.crew[chIdx];
      const need = ch.awakened ? 2 : 3;
      state.chopperHealCharge = (state.chopperHealCharge || 0) + res.scoringRumbleCount;
      while (state.chopperHealCharge >= need && state.hull < state.maxHull) {
        state.chopperHealCharge -= need;
        state.hull = Math.min(state.maxHull, state.hull + 1);
        const chSlot = $('combat-crew-slots')?.children?.[chIdx];
        if (chSlot && $('combat-hull')) {
          pulseEl(chSlot);
          await flyNumberTo(chSlot, $('combat-hull'), '💚 +1 Hull', 'bg-dark-secondary text-dark-on-secondary', 180);
          $('combat-hull').textContent = state.hull;
          pulseEl($('combat-hull'));
        }
        addLog(`Chopper healed +1 Hull with ♣ Rumbles (${state.hull}/${state.maxHull})!`);
      }
    }
  }
  if (['TRIAD', 'FULL_CREW', 'CORE', 'FIVE_OF_A_KIND'].includes(res.handType.id)) {
    advanceDream('hancock', 1, silencedArr);
  }
  if (res.handType.id === 'ESCALATION' || res.handType.id === 'OVERDRIVE') {
    advanceDream('yamato', 1, silencedArr);
  }
  if (res.scoringSuitCount >= 3) advanceDream('sabo', 1, silencedArr);
  if (preGuardRes.guard >= 30) advanceDream('kuma', 1, silencedArr);
  if (res.scoringHighCount > 0) advanceDream('mihawk', res.scoringHighCount, silencedArr);

  // Flame-Flame transfers & burns (with visible fire transfer + ash disintegration animation!)
  const handElForFruits = $('hand-cards');
  for (const tr of res.flameTransfers) {
    const srcCard = c.hand.find((x) => x.uid === tr.sourceUid);
    const ht = c.hand.find((x) => x.uid === tr.targetUid);
    const dt = state.deck.find((x) => x.uid === tr.targetUid);
    if (ht) ht.bonusPower += tr.amount;
    if (dt) dt.bonusPower += tr.amount;

    const srcEl = handElForFruits?.querySelector(`[data-uid="${tr.sourceUid}"]`);
    const tgtEl = handElForFruits?.querySelector(`[data-uid="${tr.targetUid}"]`);
    if (srcEl) {
      srcEl.classList.add('border-dark-error', 'ring-2', 'ring-dark-primary-container');
    }
    if (srcEl && tgtEl) {
      await flyNumberTo(
        srcEl,
        tgtEl,
        `🔥 +${tr.amount} PWR`,
        'bg-dark-primary-container text-dark-on-primary-container border border-gold',
        260
      );
      audio.play('relic_trigger', 1.05, 0.55);
      tgtEl.classList.add('border-gold', 'ring-2', 'ring-gold');
      pulseEl(tgtEl);
      floatNumberOn(tgtEl, `+${tr.amount} PERM PWR`, 'bg-gold text-on-gold border border-dark-background');
      await sleep(320);
    }
    if (srcCard && ht) {
      addLog(`Flame-Flame: Burned ${rankLabel(srcCard.rank)}${SUITS[srcCard.suit].symbol} → transferred +${tr.amount} permanent Power to ${rankLabel(ht.rank)}${SUITS[ht.suit].symbol}!`);
    }
  }
  if (res.burnedCardUids.length > 0) {
    const burnMs = scaledMs(340);
    audio.play('guard_break', 0.9, 0.6);
    for (const burnUid of res.burnedCardUids) {
      const bEl = handElForFruits?.querySelector(`[data-uid="${burnUid}"]`);
      if (bEl) {
        bEl.classList.add('border-dark-error', 'ring-2', 'ring-dark-error');
        floatNumberOn(bEl, '🔥 BURNED!', 'bg-dark-primary-container text-dark-on-primary-container border border-gold');
        const w = bEl.parentElement;
        if (w) {
          w.style.transition = `transform ${burnMs}ms ease-in, opacity ${burnMs}ms ease-in, filter ${burnMs}ms ease-in`;
          w.style.filter = 'brightness(0.35) saturate(2.5)';
          w.style.transform = `${w.style.transform} translateY(-18px) scale(0.55) rotate(-10deg)`;
          w.style.opacity = '0';
        }
      }
      state.deck = state.deck.filter((x) => x.uid !== burnUid);
    }
    await sleep(380);
  }
  for (const hUid of res.hormGrowthUids || []) {
    const hc = c.hand.find((x) => x.uid === hUid);
    const dc = state.deck.find((x) => x.uid === hUid);
    if (hc) hc.bonusPower += 2;
    if (dc) dc.bonusPower += 2;
    const hEl = handElForFruits?.querySelector(`[data-uid="${hUid}"]`);
    if (hEl) {
      pulseEl(hEl);
      floatNumberOn(hEl, '+2 PERM PWR', 'bg-gold text-on-gold');
    }
    if (hc) addLog(`Horm-Horm Fruit: ${rankLabel(hc.rank)}${SUITS[hc.suit].symbol} permanently gained +2 Power!`);
  }
  c.glintUsedUids = c.glintUsedUids || [];
  let glintBonusManeuvers = 0;
  for (const gUid of res.glintScoredUids || []) {
    if (!c.glintUsedUids.includes(gUid)) {
      c.glintUsedUids.push(gUid);
      glintBonusManeuvers += 1;
      const gEl = handElForFruits?.querySelector(`[data-uid="${gUid}"]`);
      if (gEl) {
        pulseEl(gEl);
        floatNumberOn(gEl, '✨ +1 Maneuver', 'bg-gold text-on-gold');
      }
      addLog('Glint-Glint Fruit: +1 bonus Maneuver next round!');
    }
  }
  c.healFruitUsedUids = c.healFruitUsedUids || [];
  for (const hlUid of res.healScoredUids || []) {
    if (!c.healFruitUsedUids.includes(hlUid)) {
      c.healFruitUsedUids.push(hlUid);
      if (state.hull < state.maxHull) {
        state.hull = Math.min(state.maxHull, state.hull + 1);
        const hlEl = handElForFruits?.querySelector(`[data-uid="${hlUid}"]`);
        if (hlEl && $('combat-hull')) {
          pulseEl(hlEl);
          await flyNumberTo(hlEl, $('combat-hull'), '💚 +1 Hull', 'bg-dark-secondary text-dark-on-secondary', 200);
          $('combat-hull').textContent = state.hull;
          pulseEl($('combat-hull'));
        }
        addLog(`Heal-Heal Fruit: Repaired +1 Ship Hull (${state.hull}/${state.maxHull})!`);
      }
    }
  }

  // Mochi-Mochi visual sticky pulse
  const stickySet = new Set(res.mochiStickyUids || []);
  for (const sUid of stickySet) {
    const sEl = handElForFruits?.querySelector(`[data-uid="${sUid}"]`);
    if (sEl) {
      pulseEl(sEl);
      floatNumberOn(sEl, '🍡 STICKY!', 'bg-dark-primary-container text-dark-on-primary-container');
    }
  }

  // If this attack defeated the boss, animate Sanji cooking & Azure Dragon Haki right on the cards BEFORE leaving combat!
  let sanjiCookedNotes = [];
  if (c.resolve <= 0) {
    const sanjiIdx = state.crew.findIndex((m) => m.id === 'sanji');
    if (sanjiIdx >= 0 && selected.length > 0) {
      const sanji = state.crew[sanjiIdx];
      const count = sanji.awakened ? 2 : 1;
      const pwrGain = sanji.awakened ? 10 : 5;
      const eligible = selected.filter((x) => !res.burnedCardUids.includes(x.uid));
      const picks = shuffle(eligible).slice(0, count);
      const sanjiSlot = $('combat-crew-slots')?.children?.[sanjiIdx];
      const fedLabels = [];
      for (const p of picks) {
        const deckCard = state.deck.find((d) => d.uid === p.uid);
        if (!deckCard) continue;
        deckCard.bonusPower += pwrGain;
        const pEl = handElForFruits?.querySelector(`[data-uid="${p.uid}"]`);
        if (sanjiSlot) pulseEl(sanjiSlot);
        if (sanjiSlot && pEl) {
          await flyNumberTo(sanjiSlot, pEl, `🍳 +${pwrGain} PWR`, 'bg-gold text-on-gold border border-dark-background', 240);
          audio.play('relic_trigger', 1.1, 0.55);
          pEl.classList.add('border-gold', 'ring-2', 'ring-gold');
          pulseEl(pEl);
          floatNumberOn(pEl, `+${pwrGain} PERM PWR`, 'bg-gold text-on-gold');
        }
        fedLabels.push(`${rankLabel(deckCard.rank)}${SUITS[deckCard.suit].symbol}`);
        addLog(`Sanji cooked for ${rankLabel(deckCard.rank)}${SUITS[deckCard.suit].symbol} (+${pwrGain} Power for the run)!`);
      }
      if (fedLabels.length > 0) {
        sanjiCookedNotes.push(`Sanji cooked! ${fedLabels.join(' & ')} permanently gained +${pwrGain} Power for the run.`);
        await sleep(420);
      }
    }
    if (res.azureDragonScored) {
      const azCard = selected.find((x) => getCardFruits(x).includes('azure_dragon'));
      const azEl = azCard ? handElForFruits?.querySelector(`[data-uid="${azCard.uid}"]`) : null;
      if (azEl && $('combat-haki')) {
        await flyNumberTo(azEl, $('combat-haki'), '🐉 +1 Haki', 'bg-dark-secondary text-dark-on-secondary', 220);
        pulseEl($('combat-haki'));
      }
    }
  }

  // Animate non-sticky, non-burned played cards sweeping out to the right
  const burnedSet = new Set(res.burnedCardUids);
  const outPlayed = selected.filter((x) => !stickySet.has(x.uid) && !burnedSet.has(x.uid));
  await animateCardsOut(outPlayed.map((x) => x.uid));

  // Move non-burned, non-sticky played cards to discard (Mochi-Mochi sticks to hand!)
  const playedSet = new Set(selected.map((x) => x.uid));
  const keptCards = c.hand.filter((x) => !playedSet.has(x.uid) || (stickySet.has(x.uid) && !burnedSet.has(x.uid)));
  c.discardPile.push(...c.hand.filter((x) => playedSet.has(x.uid) && !burnedSet.has(x.uid) && !stickySet.has(x.uid)));
  c.hand = keptCards;
  c.selectedUids = [];

  // Check if attack defeated enemy (prevents strike)
  if (c.resolve <= 0) {
    onCombatVictory(res, selected, false, sanjiCookedNotes);
    return;
  }

  // Kaido rule: regains 10% max Resolve after surviving an attack
  if (res.bossRuleActive && c.enemy.rule?.id === 'kaido_rule') {
    const heal = Math.floor(c.maxResolve * 0.1);
    c.resolve = Math.min(c.maxResolve, c.resolve + heal);
    $('enemy-resolve').textContent = c.resolve.toLocaleString();
    $('enemy-resolve-bar').style.width = `${Math.max(0, Math.min(100, (c.resolve / c.maxResolve) * 100))}%`;
    if (enemyStage) floatNumberOn(enemyStage, `🐉 +${heal} Resolve`, 'bg-dark-secondary text-dark-on-secondary');
    addLog(`Kaido Dragon Scales: Regained ${heal} Resolve!`);
    await sleep(260);
  }

  // Wapol rule: eats highest-value kept card before his 2nd Strike (Barrier-Barrier is immune!)
  if (res.bossRuleActive && c.enemy.rule?.id === 'wapol_rule' && attackNum === 2 && !c.wapolAte && c.hand.length > 0) {
    c.wapolAte = true;
    const edible = c.hand.filter((x) => !(getCardFruits(x).includes('barrier_barrier') && !globalFruitsOffNow && (!x.debuff || c.armamentActive)));
    if (edible.length > 0) {
      let best = edible[0];
      for (const card of edible) if (card.rank > best.rank) best = card;
      const wEl = handElForFruits?.querySelector(`[data-uid="${best.uid}"]`);
      if (wEl) {
        audio.play('guard_break', 0.85, 0.65);
        wEl.classList.add('border-dark-error', 'ring-2', 'ring-dark-error');
        floatNumberOn(wEl, '🍖 EATEN!', 'bg-dark-primary-container text-dark-on-primary-container border border-gold');
        const wrap = wEl.parentElement;
        if (wrap) {
          const ms = scaledMs(340);
          wrap.style.transition = `transform ${ms}ms ease-in, opacity ${ms}ms ease-in`;
          wrap.style.transform = `${wrap.style.transform} translateY(-28px) scale(0.5)`;
          wrap.style.opacity = '0';
        }
        await sleep(380);
      }
      c.hand = c.hand.filter((x) => x.uid !== best.uid);
      addLog(`Wapol Munch-Munch: Ate your highest kept card (${rankLabel(best.rank)}${SUITS[best.suit].symbol}) for this fight!`);
    } else {
      const bCard = c.hand[0];
      const bEl = bCard ? handElForFruits?.querySelector(`[data-uid="${bCard.uid}"]`) : null;
      if (bEl) { pulseEl(bEl); floatNumberOn(bEl, '🛡 BLOCKED!', 'bg-dark-secondary text-dark-on-secondary'); await sleep(260); }
      addLog('Barrier-Barrier Fruit blocked Wapol from eating your card!');
    }
  }

  // Enel rule: before each strike, a random kept card is destroyed for this fight (Barrier-Barrier immune!)
  if (res.bossRuleActive && c.enemy.rule?.id === 'enel_rule' && c.hand.length > 0) {
    const vulnerable = c.hand.filter((x) => !(getCardFruits(x).includes('barrier_barrier') && !globalFruitsOffNow && (!x.debuff || c.armamentActive)));
    if (vulnerable.length > 0) {
      const lost = vulnerable[Math.floor(Math.random() * vulnerable.length)];
      const eEl = handElForFruits?.querySelector(`[data-uid="${lost.uid}"]`);
      if (eEl) {
        audio.play('guard_break', 1.15, 0.65);
        eEl.classList.add('border-gold', 'ring-2', 'ring-gold');
        floatNumberOn(eEl, '⚡ EL THOR!', 'bg-gold text-on-gold border border-dark-background');
        const wrap = eEl.parentElement;
        if (wrap) {
          const ms = scaledMs(340);
          wrap.style.transition = `transform ${ms}ms ease-in, opacity ${ms}ms ease-in, filter ${ms}ms ease-in`;
          wrap.style.filter = 'brightness(2) saturate(2)';
          wrap.style.transform = `${wrap.style.transform} translateY(20px) scale(0.5)`;
          wrap.style.opacity = '0';
        }
        await sleep(380);
      }
      c.hand = c.hand.filter((x) => x.uid !== lost.uid);
      addLog(`Enel El Thor: Destroyed kept ${rankLabel(lost.rank)}${SUITS[lost.suit].symbol} for this fight!`);
    } else {
      const bCard = c.hand[0];
      const bEl = bCard ? handElForFruits?.querySelector(`[data-uid="${bCard.uid}"]`) : null;
      if (bEl) { pulseEl(bEl); floatNumberOn(bEl, '🛡 BLOCKED!', 'bg-dark-secondary text-dark-on-secondary'); await sleep(260); }
      addLog("Barrier-Barrier Fruit blocked Enel's El Thor!");
    }
  }

  // Enemy Strike vs Guard
  const guardRes = computeGuard(c.hand, {
    armamentActive: c.armamentActive,
    armamentMode: c.armamentMode,
    arlongRuleActive: res.arlongRuleActive,
    moriaRuleActive: res.bossRuleActive && c.enemy.rule?.id === 'moria_rule',
    magellanRuleActive: res.bossRuleActive && c.enemy.rule?.id === 'magellan_rule',
    globalFruitsOff: globalFruitsOffNow,
    chopperGuardBonus: getChopperGuardBonus(silencedArr),
  });

  if (guardRes.guard >= finalStrikeNow) {
    addLog(`Blocked Strike (${guardRes.guard} ≥ ${finalStrikeNow})!`);
    advanceDream('jinbe', 1, silencedArr);
    // Zoro counter: each kept ♠ counters for 10% of that attack's damage
    const zoroIdx = state.crew.findIndex((m) => m.id === 'zoro');
    if (zoroIdx >= 0 && !isSlotSilenced(silencedArr, zoroIdx) && guardRes.keptBlades > 0) {
      const counterDmg = Math.floor(res.damage * 0.1 * guardRes.keptBlades);
      if (counterDmg > 0) {
        c.resolve = Math.max(0, c.resolve - counterDmg);
        c.damageDealtInFight += counterDmg;
        addLog(`Zoro Counter: ${guardRes.keptBlades} kept ♠ dealt ${counterDmg} DMG!`);
        if (c.resolve <= 0) {
          onCombatVictory(res, selected, true);
          return;
        }
      }
    }
  } else {
    const hullDmg = c.enemy.hullDamage || 1;
    state.hull = Math.max(0, state.hull - hullDmg);
    c.wasHitByStrike = true;
    audio.play('boss_counter');
    addLog(`Strike Hit! Guard ${guardRes.guard} < ${finalStrikeNow} → Lost ${hullDmg} Hull (${state.hull}/${state.maxHull}).`);
    if (state.hull <= 0) {
      endRun(
        false,
        t('lossShipSank', { enemy: c.enemy.name, strike: finalStrikeNow, guard: guardRes.guard })
      );
      return;
    }
  }

  // Bellamy rule: gains +3 Strike after every attack he survives
  if (res.bossRuleActive && c.enemy.rule?.id === 'bellamy_rule') {
    c.bellamyBonusStrike = (c.bellamyBonusStrike || 0) + 3;
    addLog(`Bellamy Spring Hopper: Strike increased by +3 (total +${c.bellamyBonusStrike})!`);
  }

  // Reset turn flags & refresh maneuvers every round
  c.luffyDoubleWill = false;
  c.whitebeardQuake = false;
  c.kidDamnedPunk = false;
  c.rogerDivine = false;
  c.armamentActive = false;
  c.armamentMode = 'power';
  c.conquerorActive = false;
  c.lieOverrides = {};
  c.maneuversLeft = (crocodileDrained ? 1 : 2) + glintBonusManeuvers;
  c.maneuversUsedThisRound = 0;

  if (c.attacksLeft <= 0) {
    onCombatLoss();
    return;
  }

  c.currentStrike = rollNextStrike(c.enemy.baseStrike);
  const keptBeforeDraw = new Set(c.hand.map((x) => x.uid));
  drawUpToEight();
  const newlyDrawnUids = c.hand.filter((x) => !keptBeforeDraw.has(x.uid)).map((x) => x.uid);

  // Mr. 3 rule: binds 1 random unbound card at the start of every round
  const nextAttackNum = (c.maxAttacks || 4) + 1 - c.attacksLeft;
  if (
    c.enemy.rule?.id === 'mr3_rule' &&
    isBossRuleActiveForAttack(c.enemy.rule, nextAttackNum, state.crew, false)
  ) {
    const unbound = c.hand.filter((x) => !x.debuff);
    if (unbound.length > 0) {
      const target = unbound[Math.floor(Math.random() * unbound.length)];
      target.debuff = 'seastone_bind';
      addLog(`Mr. 3 Candle Lock: Bound ${rankLabel(target.rank)}${SUITS[target.suit].symbol} for this round!`);
    }
  }

  runChopperAutoCure();
  applyDoflamingoMarks();
  renderCombat();
  await animateCardsIn(newlyDrawnUids);
  c.animating = false;
  renderCombat();
}

async function executeManeuver() {
  const c = state.combat;
  if (!c || c.animating) return;
  const validRedraws = c.redrawUids.filter((uid) => !c.markedUids.includes(uid));
  if (c.maneuversLeft <= 0 || validRedraws.length === 0) return;

  c.animating = true;
  $('attack-btn').disabled = true;
  $('maneuver-btn').disabled = true;

  const redrawSet = new Set(validRedraws);
  const discarded = c.hand.filter((x) => redrawSet.has(x.uid));

  const attackNum = (c.maxAttacks || 4) + 1 - c.attacksLeft;
  const ruleActiveM = isBossRuleActiveForAttack(c.enemy.rule, attackNum, state.crew, c.conquerorActive);
  const akainuActive = ruleActiveM && c.enemy.rule?.id === 'akainu_rule';
  const fruitsOffM = Boolean(c.isStormFight || (ruleActiveM && (c.enemy.rule?.id === 'gaban_rule' || c.enemy.rule?.id === 'blackbeard_rule')));

  // Visual cues BEFORE cards leave hand: Rumble-Rumble (+3 PERM PWR) & Akainu Magma Purge (🔥 PURGED!)
  const handElM = $('hand-cards');
  let showedPreAnim = false;
  if (!fruitsOffM) {
    for (const d of discarded) {
      if (getCardFruits(d).includes('rumble_rumble') && (!d.debuff || c.armamentActive)) {
        d.bonusPower = (d.bonusPower || 0) + 3;
        const deckCard = state.deck.find((x) => x.uid === d.uid);
        if (deckCard) deckCard.bonusPower = (deckCard.bonusPower || 0) + 3;
        const dEl = handElM?.querySelector(`[data-uid="${d.uid}"]`);
        if (dEl) {
          audio.play('relic_trigger', 1.15, 0.5);
          pulseEl(dEl);
          floatNumberOn(dEl, '⚡ +3 PERM PWR', 'bg-gold text-on-gold');
          showedPreAnim = true;
        }
        addLog(`Rumble-Rumble Fruit: ${rankLabel(d.rank)}${SUITS[d.suit].symbol} permanently gained +3 Power!`);
      }
    }
  }
  if (akainuActive) {
    for (const d of discarded) {
      const dEl = handElM?.querySelector(`[data-uid="${d.uid}"]`);
      if (dEl) {
        dEl.classList.add('border-dark-error', 'ring-2', 'ring-dark-error');
        floatNumberOn(dEl, '🌋 PURGED!', 'bg-dark-primary-container text-dark-on-primary-container border border-gold');
        showedPreAnim = true;
      }
    }
  }
  if (showedPreAnim) await sleep(280);

  // Stage 1: Pop up discarded cards, then flow them off to the right
  await animateCardsOut(discarded.map((x) => x.uid));

  if (akainuActive) {
    const uids = new Set(discarded.map((d) => d.uid));
    state.deck = state.deck.filter((d) => !uids.has(d.uid));
    addLog(`Akainu Magma Purge: ${discarded.length} maneuvered card(s) removed for the run!`);
  } else {
    c.discardPile.push(...discarded);
  }

  c.hand = c.hand.filter((x) => !redrawSet.has(x.uid));
  const existingUids = new Set(c.hand.map((x) => x.uid));
  c.redrawUids = [];
  c.maneuversLeft -= 1;
  c.maneuversUsedThisRound = (c.maneuversUsedThisRound || 0) + 1;
  advanceDream('carrot', 1);
  drawUpToEight();
  const newUids = c.hand.filter((x) => !existingUids.has(x.uid)).map((x) => x.uid);

  // Stage 2: Render sorted hand, then animate newly drawn cards flying into their sorted spots
  renderCombat();
  await animateCardsIn(newUids);

  c.animating = false;
  renderCombat();
}

function onCombatVictory(lastRes, finalAttackCards, wonByZoroCounter, preCookedNotes = null) {
  const c = state.combat;
  audio.play('victory', 1.0, 0.25);

  const bountyGain = c.damageDealtInFight * (c.bountyMult || 1);
  const coinGain = c.rewardCoins * (c.coinMult || 1);
  state.bounty += bountyGain;
  state.coins += coinGain;
  addLog(`Victory over ${c.enemy.name}! +${bountyGain} Bounty, +${coinGain} Coins.`);

  const lastSilenced = lastRes.silencedSlots || [];
  if (c.attacksLeft === 0) advanceDream('usopp', 1, lastSilenced);
  if (c.isBoss && lastRes.isBladeAttack && !wonByZoroCounter) {
    advanceDream('zoro', 1, lastSilenced);
  }
  if (c.isBoss) {
    advanceDream('bonney', 1, lastSilenced);
    if (lastRes.bossRuleActive) advanceDream('garp', 1, lastSilenced);
    const ray = state.crew.find((m) => m.id === 'rayleigh');
    if (ray?.awakened && state.arcIndex % 2 === 1) {
      state.hakiTokens += 1;
      addLog('Rayleigh Awakened: +1 bonus Haki Charge!');
    }
  }

  state.postFightNotes = [];

  if (c.bountyMult > 1) {
    state.makeSceneWinsInRun = (state.makeSceneWinsInRun || 0) + 1;
    if (state.makeSceneWinsInRun >= 5) unlockCaptain('kid');
  }
  if (state.arcIndex >= ARCS.length - 1) {
    unlockCaptain('roger');
  }

  if (lastRes.azureDragonScored) {
    state.hakiTokens += 1;
    const note = 'Azure Dragon Fruit: +1 bonus Haki Charge!';
    state.postFightNotes.push(note);
    addLog(note);
  }

  // Sanji post-win: if already animated & cooked on lethal attack, reuse those notes; otherwise cook now (e.g. Zoro counter win)
  if (Array.isArray(preCookedNotes) && preCookedNotes.length > 0) {
    state.postFightNotes.push(...preCookedNotes);
  } else {
    const sanji = state.crew.find((m) => m.id === 'sanji');
    if (sanji && finalAttackCards.length > 0) {
      const count = sanji.awakened ? 2 : 1;
      const pwrGain = sanji.awakened ? 10 : 5;
      const picks = shuffle(finalAttackCards).slice(0, count);
      const fedLabels = [];
      picks.forEach((p) => {
        const deckCard = state.deck.find((d) => d.uid === p.uid);
        if (deckCard) {
          deckCard.bonusPower += pwrGain;
          fedLabels.push(`${rankLabel(deckCard.rank)}${SUITS[deckCard.suit].symbol}`);
          addLog(`Sanji cooked for ${rankLabel(deckCard.rank)}${SUITS[deckCard.suit].symbol} (+${pwrGain} Power for the run)!`);
        }
      });
      if (fedLabels.length > 0) {
        state.postFightNotes.push(`Sanji cooked! ${fedLabels.join(' & ')} permanently gained +${pwrGain} Power for the run.`);
      }
    }
  }

  advanceAfterCombat(c.isBoss);
}

function onCombatLoss() {
  const c = state.combat;
  if (c.isBoss) {
    endRun(
      false,
      t('lossRanOutAttacks', {
        enemy: c.enemy.name,
        resolve: c.resolve.toLocaleString(),
        max: c.maxResolve.toLocaleString(),
      })
    );
    return;
  }
  state.hull = Math.max(0, state.hull - 1);
  addLog(`Ran out of attacks against ${c.enemy.name}! Lost 1 Hull (${state.hull}/${state.maxHull}) and sailed on.`);
  if (state.hull <= 0) {
    endRun(false, t('lossOutOfAttacksHull', { enemy: c.enemy.name }));
    return;
  }
  advanceAfterCombat(false);
}

function advanceAfterCombat(wasBoss) {
  if (state.arcIndex >= ARCS.length - 1) {
    endRun(true, t('winAllBosses'));
    return;
  }
  state.arcIndex += 1;
  state.hakiTokens += 1; // Gain +1 Haki charge after defeating a boss
  addLog(`Gained +1 Haki charge (${state.hakiTokens} total)!`);
  enterPortPhase();
}

function endRun(won, desc) {
  clearSavedGame();
  recordRunHistory(won);
  let finalDesc = desc;
  if (won) {
    const unlockedStake = recordStakeVictory(state.stakeId || 'grand_line');
    if (unlockedStake) {
      const ls = tStake(unlockedStake);
      finalDesc = `${desc} ${t('stakeUnlockedNote', { name: `${ls.short} ${ls.name}` })}`;
    }
  }
  audio.play(won ? 'victory' : 'defeat', 1.0, won ? 0.25 : 0.6);

  let prevBest = 0;
  try {
    prevBest = Number(localStorage.getItem(BEST_BOUNTY_KEY)) || 0;
  } catch {}
  const isNewRecord = state.bounty > prevBest && state.bounty > 0;
  const bestBounty = Math.max(prevBest, state.bounty);
  try {
    localStorage.setItem(BEST_BOUNTY_KEY, String(bestBounty));
  } catch {}

  $('end-title').textContent = won ? t('victoryTitle') : t('defeatedTitle');
  $('end-desc').textContent = finalDesc;
  const runBountyEl = $('end-run-bounty');
  if (runBountyEl) runBountyEl.textContent = `${state.bounty.toLocaleString()} ฿`;
  const bestBountyEl = $('end-best-bounty');
  if (bestBountyEl) bestBountyEl.textContent = `${bestBounty.toLocaleString()} ฿`;
  const newRecEl = $('end-new-record');
  if (newRecEl) newRecEl.hidden = !isNewRecord;
  $('end-modal').hidden = false;
}

// ============================================================================
// PORT SHOP
// ============================================================================

function enterPortPhase() {
  showView('port');
  const ownedIds = new Set(state.crew.map((m) => m.id));
  const tavernCandidates = Object.values(CREW_CATALOG).filter(
    (m) => !ownedIds.has(m.id) && state.bounty >= m.minBounty
  );
  const fIds = Object.keys(DEVIL_FRUITS);

  state.portStock = {
    tavern: shuffle(tavernCandidates).slice(0, 3),
    fruits: shuffle(fIds).slice(0, 2),
    poneglyph: state.poneglyphs < 3,
    training: shuffle(Object.keys(HAND_TYPES)).slice(0, 3),
  };
  try {
    if (!localStorage.getItem(PORT_TIP_DONE_KEY)) {
      localStorage.setItem(PORT_TIP_DONE_KEY, '1');
      state.postFightNotes = [
        t('portWelcomeTip'),
        ...(state.postFightNotes || []),
      ];
    }
  } catch {}
  renderPortView();
}

function renderPortView() {
  const arc = ARCS[state.arcIndex];
  $('port-title').textContent = t('portTitle', { arc: arc.name });
  $('port-hull').textContent = state.hull;
  $('port-max-hull').textContent = state.maxHull;
  $('port-bounty').textContent = state.bounty.toLocaleString();
  $('port-coins').textContent = state.coins;
  const activeBadge = $('port-crew-active-badge');
  if (activeBadge) activeBadge.textContent = t('activeCrewCount', { n: state.crew.length });
  const tavPrice = $('port-tavern-price-badge');
  if (tavPrice) tavPrice.textContent = t('eachPrice', { n: PORT_PRICES.crew });
  const fruitPrice = $('port-fruit-price-badge');
  if (fruitPrice) fruitPrice.textContent = t('devilFruitsPrice', { n: PORT_PRICES.fruit });
  const shipHullBadge = $('port-shipyard-hull-badge');
  if (shipHullBadge) shipHullBadge.textContent = `${t('hullLabel').replace(/:$/, '')} ${state.hull}/${state.maxHull}`;

  const noteBanner = $('port-postfight-banner');
  if (noteBanner) {
    if (state.postFightNotes && state.postFightNotes.length > 0) {
      noteBanner.hidden = false;
      noteBanner.textContent = state.postFightNotes.join(' · ');
    } else {
      noteBanner.hidden = true;
    }
  }

  // Current Crew Roster Shelf (5 slots)
  const curEl = $('port-current-crew');
  curEl.innerHTML = '';
  for (let slot = 0; slot < 5; slot++) {
    const rawM = state.crew[slot];
    if (rawM) {
      const m = tCrew(rawM);
      const art = document.createElement('article');
      art.className = 'rounded-md bg-dark-surface-container border border-dark-secondary/40 px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm';
      art.dataset.tipCrewId = rawM.id;
      art.dataset.tipCrewProgress = String(rawM.progress || 0);
      art.dataset.tipCrewAwakened = rawM.awakened ? '1' : '0';
      art.innerHTML = `
        <div class="flex flex-col gap-gutter-xs min-w-0">
          <span class="font-label text-label-lg text-dark-on-surface truncate">${m.name}</span>
          <span class="font-mono text-mono-sm ${rawM.awakened ? 'text-gold' : 'text-dark-secondary'} tabular-nums">${rawM.awakened ? t('awakenedBadge') : t('dreamProgressShort', { cur: rawM.progress || 0, max: rawM.dreamTarget })}</span>
        </div>
        <button type="button" class="px-gutter-sm py-gutter-xs rounded bg-dark-error-container text-dark-on-error-container font-label text-label-sm border border-dark-error/30 hover:brightness-110 cursor-pointer shrink-0">${t('dismissBtn')}</button>
      `;
      art.querySelector('button').addEventListener('click', () => {
        state.crew = state.crew.filter((x) => x.id !== rawM.id);
        renderPortView();
      });
      curEl.appendChild(art);
    } else {
      const empty = document.createElement('div');
      empty.className = 'rounded-md bg-dark-surface-dim border border-dashed border-dark-outline-variant px-gutter-md py-gutter-sm flex items-center justify-center gap-gutter-xs';
      empty.innerHTML = `
        <span class="material-symbols-outlined text-body-md text-dark-outline" aria-hidden="true">person_add</span>
        <span class="font-label text-label-sm text-dark-outline">${t('slotOpen', { n: slot + 1 })}</span>
      `;
      curEl.appendChild(empty);
    }
  }

  // Tavern: Collectible Crew Cards (3-col grid)
  const crewEl = $('port-crew-stock');
  crewEl.innerHTML = '';
  if (state.portStock.tavern.length === 0) {
    crewEl.innerHTML = `<div class="sm:col-span-3 flex items-center justify-center rounded-md bg-dark-surface-dim border border-dashed border-dark-outline-variant p-gutter-md text-body-sm text-dark-outline">${t('noRecruits')}</div>`;
  }
  state.portStock.tavern.forEach((rawM) => {
    const m = tCrew(rawM);
    const canRecruit = state.coins >= PORT_PRICES.crew && state.crew.length < 5;
    const art = document.createElement('article');
    art.className = 'h-full rounded-md bg-dark-surface-container-high border border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm shadow-lg';
    art.dataset.tipCrewId = m.id;
    art.dataset.tipCrewProgress = '0';
    art.dataset.tipCrewAwakened = '0';
    art.innerHTML = `
      <div class="flex flex-col gap-gutter-sm">
        <div class="flex items-center gap-gutter-sm">
          <img src="${m.img}" alt="${m.name}" class="w-14 h-14 rounded-sm object-cover object-top border-2 border-gold/60 shrink-0">
          <div class="flex flex-col min-w-0">
            <h3 class="font-title text-title-md text-dark-on-surface truncate">${m.name}</h3>
            <span class="font-label text-label-sm text-gold truncate">${m.role || ''}</span>
          </div>
        </div>
        <p class="font-body text-body-sm text-dark-on-surface text-pretty">${m.effectText}</p>
        <p class="font-body text-body-sm text-dark-secondary text-pretty pt-gutter-xs border-t border-dark-outline-variant/60">${t('dreamLabel')} ${m.dreamText}</p>
      </div>
      <footer class="pt-gutter-xs">
        <button type="button" ${canRecruit ? '' : 'disabled'} class="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-gold text-on-gold font-label text-label-lg hover:brightness-110 active:translate-y-0.5 transition-transform duration-state-change ease-state-change cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
          <span>${t('recruitBtnPrice', { n: PORT_PRICES.crew })}</span>
        </button>
      </footer>
    `;
    art.querySelector('button').addEventListener('click', () => {
      state.coins -= PORT_PRICES.crew;
      state.crew.push({ ...rawM, progress: 0, awakened: false });
      state.portStock.tavern = state.portStock.tavern.filter((x) => x.id !== m.id);
      audio.play('card_recruit');
      renderPortView();
    });
    crewEl.appendChild(art);
  });

  // Black Market (Devil Fruits + Poneglyph)
  const fruitEl = $('port-fruit-stock');
  fruitEl.innerHTML = '';
  const stockFruits = Array.isArray(state.portStock.fruits)
    ? state.portStock.fruits
    : state.portStock.fruit
    ? [state.portStock.fruit]
    : [];
  stockFruits.forEach((fId, idx) => {
    if (!DEVIL_FRUITS[fId]) return;
    const f = tFruit(DEVIL_FRUITS[fId]);
    const canBuy = state.coins >= PORT_PRICES.fruit;
    const art = document.createElement('article');
    art.className = 'h-full rounded-md bg-dark-surface-container-high border border-gold/40 p-gutter-md flex flex-col justify-between gap-gutter-sm shadow-lg';
    art.innerHTML = `
      <div class="flex flex-col gap-gutter-sm">
        <div class="flex items-center gap-gutter-sm">
          <div class="w-12 h-12 rounded-sm border flex items-center justify-center shrink-0 ${f.badge}">
            <span class="material-symbols-outlined text-[24px]" aria-hidden="true">${FRUIT_ICONS[fId] || 'eco'}</span>
          </div>
          <div class="flex flex-col min-w-0">
            <h3 class="font-title text-title-md ${f.color} truncate">${f.name}</h3>
            <span class="font-label text-label-sm text-dark-on-surface-variant truncate">${f.short || ''}</span>
          </div>
        </div>
        <p class="font-body text-body-sm text-dark-on-surface text-pretty">${f.cardEffect}</p>
      </div>
      <button type="button" ${canBuy ? '' : 'disabled'} class="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-primary-container text-dark-on-primary-container font-label text-label-lg hover:brightness-110 active:translate-y-0.5 transition-transform duration-state-change ease-state-change cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
        <span>${t('buyFruitBtn', { n: PORT_PRICES.fruit })}</span>
      </button>
    `;
    art.querySelector('button').addEventListener('click', () => {
      state.coins -= PORT_PRICES.fruit;
      state.fruits.push(fId);
      if (Array.isArray(state.portStock.fruits)) {
        state.portStock.fruits.splice(idx, 1);
      } else {
        state.portStock.fruit = null;
      }
      audio.play('relic_trigger');
      renderPortView();
    });
    fruitEl.appendChild(art);
  });
  const hasRobin = state.crew.some((m) => m.id === 'robin');
  const showPoneglyph = Boolean(state.portStock.poneglyph && hasRobin && state.poneglyphs < 3);
  if (showPoneglyph) {
    const pArt = document.createElement('article');
    pArt.className = 'sm:col-span-2 rounded-md bg-dark-surface-container-high border border-dark-secondary/40 p-gutter-md flex items-center justify-between gap-gutter-sm shadow-lg';
    pArt.innerHTML = `
      <div class="min-w-0">
        <div class="font-title text-title-md text-dark-secondary">${t('poneglyphName', { n: state.poneglyphs })}</div>
        <div class="font-body text-body-sm text-dark-on-surface-variant">${t('poneglyphDesc')}</div>
      </div>
      <button type="button" ${state.coins >= 15 ? '' : 'disabled'} class="px-gutter-md py-gutter-sm rounded bg-dark-secondary-container text-dark-on-secondary-container font-label text-label-sm border border-dark-secondary/40 hover:brightness-110 shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">${t('buyBtnPrice', { n: 15 })}</button>
    `;
    pArt.querySelector('button').addEventListener('click', () => {
      state.coins -= 15;
      state.poneglyphs += 1;
      state.portStock.poneglyph = false;
      advanceDream('robin', 1);
      audio.play('synergy_bond');
      renderPortView();
    });
    fruitEl.appendChild(pArt);
  }
  if (stockFruits.length === 0 && !showPoneglyph) {
    fruitEl.innerHTML = `<div class="sm:col-span-2 flex items-center justify-center rounded-md bg-dark-surface-dim border border-dashed border-dark-outline-variant p-gutter-md text-body-sm text-dark-outline">${t('soldOut')}</div>`;
  }

  // Training (3 random combos per Port, 1 upgrade each)
  const trainEl = $('port-training-list');
  trainEl.innerHTML = '';
  const offeredTraining = Array.isArray(state.portStock.training)
    ? state.portStock.training
    : (state.portStock.training = shuffle(Object.keys(HAND_TYPES)).slice(0, 3));
  if (offeredTraining.length === 0) {
    trainEl.innerHTML = `<div class="sm:col-span-3 flex items-center justify-center rounded-md bg-dark-surface-dim border border-dashed border-dark-outline-variant p-gutter-md text-body-sm text-dark-outline">${t('soldOut')}</div>`;
  }
  offeredTraining
    .map((id) => HAND_TYPES[id])
    .filter(Boolean)
    .sort((a, b) => b.rankOrder - a.rankOrder)
    .forEach((rawH) => {
      const h = tHand(rawH);
      const lv = state.handLevels[h.id] || 0;
      const cost = PORT_PRICES.training + lv * (PORT_PRICES.trainingStep || 5);
      const miniCards = (h.exampleCards || [])
        .map((mc) => {
          const sInfo = SUITS[mc.s];
          return `
            <div class="w-7 h-10 rounded-sm bg-card-face text-card-ink border border-dark-outline-variant shadow flex flex-col items-center justify-between py-0.5 px-0.5 leading-none select-none shrink-0">
              <span class="font-mono text-[10px] font-bold ${sInfo.color} self-start tabular-nums">${mc.r}</span>
              <img src="${sInfo.icon}" alt="${tSuitName(mc.s)}" class="w-3.5 h-3.5 object-contain pointer-events-none select-none">
            </div>`;
        })
        .join('');
      const art = document.createElement('article');
      art.className = 'rounded-md bg-dark-surface-container-high border border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm';
      art.innerHTML = `
        <div class="flex flex-col gap-gutter-xs">
          <div class="flex items-baseline justify-between gap-gutter-xs">
            <span class="font-label text-label-lg text-dark-on-surface truncate">${h.name}</span>
            <span class="font-mono text-mono-sm text-dark-secondary tabular-nums shrink-0">Lv.${lv + 1}</span>
          </div>
          <span class="font-mono text-mono-md text-gold tabular-nums">${h.basePower + lv * 5} × ${h.baseWill + lv * 1}</span>
          <div class="flex items-center gap-gutter-xs pt-gutter-xs flex-wrap">${miniCards}</div>
        </div>
        <button type="button" ${state.coins >= cost ? '' : 'disabled'} class="w-full px-gutter-md py-gutter-xs rounded bg-dark-secondary-container text-dark-on-secondary-container font-label text-label-sm border border-dark-secondary/40 hover:brightness-110 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">${t('trainBtnPrice', { n: cost })}</button>
      `;
      art.querySelector('button').addEventListener('click', () => {
        state.coins -= cost;
        state.handLevels[h.id] = lv + 1;
        state.portStock.training = state.portStock.training.filter((id) => id !== h.id);
        audio.play('synergy_bond');
        renderPortView();
      });
      trainEl.appendChild(art);
    });

  // Shipyard
  const shipEl = $('port-shipyard');
  const isHullFull = state.hull >= state.maxHull;
  const canRepair = state.coins >= PORT_PRICES.repairHull && !isHullFull;
  const canMaxHull = state.coins >= PORT_PRICES.maxHull && !state.maxHullUpgraded;
  shipEl.innerHTML = `
    <div class="rounded-md ${isHullFull ? 'bg-dark-surface-container-low border-dark-outline-variant' : 'bg-dark-surface-container-high border-dark-secondary/40'} border px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
      <div class="flex flex-col min-w-0">
        <span class="font-label text-label-lg ${isHullFull ? 'text-dark-on-surface-variant' : 'text-dark-tertiary'}">${t('repairHullTitle')}</span>
        <span class="font-body text-body-sm ${isHullFull ? 'text-dark-outline' : 'text-dark-on-surface-variant'}">${isHullFull ? t('hullFullDesc', { hull: state.hull, max: state.maxHull }) : t('repairHullDesc', { hull: state.hull, max: state.maxHull })}</span>
      </div>
      <button id="ship-repair-btn" type="button" ${canRepair ? '' : 'disabled'} class="px-gutter-md py-gutter-xs rounded ${isHullFull ? 'bg-dark-surface-container-high text-dark-outline border-dark-outline-variant opacity-60' : 'bg-dark-secondary-container text-dark-on-secondary-container border-dark-secondary/40 hover:brightness-110'} font-label text-label-sm border cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0">${isHullFull ? t('fullPriceBadge', { n: PORT_PRICES.repairHull }) : t('buyBtnPrice', { n: PORT_PRICES.repairHull })}</button>
    </div>
    <div class="rounded-md ${state.maxHullUpgraded ? 'bg-dark-surface-container-low border-dark-outline-variant' : 'bg-dark-surface-container-high border-gold/40'} border px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
      <div class="flex flex-col min-w-0">
        <span class="font-label text-label-lg ${state.maxHullUpgraded ? 'text-dark-on-surface-variant' : 'text-on-gold-container'}">${t('maxHullTitle')}</span>
        <span class="font-body text-body-sm ${state.maxHullUpgraded ? 'text-dark-outline' : 'text-dark-on-surface-variant'}">${t('maxHullDesc')}</span>
      </div>
      <button id="ship-max-btn" type="button" ${canMaxHull ? '' : 'disabled'} class="px-gutter-md py-gutter-sm rounded ${state.maxHullUpgraded ? 'bg-dark-surface-container-high text-dark-outline border border-dark-outline-variant opacity-60' : 'bg-gold text-on-gold hover:brightness-110 active:translate-y-0.5 transition-transform duration-state-change ease-state-change'} font-label text-label-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0">${state.maxHullUpgraded ? t('doneBtn') : t('buyBtnPrice', { n: PORT_PRICES.maxHull })}</button>
    </div>
  `;
  $('ship-repair-btn').addEventListener('click', () => {
    state.coins -= PORT_PRICES.repairHull;
    state.hull = Math.min(state.maxHull, state.hull + 1);
    audio.play('relic_trigger');
    renderPortView();
  });
  $('ship-max-btn').addEventListener('click', () => {
    state.coins -= PORT_PRICES.maxHull;
    state.maxHull = 6;
    state.hull = Math.min(6, state.hull + 1);
    state.maxHullUpgraded = true;
    audio.play('finisher_ready');
    renderPortView();
  });

  saveGameState();
}

// ============================================================================
// OBSERVATION HAKI & WIRING
// ============================================================================

function openObservationModal() {
  const c = state.combat;
  if (!c || state.hakiTokens < 2 || c.drawPile.length === 0) return;
  state.hakiTokens -= 2;
  state.hakiSpentInRun = (state.hakiSpentInRun || 0) + 2;
  advanceDream('rayleigh', 2);
  if (state.hakiSpentInRun >= 6) unlockCaptain('shanks');
  audio.play('synergy_bond');

  const renderList = () => {
    const list = $('obs-cards-list');
    list.innerHTML = '';
    const count = Math.min(5, c.drawPile.length);
    const isNarrow = window.innerWidth < 520;
    const cardW = isNarrow ? 'w-[58px] p-1' : 'w-24 sm:w-28 p-1.5 sm:p-2';
    const rankCls = isNarrow ? 'text-title-md' : 'text-headline-md';
    const cornerCls = isNarrow ? 'w-3 h-3' : 'w-4 h-4';
    const centerCls = isNarrow ? 'w-6 h-6' : 'w-9 h-9';
    const heartCls = isNarrow ? 'w-7 h-7' : 'w-11 h-11';

    const buildCardInner = (card) => {
      const obsFruits = getCardFruits(card).map((fid) => DEVIL_FRUITS[fid] ? tFruit(DEVIL_FRUITS[fid]) : null).filter(Boolean);
      const suitKey = getCardFruits(card).includes('op_op') && card.chosenSuit ? card.chosenSuit : card.suit;
      const s = SUITS[suitKey];
      const obsFruitBadges = [...obsFruits]
        .reverse()
        .map((f) => `<span class="text-[8px] font-bold px-1 py-0.5 rounded bg-gold-container text-on-gold-container truncate max-w-[48px] leading-tight">${f.short}</span>`)
        .join('');
      return `
        <header class="relative z-10 flex items-start justify-between w-full">
          <div class="flex flex-col items-center gap-0.5 leading-none">
            <span class="font-headline ${rankCls} leading-none ${s.color} tabular-nums">${rankLabel(card.rank)}</span>
            <img src="${s.icon}" alt="${s.name}" class="${cornerCls} object-contain pointer-events-none select-none">
          </div>
        </header>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5">
          <img src="${s.icon}" alt="${s.name}" class="${suitKey === 'hearts' ? heartCls : centerCls} object-contain select-none">
          ${card.bonusPower > 0 ? `<span class="font-mono text-[9px] px-1 rounded-full bg-dark-secondary-container text-dark-on-secondary-container font-bold">+${card.bonusPower}</span>` : ''}
        </div>
        <footer class="relative z-10 flex items-end justify-between w-full gap-0.5">
          <div class="flex flex-col items-start gap-0.5 min-w-0">${obsFruitBadges}</div>
          <img src="${s.icon}" alt="${s.name}" class="${cornerCls} object-contain pointer-events-none select-none shrink-0">
        </footer>
      `;
    };

    const slotEls = [];
    for (let i = 0; i < count; i++) {
      const card = c.drawPile[i];
      const slot = document.createElement('div');
      slot.className = 'flex flex-col items-center gap-1.5 select-none';
      slot.dataset.obsIdx = String(i);

      const label = document.createElement('span');
      label.className = `font-mono text-[11px] px-2 py-0.5 rounded-full ${
        i === 0
          ? 'bg-gold-container text-on-gold-container border border-gold/50 font-bold'
          : 'bg-dark-surface-container-high text-dark-on-surface-variant border border-dark-outline-variant'
      }`;
      label.textContent = i === 0 ? t('obsNextBadge') : `#${i + 1}`;

      const cardEl = document.createElement('div');
      cardEl.className = `relative ${cardW} aspect-[5/7] rounded-md bg-card-face text-card-ink border-2 border-dark-outline-variant shadow-xl flex flex-col justify-between cursor-grab active:cursor-grabbing select-none transition-transform duration-100`;
      cardEl.style.touchAction = 'none';
      cardEl.innerHTML = buildCardInner(card);

      cardEl.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.preventDefault();
        const fromIdx = i;
        const rect = cardEl.getBoundingClientRect();
        const offsetX = e.clientX - rect.left;
        const offsetY = e.clientY - rect.top;

        const ghost = cardEl.cloneNode(true);
        ghost.className = `fixed z-[120] pointer-events-none ${cardW} aspect-[5/7] rounded-md bg-card-face text-card-ink border-2 border-gold ring-2 ring-gold shadow-2xl flex flex-col justify-between select-none`;
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ghost.style.left = `${rect.left}px`;
        ghost.style.top = `${rect.top}px`;
        ghost.style.transform = 'scale(1.1) rotate(-3deg)';
        document.body.appendChild(ghost);

        cardEl.classList.add('opacity-30', 'border-dashed');
        audio.play('card_slot');

        let hoverIdx = fromIdx;

        const clearShakes = () => {
          slotEls.forEach((sObj) => {
            sObj.cardEl.classList.remove('animate-obs-shake', 'border-gold', 'ring-2', 'ring-gold/60');
          });
        };

        const onMove = (ev) => {
          ghost.style.left = `${ev.clientX - offsetX}px`;
          ghost.style.top = `${ev.clientY - offsetY}px`;

          let found = fromIdx;
          for (let j = 0; j < slotEls.length; j++) {
            const r = slotEls[j].slot.getBoundingClientRect();
            if (ev.clientX >= r.left - 8 && ev.clientX <= r.right + 8) {
              found = j;
              break;
            }
          }

          if (found !== hoverIdx) {
            clearShakes();
            hoverIdx = found;
            if (hoverIdx !== fromIdx) {
              slotEls[hoverIdx].cardEl.classList.add('animate-obs-shake', 'border-gold', 'ring-2', 'ring-gold/60');
              audio.play('card_hover', 1.0, 0.35);
            }
          }
        };

        const cleanup = () => {
          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', onUp);
          document.removeEventListener('pointercancel', onCancel);
          ghost.remove();
          clearShakes();
          cardEl.classList.remove('opacity-30', 'border-dashed');
        };

        const onUp = () => {
          cleanup();
          if (hoverIdx !== fromIdx) {
            const [moved] = c.drawPile.splice(fromIdx, 1);
            c.drawPile.splice(hoverIdx, 0, moved);
            audio.play('card_slot');
            renderList();
          }
        };

        const onCancel = () => {
          cleanup();
        };

        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onCancel);
      });

      slot.append(label, cardEl);
      list.appendChild(slot);
      slotEls.push({ slot, cardEl });
    }
  };

  renderList();
  $('observation-modal').hidden = false;
  renderCombat();
}

function openUsoppLieModal(targetCard) {
  const c = state.combat;
  if (!c || !targetCard) return;
  const modal = $('usopp-lie-modal');
  const grid = $('usopp-lie-cards');
  const sub = $('usopp-lie-subtitle');
  if (!modal || !grid) return;

  const usopp = state.crew.find((m) => m.id === 'usopp');
  const suitKey = targetCard.devilFruit === 'op_op' && targetCard.chosenSuit ? targetCard.chosenSuit : targetCard.suit;
  const s = SUITS[suitKey];
  const currentLie = c.lieOverrides?.[targetCard.uid];

  const minRank = Math.max(3, targetCard.rank - 4);
  const maxRank = Math.min(10, targetCard.rank + 4);

  if (sub) {
    sub.textContent = t('usoppModalSub', {
      rank: rankLabel(targetCard.rank),
      suit: tSuitName(suitKey),
      min: minRank,
      max: maxRank,
      status: usopp?.awakened ? t('usoppAwkStatus') : t('usoppFailStatus'),
    });
  }

  grid.innerHTML = '';
  for (let r = minRank; r <= maxRank; r++) {
    const isCurrent = currentLie === r || (!currentLie && targetCard.rank === r);
    const failPct = Math.round(getUsoppLieFailChance(targetCard.rank, r, Boolean(usopp?.awakened)) * 100);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `relative w-16 sm:w-[70px] aspect-[5/7] rounded-md bg-card-face text-card-ink p-1.5 shadow-xl flex flex-col justify-between text-left transition-transform hover:-translate-y-1.5 cursor-pointer border-2 ${
      isCurrent ? 'border-gold ring-2 ring-gold' : 'border-dark-outline-variant hover:border-dark-secondary'
    }`;
    btn.innerHTML = `
      <header class="relative z-10 flex items-start justify-between w-full">
        <div class="flex flex-col items-center gap-0.5 leading-none">
          <span class="font-headline text-title-md leading-none ${s.color} tabular-nums">${rankLabel(r)}</span>
          <img src="${s.icon}" alt="${s.name}" class="w-3 h-3 object-contain pointer-events-none select-none">
        </div>
        ${r !== targetCard.rank ? `<span class="font-mono text-[9px] font-bold px-1 py-0.5 rounded ${failPct === 0 ? 'bg-dark-secondary-container text-dark-on-secondary-container' : failPct >= 55 ? 'bg-dark-primary-container text-dark-on-primary-container' : 'bg-gold-container text-on-gold-container'}">${failPct}%</span>` : ''}
      </header>
      <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
        <img src="${s.icon}" alt="${s.name}" class="${suitKey === 'hearts' ? 'w-8 h-8' : 'w-7 h-7'} object-contain select-none">
      </div>
      <footer class="relative z-10 flex items-center justify-end w-full">
        <img src="${s.icon}" alt="${s.name}" class="w-3 h-3 object-contain pointer-events-none select-none">
      </footer>
    `;
    btn.addEventListener('click', () => {
      if (r === targetCard.rank) {
        delete c.lieOverrides[targetCard.uid];
      } else {
        c.lieOverrides = { [targetCard.uid]: r };
      }
      c.mode = null;
      modal.hidden = true;
      audio.play('card_slot');
      renderCombat();
    });
    grid.appendChild(btn);
  }

  modal.hidden = false;
}

function wireEvents() {
  $('route-restart-btn').addEventListener('click', restartRun);
  $('combat-restart-btn').addEventListener('click', restartRun);
  $('port-restart-btn')?.addEventListener('click', restartRun);
  $('end-restart-btn').addEventListener('click', restartRun);

  $('tap-mode-play-btn')?.addEventListener('click', () => {
    state.mobileTapMode = 'play';
    renderCombat();
  });
  $('tap-mode-redraw-btn')?.addEventListener('click', () => {
    state.mobileTapMode = 'redraw';
    renderCombat();
  });

  // Re-render card fan smoothly when folding/unfolding (e.g., Z Fold 7 cover <-> inner screen)
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (state.phase !== 'combat' || !state.combat || state.combat.animating) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderCombat(), 120);
  });

  $('prep-lie-low-btn').addEventListener('click', () => startBossFight(false));
  $('prep-make-scene-btn').addEventListener('click', () => startBossFight(true));

  $('port-next-btn').addEventListener('click', () => {
    openBossPrepModal();
  });

  $('attack-btn').addEventListener('click', executeAttack);
  $('maneuver-btn').addEventListener('click', executeManeuver);

  $('captain-power-btn').addEventListener('click', () => {
    const c = state.combat;
    if (!c || c.captainUsed) return;
    $('skills-drawer-shell')?.removeAttribute('data-mobile-open');
    if (state.captainId === 'luffy' && !c.luffyDoubleWill) {
      c.luffyDoubleWill = true;
      c.captainUsed = true;
      audio.play('finisher_ready');
      addLog('Luffy Gear 2nd: ×1.5 Will on your next attack!');
      renderCombat();
    } else if (state.captainId === 'law' && c.drawPile.length > 0) {
      c.mode = c.mode === 'law_swap' ? null : 'law_swap';
      renderCombat();
    } else if (state.captainId === 'buggy') {
      c.mode = c.mode === 'buggy_chop' ? null : 'buggy_chop';
      renderCombat();
    } else if (state.captainId === 'shanks') {
      c.captainUsed = true;
      c.conquerorActive = true;
      state.hakiTokens += 1;
      applyDoflamingoMarks();
      audio.play('finisher_ready');
      addLog('Shanks Haki Mastery: +1 Haki Charge & Boss Rule CANCELLED this turn!');
      renderCombat();
    } else if (state.captainId === 'whitebeard') {
      c.captainUsed = true;
      c.whitebeardQuake = true;
      audio.play('finisher_ready');
      addLog('Whitebeard Quake Punch: Highest scoring card triggers TWICE on your next attack!');
      renderCombat();
    } else if (state.captainId === 'kid') {
      c.captainUsed = true;
      c.kidDamnedPunk = true;
      audio.play('finisher_ready');
      addLog('Eustass Kid Damned Punk: +6 Power per kept card on your next attack!');
      renderCombat();
    } else if (state.captainId === 'roger') {
      c.captainUsed = true;
      c.rogerDivine = true;
      audio.play('finisher_ready');
      addLog('Gol D. Roger Divine Departure: ALL played cards score & +3 Will on your next attack!');
      renderCombat();
    }
  });

  $('law-deck-cancel-btn')?.addEventListener('click', () => {
    if (state.combat) state.combat.mode = null;
    $('law-deck-modal').hidden = true;
    renderCombat();
  });
  $('law-deck-modal')?.addEventListener('click', (e) => {
    if (e.target === $('law-deck-modal')) {
      if (state.combat) state.combat.mode = null;
      $('law-deck-modal').hidden = true;
      renderCombat();
    }
  });

  $('usopp-lie-btn').addEventListener('click', () => {
    const c = state.combat;
    if (!c || c.animating) return;
    c.mode = c.mode === 'usopp_pick_card' ? null : 'usopp_pick_card';
    renderCombat();
  });

  $('usopp-lie-clear-btn')?.addEventListener('click', () => {
    const c = state.combat;
    if (c) {
      c.lieOverrides = {};
      c.mode = null;
    }
    $('usopp-lie-modal').hidden = true;
    renderCombat();
  });
  $('usopp-lie-cancel-btn')?.addEventListener('click', () => {
    const c = state.combat;
    if (c) c.mode = null;
    $('usopp-lie-modal').hidden = true;
    renderCombat();
  });
  $('usopp-lie-modal')?.addEventListener('click', (e) => {
    if (e.target === $('usopp-lie-modal')) {
      if (state.combat) state.combat.mode = null;
      $('usopp-lie-modal').hidden = true;
      renderCombat();
    }
  });

  $('haki-obs-btn').addEventListener('click', () => {
    $('skills-drawer-shell')?.removeAttribute('data-mobile-open');
    openObservationModal();
  });
  $('obs-done-btn').addEventListener('click', () => {
    $('observation-modal').hidden = true;
    renderCombat();
  });

  $('haki-arm-grd-btn').addEventListener('click', () => {
    const c = state.combat;
    if (!c || state.hakiTokens < 1 || c.armamentActive) return;
    state.hakiTokens -= 1;
    state.hakiSpentInRun = (state.hakiSpentInRun || 0) + 1;
    advanceDream('rayleigh', 1);
    if (state.hakiSpentInRun >= 6) unlockCaptain('shanks');
    c.armamentActive = true;
    c.armamentMode = 'guard';
    $('skills-drawer-shell')?.removeAttribute('data-mobile-open');
    audio.play('guard_break');
    addLog('Armament Haki: Debuffs ignored & Double Guard this turn!');
    renderCombat();
  });

  $('haki-conq-btn').addEventListener('click', () => {
    const c = state.combat;
    if (!c || state.hakiTokens < 3 || c.conquerorActive || !c.enemy.rule) return;
    state.hakiTokens -= 3;
    state.hakiSpentInRun = (state.hakiSpentInRun || 0) + 3;
    advanceDream('rayleigh', 3);
    if (state.hakiSpentInRun >= 6) unlockCaptain('shanks');
    c.conquerorActive = true;
    $('skills-drawer-shell')?.removeAttribute('data-mobile-open');
    audio.play('boss_counter');
    addLog("Conqueror's Haki: Boss rule cancelled for this turn!");
    applyDoflamingoMarks();
    renderCombat();
  });

  // Mobile Crew Details Drawer
  const crewDrawer = $('crew-drawer-shell');
  $('mobile-crew-details-btn')?.addEventListener('click', () => {
    crewDrawer?.setAttribute('data-mobile-open', 'true');
  });
  $('crew-drawer-close')?.addEventListener('click', () => crewDrawer?.removeAttribute('data-mobile-open'));
  crewDrawer?.addEventListener('click', (e) => {
    if (e.target === crewDrawer) crewDrawer.removeAttribute('data-mobile-open');
  });

  // Settings quick actions (Tutorial + Log + Restart)
  $('settings-tutorial-btn')?.addEventListener('click', () => {
    $('settings-modal').hidden = true;
    if (state.phase === 'combat') {
      startTutorial(true);
    } else {
      addLog('Open the Tutorial during a battle to walk through combat controls.');
    }
  });
  $('settings-log-btn')?.addEventListener('click', () => {
    $('settings-modal').hidden = true;
    $('combat-log-btn')?.click();
  });
  $('settings-restart-btn')?.addEventListener('click', () => {
    $('settings-modal').hidden = true;
    restartRun();
  });

  $('combat-log-btn').addEventListener('click', () => {
    $('info-modal-title').textContent = t('voyageLogTitle');
    $('info-modal-body').innerHTML = state.log.map((l) => `<div class="py-1 border-b border-outline-variant/50">${l}</div>`).join('');
    $('info-modal').hidden = false;
  });

  $('info-modal-close').addEventListener('click', () => {
    $('info-modal').hidden = true;
  });

  // Settings Modal (Master Volume + Animation Speed + Language)
  const volSlider = $('settings-volume-slider');
  const volValue = $('settings-volume-value');
  const muteBtn = $('settings-mute-btn');
  const speedSlider = $('settings-speed-slider');
  const speedValue = $('settings-speed-value');
  const langEnBtn = $('settings-lang-en');
  const langPtBtn = $('settings-lang-pt');

  const applyLanguageUI = () => {
    applyStaticTranslations();
    if ($('legend-blades')) $('legend-blades').textContent = tSuitName('blades');
    if ($('legend-fists')) $('legend-fists').textContent = tSuitName('fists');
    if ($('legend-berries')) $('legend-berries').textContent = tSuitName('berries');
    if ($('legend-hearts')) $('legend-hearts').textContent = tSuitName('hearts');

    const cur = getLang();
    if (langEnBtn) {
      langEnBtn.className = `px-2.5 py-1 rounded cursor-pointer ${cur === 'en' ? 'bg-gold text-on-gold font-bold' : 'text-dark-on-surface-variant'}`;
    }
    if (langPtBtn) {
      langPtBtn.className = `px-2.5 py-1 rounded cursor-pointer ${cur === 'pt-BR' ? 'bg-gold text-on-gold font-bold' : 'text-dark-on-surface-variant'}`;
    }
  };

  const syncVolumeUI = () => {
    const pct = Math.round(audio.masterVolume * 100);
    if (volSlider) volSlider.value = String(audio.muted ? 0 : pct);
    if (volValue) volValue.textContent = audio.muted ? t('mutedText') : `${pct}%`;
    if (muteBtn) muteBtn.textContent = audio.muted ? t('unmuteBtn') : t('muteBtn');
    const closestIdx = ANIM_SPEED_STEPS.reduce(
      (bestIdx, val, idx) => (Math.abs(val - animSpeed) < Math.abs(ANIM_SPEED_STEPS[bestIdx] - animSpeed) ? idx : bestIdx),
      2
    );
    if (speedSlider) speedSlider.value = String(closestIdx);
    if (speedValue) speedValue.textContent = `${animSpeed.toFixed(animSpeed % 1 === 0 ? 1 : 2)}×`;
    applyLanguageUI();
  };
  const openSettings = () => {
    syncVolumeUI();
    $('settings-modal').hidden = false;
  };
  const switchLanguage = (code) => {
    setLang(code);
    syncVolumeUI();
    if (state.phase === 'captain') renderCaptainSelection();
    else if (state.phase === 'combat') renderCombat();
    else if (state.phase === 'port') renderPortView();
    if (!$('tutorial-overlay')?.hidden) positionTutorialStep();
  };
  langEnBtn?.addEventListener('click', () => switchLanguage('en'));
  langPtBtn?.addEventListener('click', () => switchLanguage('pt-BR'));
  syncVolumeUI();
  speedSlider?.addEventListener('input', (e) => {
    const idx = Math.max(0, Math.min(ANIM_SPEED_STEPS.length - 1, Number(e.target.value) || 0));
    animSpeed = ANIM_SPEED_STEPS[idx];
    try { localStorage.setItem(ANIM_SPEED_KEY, String(animSpeed)); } catch {}
    syncVolumeUI();
  });
  $('combat-settings-btn')?.addEventListener('click', openSettings);
  $('port-settings-btn')?.addEventListener('click', openSettings);
  $('settings-close-btn')?.addEventListener('click', () => {
    $('settings-modal').hidden = true;
  });
  $('settings-modal')?.addEventListener('click', (e) => {
    if (e.target === $('settings-modal')) $('settings-modal').hidden = true;
  });
  volSlider?.addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    audio.setMuted(false);
    audio.setVolume(val);
    syncVolumeUI();
  });
  volSlider?.addEventListener('change', () => {
    audio.ensureLoaded();
    audio.play('card_slot');
  });
  muteBtn?.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    syncVolumeUI();
    if (!audio.muted) {
      audio.ensureLoaded();
      audio.play('card_slot');
    }
  });

  $('sort-rank-btn').addEventListener('click', () => {
    const c = state.combat;
    if (!c) return;
    state.handSortMode = state.handSortMode === 'rank' ? 'none' : 'rank';
    applyHandSort(c.hand);
    audio.play('card_slot');
    renderCombat();
  });

  $('sort-suit-btn').addEventListener('click', () => {
    const c = state.combat;
    if (!c) return;
    state.handSortMode = state.handSortMode === 'suit' ? 'none' : 'suit';
    applyHandSort(c.hand);
    audio.play('card_slot');
    renderCombat();
  });

  initStyledTooltip();
  initCombosHelpPopover();
  initTutorialControls();
}

const TUTORIAL_STEPS = [
  {
    target: () => $('enemy-stage'),
    title: '1. Beat the Boss',
    body: 'Drop the Boss\'s <strong>Resolve</strong> to <strong>0</strong> before your <strong>4 Attacks</strong> run out. Watch the red <strong>Boss Rule</strong> badge — every boss bends the rules!',
  },
  {
    target: () => $('hand-cards'),
    title: '2. Split Your Hand: Play vs. Keep',
    body: 'Pick <strong>1–5 cards</strong> to play a poker-style combo (<strong>Click / Swipe ↑</strong>). Every card you <strong>leave in hand</strong> automatically becomes your <strong>Guard</strong>!',
  },
  {
    target: () => $('preview-power')?.closest('aside'),
    title: '3. Power × Will = Damage',
    body: 'Your combo sets the base <strong>Power × Will</strong>, plus each card\'s number. Tap <strong>?</strong> in the top bar anytime to see every combo ranked highest to lowest.',
  },
  {
    target: () => $('preview-guard-box'),
    title: '4. Block the Enemy Strike',
    body: 'If the Boss survives your attack, they hit back with their <strong>Strike</strong>. Keep <strong>Guard ≥ Strike</strong> to block it — otherwise you lose <strong>1 Ship Hull</strong> (0 Hull = Defeat).',
  },
  {
    target: () => $('maneuver-btn'),
    title: '5. Maneuver (3 Redraws Every Round)',
    body: 'Want better cards? <strong>Right-click / Swipe ↓</strong> on cards you don\'t want, then press <strong>Maneuver</strong> to swap them. Your 3 Maneuvers refresh every round!',
  },
  {
    target: () => (window.innerWidth < 1024 ? $('mobile-crew-strip') : $('combat-crew-slots')),
    title: '6. Crewmates & Dreams',
    body: 'Your <strong>Crew</strong> boosts combos and <strong>lights up in gold</strong> when active. Complete each crewmate\'s <strong>Dream</strong> to <strong>Awaken</strong> them for the run. Hover or long-press any crewmate for details.',
  },
  {
    target: () => $('abilities-panel'),
    title: '7. Captain Skill, Haki & Devil Fruits',
    body: 'Trigger your <strong>Captain Skill</strong>, spend <strong>Haki Charges</strong> (Armament Shield 1, Observation 2, Conqueror\'s 3 — earn +1 per boss defeated), or feed <strong>Devil Fruits</strong> to cards. Good luck, Captain!',
  },
];

let tutorialIdx = 0;

function positionTutorialStep() {
  const overlay = $('tutorial-overlay');
  const spot = $('tutorial-spotlight');
  const card = $('tutorial-card');
  if (!overlay || overlay.hidden || !spot || !card) return;

  const step = TUTORIAL_STEPS[tutorialIdx];
  const localizedSteps = t('tutSteps');
  const lStep = Array.isArray(localizedSteps) && localizedSteps[tutorialIdx] ? localizedSteps[tutorialIdx] : step;
  $('tutorial-step-badge').textContent = t('tutStepBadge', { n: tutorialIdx + 1, total: TUTORIAL_STEPS.length });
  $('tutorial-title').textContent = lStep.title;
  $('tutorial-body').innerHTML = lStep.body;
  $('tutorial-prev-btn').disabled = tutorialIdx === 0;
  $('tutorial-next-btn').textContent = tutorialIdx === TUTORIAL_STEPS.length - 1 ? t('tutFinish') : t('tutNext');

  const el = step.target();
  const rect = el ? el.getBoundingClientRect() : null;
  const pad = 6;

  if (rect && rect.width > 0 && rect.height > 0) {
    spot.hidden = false;
    spot.style.left = `${Math.max(4, rect.left - pad)}px`;
    spot.style.top = `${Math.max(4, rect.top - pad)}px`;
    spot.style.width = `${Math.min(window.innerWidth - 8, rect.width + pad * 2)}px`;
    spot.style.height = `${Math.min(window.innerHeight - 8, rect.height + pad * 2)}px`;

    // Position explanation card below or above spotlight so it never hides the highlighted area
    const cardRect = card.getBoundingClientRect();
    const cardW = cardRect.width || 340;
    const cardH = cardRect.height || 180;
    const centeredLeft = Math.max(12, Math.min(window.innerWidth - cardW - 12, rect.left + rect.width / 2 - cardW / 2));
    const spaceBelow = window.innerHeight - (rect.bottom + pad);
    const spaceAbove = rect.top - pad;
    let topPos = rect.bottom + pad + 12;
    if (spaceBelow < cardH + 20 && spaceAbove > cardH + 20) {
      topPos = rect.top - pad - cardH - 12;
    } else if (spaceBelow < cardH + 20) {
      topPos = Math.max(12, window.innerHeight - cardH - 12);
    }
    card.style.left = `${centeredLeft}px`;
    card.style.top = `${Math.max(12, Math.min(window.innerHeight - cardH - 12, topPos))}px`;
  } else {
    spot.hidden = true;
    card.style.left = `${Math.max(12, (window.innerWidth - 340) / 2)}px`;
    card.style.top = `${Math.max(24, (window.innerHeight - 200) / 2)}px`;
  }
}

function finishTutorial() {
  const overlay = $('tutorial-overlay');
  if (overlay) overlay.hidden = true;
  try {
    localStorage.setItem(TUTORIAL_DONE_KEY, '1');
  } catch {}
}

function startTutorial(force = false) {
  if (!force) {
    try {
      if (localStorage.getItem(TUTORIAL_DONE_KEY)) return;
    } catch {}
  }
  const overlay = $('tutorial-overlay');
  if (!overlay) return;
  tutorialIdx = 0;
  overlay.hidden = false;
  requestAnimationFrame(positionTutorialStep);
}

function maybeStartFirstTimeTutorial() {
  setTimeout(() => {
    if (state.phase === 'combat') startTutorial(false);
  }, 250);
}

function initTutorialControls() {
  $('tutorial-skip-btn')?.addEventListener('click', finishTutorial);
  $('tutorial-prev-btn')?.addEventListener('click', () => {
    if (tutorialIdx > 0) {
      tutorialIdx -= 1;
      audio.play('card_slot');
      positionTutorialStep();
    }
  });
  $('tutorial-next-btn')?.addEventListener('click', () => {
    audio.play('card_slot');
    if (tutorialIdx < TUTORIAL_STEPS.length - 1) {
      tutorialIdx += 1;
      positionTutorialStep();
    } else {
      finishTutorial();
    }
  });
  window.addEventListener('resize', () => {
    if (!$('tutorial-overlay')?.hidden) positionTutorialStep();
  });
}

function initCombosHelpPopover() {
  const btn = $('combos-help-btn');
  const popover = $('combos-popover');
  const header = $('combos-popover-header');
  const list = $('combos-popover-list');
  const closeBtn = $('combos-popover-close');
  if (!btn || !popover || !list) return;

  let pinned = false;
  let hasCustomPos = false;

  const positionBelowBtn = () => {
    const pad = 8;
    const rect = btn.getBoundingClientRect();
    const popWidth = Math.min(popover.getBoundingClientRect().width || 352, window.innerWidth - pad * 2);
    if (!hasCustomPos) {
      const left = Math.max(pad, Math.min(window.innerWidth - popWidth - pad, rect.right - popWidth));
      const top = Math.min(window.innerHeight - 160, rect.bottom + 8);
      popover.style.left = `${left}px`;
      popover.style.top = `${top}px`;
      popover.style.maxHeight = `${Math.max(160, window.innerHeight - top - pad)}px`;
    } else {
      const pRect = popover.getBoundingClientRect();
      const left = Math.max(pad, Math.min(window.innerWidth - popWidth - pad, pRect.left));
      const top = Math.max(pad, Math.min(window.innerHeight - 120, pRect.top));
      popover.style.left = `${left}px`;
      popover.style.top = `${top}px`;
      popover.style.maxHeight = `${Math.max(160, window.innerHeight - top - pad)}px`;
    }
  };
  window.addEventListener('resize', () => {
    if (!popover.hidden) positionBelowBtn();
  });

  const renderList = () => {
    list.innerHTML = Object.values(HAND_TYPES)
      .map((rawH) => {
        const h = tHand(rawH);
        const lv = state.handLevels[h.id] || 0;
        const pwr = h.basePower + lv * 5;
        const will = h.baseWill + lv * 1;
        return { ...h, lv, pwr, will, score: pwr * will };
      })
      .sort((a, b) => b.score - a.score || b.rankOrder - a.rankOrder)
      .map((h) => {
        const miniCards = (h.exampleCards || [])
          .map((mc) => {
            const sInfo = SUITS[mc.s];
            return `
              <div class="w-7 aspect-[5/7] rounded-[4px] bg-card-face text-card-ink border border-dark-outline-variant shadow flex flex-col items-center justify-between py-0.5 px-0.5 leading-none select-none shrink-0">
                <span class="font-headline text-[10px] font-extrabold ${sInfo.color} self-start">${mc.r}</span>
                <img src="${sInfo.icon}" alt="${sInfo.name}" class="w-3.5 h-3.5 object-contain pointer-events-none select-none">
              </div>`;
          })
          .join('');
        return `
          <div class="flex items-center justify-between gap-2 py-1.5 border-b border-dark-outline-variant/60 last:border-0">
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-dark-on-surface">${h.name}${h.lv > 0 ? ` <span class="text-dark-secondary">Lv.${h.lv + 1}</span>` : ''}</span>
                <span class="font-mono text-gold font-bold shrink-0">${h.pwr}×${h.will} (${h.score})</span>
              </div>
              <div class="text-[10px] text-dark-on-surface-variant leading-tight mb-1">${h.desc || ''}</div>
              <div class="flex flex-wrap items-center gap-1">${miniCards}</div>
            </div>
          </div>`;
      })
      .join('');
  };

  const setPinned = (val) => {
    pinned = val;
    btn.classList.toggle('border-gold', pinned);
    btn.classList.toggle('bg-gold-container', pinned);
    popover.hidden = !pinned;
    if (pinned) {
      renderList();
      positionBelowBtn();
    } else {
      hasCustomPos = false;
    }
  };

  btn.addEventListener('mouseenter', () => {
    renderList();
    popover.hidden = false;
    positionBelowBtn();
  });

  btn.addEventListener('mouseleave', () => {
    if (!pinned) popover.hidden = true;
  });

  btn.addEventListener('click', () => {
    setPinned(!pinned);
  });

  closeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setPinned(false);
  });

  // Draggable when pinned open
  let dragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  header?.addEventListener('mousedown', (e) => {
    if (!pinned || e.target === closeBtn) return;
    dragging = true;
    hasCustomPos = true;
    const rect = popover.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const rect = popover.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - rect.width - 8, e.clientX - dragOffsetX));
    const top = Math.max(8, Math.min(window.innerHeight - rect.height - 8, e.clientY - dragOffsetY));
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  });

  document.addEventListener('mouseup', () => {
    dragging = false;
  });
}

function initStyledTooltip() {
  const tipEl = $('game-tooltip');
  const tipTitle = $('game-tooltip-title');
  const tipBody = $('game-tooltip-body');
  const tipCrew = $('game-tooltip-crew');
  if (!tipEl) return;

  const positionTip = (x, y) => {
    const pad = 12;
    const rect = tipEl.getBoundingClientRect();
    let left = x + 14;
    let top = y + 14;
    if (left + rect.width > window.innerWidth - pad) left = Math.max(pad, x - rect.width - 14);
    if (top + rect.height > window.innerHeight - pad) top = Math.max(pad, y - rect.height - 14);
    tipEl.style.left = `${left}px`;
    tipEl.style.top = `${top}px`;
  };

  const showForTarget = (target, x, y) => {
    const host = target?.closest?.('[data-tip-crew-id], [data-tip]');
    if (!host) {
      tipEl.hidden = true;
      return;
    }

    if (host.dataset.tipCrewId && CREW_CATALOG[host.dataset.tipCrewId]) {
      const m = tCrew(CREW_CATALOG[host.dataset.tipCrewId]);
      const progress = Number(host.dataset.tipCrewProgress || 0);
      const awakened = host.dataset.tipCrewAwakened === '1';
      tipTitle.hidden = true;
      tipBody.hidden = true;
      if (tipCrew) {
        tipCrew.hidden = false;
        tipCrew.innerHTML = `
          <div class="flex items-center gap-2.5 pb-2 border-b border-dark-outline-variant/60">
            <img src="${m.img}" alt="${m.name}" class="w-12 h-12 rounded-sm object-cover object-top border border-gold/60 shrink-0">
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <span class="font-headline text-title-md text-dark-on-surface truncate">${m.name}</span>
                ${awakened ? `<span class="px-1.5 py-0.5 rounded bg-gold-container text-gold font-label text-[10px] font-bold shrink-0">${t('awakenedBadge')}</span>` : ''}
              </div>
              <div class="font-label text-[11px] text-dark-tertiary">${m.role}</div>
            </div>
          </div>
          <div class="rounded bg-dark-surface-container border border-dark-secondary/40 p-2 space-y-0.5">
            <div class="font-label text-[10px] uppercase tracking-wider text-dark-secondary">${awakened ? t('awakenedSkill') : t('skillActiveNow')}</div>
            <div class="font-body text-body-sm text-dark-on-surface leading-snug">${awakened ? m.awakenedText : m.effectText}</div>
          </div>
          <div class="rounded bg-dark-surface-container border border-gold/40 p-2 space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="font-label text-[10px] uppercase tracking-wider text-gold">${t('dreamLabel').replace(':', '')}</span>
              <span class="font-mono text-[11px] ${awakened ? 'text-gold font-bold' : 'text-dark-on-surface-variant'}">${awakened ? t('dreamComplete') : `${progress} / ${m.dreamTarget}`}</span>
            </div>
            <div class="font-body text-body-sm text-dark-on-surface leading-snug">${m.dreamText}</div>
            ${!awakened ? `<div class="text-[11px] text-on-gold-container pt-1 border-t border-dark-outline-variant/50"><strong>${t('awakenedReward')}</strong> ${m.awakenedText}</div>` : ''}
          </div>
        `;
      }
      tipEl.hidden = false;
      positionTip(x, y);
      return;
    }

    if (!host.dataset.tip) {
      tipEl.hidden = true;
      return;
    }
    if (tipCrew) tipCrew.hidden = true;
    tipTitle.textContent = host.dataset.tipTitle || '';
    tipTitle.hidden = !host.dataset.tipTitle;
    tipBody.hidden = false;
    tipBody.textContent = host.dataset.tip;
    tipEl.hidden = false;
    positionTip(x, y);
  };

  let lastTouchTime = 0;
  let holdTimer = null;
  let holdStartX = 0;
  let holdStartY = 0;
  let holdActive = false;
  let suppressNextClick = false;

  document.addEventListener('mouseover', (e) => {
    if (Date.now() - lastTouchTime < 700) return;
    showForTarget(e.target, e.clientX, e.clientY);
  });
  document.addEventListener('mousemove', (e) => {
    if (Date.now() - lastTouchTime < 700) return;
    if (!tipEl.hidden) showForTarget(e.target, e.clientX, e.clientY);
  });
  document.addEventListener('mouseout', (e) => {
    if (holdActive) return;
    if (!e.relatedTarget || !e.relatedTarget.closest?.('[data-tip-crew-id], [data-tip]')) {
      tipEl.hidden = true;
    }
  });

  // Touch long-press (380ms): show tooltip while held and suppress button click on release
  document.addEventListener('touchstart', (e) => {
    lastTouchTime = Date.now();
    clearTimeout(holdTimer);
    holdActive = false;
    suppressNextClick = false;
    if (e.touches.length !== 1) return;

    const host = e.target?.closest?.('[data-tip-crew-id], [data-tip]');
    if (!host) {
      tipEl.hidden = true;
      return;
    }

    const t = e.touches[0];
    holdStartX = t.clientX;
    holdStartY = t.clientY;
    holdTimer = setTimeout(() => {
      holdActive = true;
      suppressNextClick = true;
      showForTarget(host, holdStartX, Math.max(24, holdStartY - 120));
    }, 380);
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!holdTimer || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (Math.hypot(t.clientX - holdStartX, t.clientY - holdStartY) > 12) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  }, { passive: true });

  const endTouchHold = () => {
    lastTouchTime = Date.now();
    clearTimeout(holdTimer);
    holdTimer = null;
    if (holdActive) {
      holdActive = false;
      tipEl.hidden = true;
    }
  };
  document.addEventListener('touchend', endTouchHold, { passive: true });
  document.addEventListener('touchcancel', endTouchHold, { passive: true });

  document.addEventListener('click', (e) => {
    if (suppressNextClick) {
      suppressNextClick = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
}

function animateCrewContributions(contributions = []) {
  if (!contributions.length) return;
  const crewGrid = $('combat-crew-slots');
  const willEl = $('preview-will');
  const dmgEl = $('preview-damage');

  contributions.forEach((entry, idx) => {
    const slotEl = crewGrid?.children?.[entry.slotIdx];
    if (!slotEl) return;
    setTimeout(() => {
      slotEl.classList.remove('animate-crew-pop');
      void slotEl.offsetWidth;
      slotEl.classList.add('animate-crew-pop');

      const badge = document.createElement('div');
      badge.className = 'animate-mod-float pointer-events-none absolute -top-2 left-1/2 z-40 px-2 py-0.5 rounded-full bg-gold text-on-gold font-mono text-mono-sm font-bold shadow-lg whitespace-nowrap';
      badge.textContent = entry.label;
      slotEl.appendChild(badge);
      setTimeout(() => badge.remove(), 760);

      if (entry.will > 0 && willEl) {
        willEl.classList.remove('animate-crew-pop');
        void willEl.offsetWidth;
        willEl.classList.add('animate-crew-pop');
      }
      if (dmgEl) {
        dmgEl.classList.remove('animate-crew-pop');
        void dmgEl.offsetWidth;
        dmgEl.classList.add('animate-crew-pop');
      }
    }, idx * 110);
  });
}

wireEvents();
if (!loadSavedGame()) {
  renderCaptainSelection();
}
