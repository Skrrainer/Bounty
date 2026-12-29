const LANG_STORAGE_KEY = 'grand_line_gamble_lang';

let currentLang = (() => {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'pt-BR' || saved === 'en') return saved;
  } catch {}
  return 'en';
})();

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  currentLang = lang === 'pt-BR' ? 'pt-BR' : 'en';
  try {
    localStorage.setItem(LANG_STORAGE_KEY, currentLang);
  } catch {}
}

export const UI_STRINGS = {
  en: {
    // Captain Selection
    heroBadge: '27 Bosses · East Blue → Elbaf',
    heroSubtitle: 'Split every hand between <strong class="text-dark-primary">attacking</strong> the enemy and <strong class="text-dark-secondary">guarding</strong> your ship. Crewmates grow by chasing Dreams.',
    step1Captain: '1. Choose Your Captain',
    step2Crew: '2. Choose Your Starting Crewmate (Slot 1)',
    setSail: 'Set Sail — {cap} & {crew}',
    lockedCaptainBtn: 'Locked — {mission}',
    unlockMissionLabel: 'Unlock Mission:',
    unlockedToast: '★ New Captain Unlocked: {name}!',
    passiveLabel: 'Passive:',
    dreamLabel: 'Dream:',
    footer1Title: 'Attack or Guard',
    footer1Body: 'Played cards attack; kept cards form your Guard against enemy Strikes.',
    footer2Title: 'Crew Grows',
    footer2Body: 'Complete Dreams on crewmates to Awaken them for the run.',
    footer3Title: 'Power Has a Price',
    footer3Body: '2nd Devil Fruit destroys the card; Fruits turn off in Storms & Blackbeard.',
    footer4Title: 'Fame Brings Danger',
    footer4Body: 'Higher Bounty unlocks stronger crewmates in Port Taverns.',

    // Top HUD & Tooltips
    hullLabel: 'Hull:',
    bountyLabel: 'Bounty:',
    coinsLabel: 'Coins:',
    drawLabel: 'Draw:',
    discLabel: 'Disc:',
    tipStageTitle: 'Current Sea & Stage',
    tipStageBody: 'Your current boss in the 27-boss voyage from East Blue to Elbaf.',
    tipHullTitle: 'Ship Hull',
    tipHullBody: "Your ship's health. If your kept Guard is lower than the enemy's Strike, you lose 1 Hull (2 Hull against Marineford & New World bosses #17–#27). At 0 Hull, the run ends.",
    tipBountyTitle: 'Bounty',
    tipBountyBody: 'Your total score from defeating bosses. Higher Bounty unlocks stronger crewmates in Port Taverns.',
    tipCoinsTitle: 'Coins',
    tipCoinsBody: 'Spent in Port Shops between bosses to recruit crew, buy Devil Fruits, train combos, and repair Hull.',
    tipDrawTitle: 'Draw Pile',
    tipDrawBody: 'Cards remaining in your 32-card deck waiting to be drawn.',
    tipDiscTitle: 'Discard Pile',
    tipDiscBody: 'Cards already played or redrawn this fight. Shuffles back into Draw when empty.',
    combosHeader: 'Combos (Highest → Lowest)',
    logBtn: 'Log',
    tipLogTitle: 'Voyage Log',
    tipLogBody: 'View recent combat actions, Dream progress, and damage events.',
    settingsBtnTipTitle: 'Settings',
    settingsBtnTipBody: 'Adjust volume, animation speed, language, or replay tutorial.',
    restartBtn: 'Restart',
    tipRestartTitle: 'Restart Run',
    tipRestartBody: 'Clear saved run and return to Captain Selection.',

    // Enemy & Crew
    enemyResolve: 'Enemy Resolve',
    strikeLabel: 'Strike',
    blockedByGuard: 'Blocked by Guard',
    detailsBtn: 'Details',
    crewSlotsTitle: 'Crew Slots',
    crewActive: 'Active',
    crewOrderHint: 'Crew triggers score left to right during Attack & Guard',
    doneBtn: 'Done',
    slotEmpty: 'Slot {n} · Empty',
    silencedLucci: 'SILENCED (Lucci)',
    awakenedBadge: '★ AWAKENED',
    skillActiveNow: 'Skill (Active Now)',
    awakenedSkill: 'Awakened Skill',
    dreamComplete: 'Complete ★',
    awakenedReward: 'Awakened Reward:',

    // Skills & Haki
    skillsTitle: 'Skills',
    tipHakiTitle: 'Haki Charges',
    tipHakiBody: 'Start with 1 Haki charge. Gain +1 after every boss you defeat.',
    tipArmTitle: 'Armament Haki: Double Guard (1 Charge)',
    tipArmBody: 'Your cards ignore debuffs this turn and your Guard is doubled.',
    tipObsTitle: 'Observation Haki (2 Charges)',
    tipObsBody: 'See the next 5 cards in the draw pile and reorder them.',
    tipConqTitle: "Conqueror's Haki (3 Charges)",
    tipConqBody: 'Cancels the boss rule for this turn.',
    feedFruitBanner: 'Tap a card to feed Fruit',
    feedFruitTipSuffix: 'Click to feed to a card in hand. Warning: a 2nd fruit destroys the card!',

    // Command Deck
    selectCards: 'Select 1–5 Cards',
    attackOutput: 'Attack Output',
    powerXWill: 'Power × Will',
    powerLabel: 'Power',
    willLabel: 'Will',
    damageLabel: 'Damage',
    playedAttackKeptGuard: 'Played cards attack · Kept cards guard',
    guardLabel: 'Guard',
    keptLabel: 'Kept',
    guardBlocksStrike: 'Guard Blocks Strike',
    guardBelowStrike: 'Guard < Strike (-{n} Hull if survives)',
    atkShort: 'Atk',
    mnvShort: 'Mnv',
    usoppLieBtn: 'Usopp: Lie Value',
    tipUsoppTitle: "Usopp's Lie",
    tipUsoppBody: "Shift 1 card's number by up to ±4 (within 3–10). Further away = higher fail chance (20% / 35% / 55% / 75%); if caught, that card is dropped!",
    handLabel: 'Hand',
    desktopHandHint: 'Click / Drag ↑: Play · Right-click / Drag ↓: Redraw',
    mobileHandHint: 'Tap: Play · Swipe ↓: Redraw',
    sortValue: 'Sort Value',
    tipSortValueTitle: 'Sort by Value',
    tipSortValueBody: 'Sort your hand from highest value (10) to lowest (3).',
    sortSuit: 'Sort Suit',
    tipSortSuitTitle: 'Sort by Suit',
    tipSortSuitBody: 'Group your hand by suit: Blades (♠), Rumbles (♣), Berries (♦), Hearts (♥).',
    attackBtn: 'Attack',
    playSelected: 'Play selected',
    tipAttackTitle: 'Attack',
    tipAttackBody: 'Play 1–5 selected cards to deal damage. Unselected cards stay in hand as Guard.',
    maneuverBtn: 'Maneuver',
    redrawLabel: 'Redraw',
    tipManeuverTitle: 'Maneuver',
    tipManeuverBody: 'Discard right-clicked / swiped-down cards and draw replacements. Selected Play cards stay selected!',

    // Card badges & tooltips
    scoreBadge: '★ Score',
    extraBadge: 'Extra',
    redrawBadge: 'Redraw',
    boundBadge: 'Bound',
    markedBadge: 'Marked',
    tipExtraTitle: 'Not in Combo',
    tipExtraBody: 'Only cards forming the combo ({combo}) score and trigger crew.',
    tipMarkedTitle: 'Boss Mark',
    tipMarkedBody: 'Cannot be redrawn. Your attack must include every marked card.',
    tipBrookTitle: "Brook's Encore",
    tipBrookBody: 'This card will activate TWICE because of Brook!',
    tipBuggyTitle: "Buggy's Chop",
    tipBuggyBody: 'Counts as TWO cards of its number for combos this fight.',
    tipBonusPwrTitle: 'Bonus Power',
    tipBonusPwrBody: 'This card permanently adds +{n} extra Power when scored and +{n} Guard when kept.',
    tipOpOpSuit: 'Op-Op Fruit: Click to choose suit.',
    tipCloneRank: 'Clone-Clone Fruit: Click number to copy another card in hand.',
    suitSuffix: '{name} suit',

    // Mode Helper Bar
    lawSelectPrompt: 'Law Room: Click 1 card in your hand to swap with any card in your Draw Pile.',
    lawModalTitle: "Law's Room — Swap With Deck",
    lawModalSub: 'Swapping {card} out. Pick any card left in your deck (sorted by suit & value, not draw order).',
    lawReadyPrompt: 'Law Room: {a} ↔ {b} (Swap suit or number between them)',
    sameSuit: 'Same Suit',
    swapSuits: 'Swap Suits',
    sameValue: 'Same Value',
    swapValues: 'Swap Values',
    buggyPrompt: 'Buggy Chop: Select 1 card in hand to count as TWO cards of its number for this fight.',
    doubleCardBtn: 'Double Card',
    usoppPickPrompt: 'Usopp Lie ({status}): Click any card in hand to shift its number (±4).',
    usoppAwkStatus: 'Awakened: 0% / 10% / 20% / 30% fail',
    usoppFailStatus: 'Further = higher fail chance',
    lieBustedBadge: 'CAUGHT!',
    clearLieBtn: 'Clear Lie',
    cancelBtn: 'Cancel',

    // Boss Rule Statuses
    conqCancelled: "Conqueror's Haki: {rule} CANCELLED this turn",
    robinInactive: 'Robin Awakened: {rule} inactive on attack {n}',
    bossRulePrefix: 'Boss Rule: {rule} — {desc}',
    marineBindBadge: 'Marine: Binds {n} opening card{s}',
    goalThreat: 'Deal {resolve} damage with {attacks} attack{s}. Next Strike: {strike}.',
    zoroDreamHintBoss: '★ Blade Attack (Advances Zoro Dream!)',
    zoroDreamHintNormal: 'Blade Attack (Zoro Dream: Bosses only)',
    sanjiDreamHint: '★ All-Blue (Advances Sanji Dream!)',
    extraCountTag: '+{n} Extra',
    gear2Tag: 'Gear 2nd ×1.5',
    bossRuleSplashBadge: 'Boss Rule',
    clickToDismiss: 'Click anywhere to dismiss',
    lbBestTitle: 'All-Time Best (Top 3)',
    lbRecentTitle: 'Last 3 Runs',
    lbEmpty: 'No completed voyages yet.',
    lbCleared: 'Cleared {n}/{total}',
    lbStageBoss: 'Boss {n}/{total} · {boss}',
    lbWinBadge: 'WIN',
    lbKoBadge: 'KO',
    step3Stake: '3. Sea Tier (Unlock higher tiers by beating Boss #27)',
    stakeLockedHint: 'Clear Tier {n} to unlock',
    stakeClearedBadge: 'Cleared',
    stakeUnlockedNote: 'New Sea Tier Unlocked: {name}!',

    // Port Shop
    portHarbor: 'Port Harbor',
    portTitle: '{arc} Port',
    nextBossBtn: 'Next Boss',
    currentCrewTitle: 'Current Crew',
    activeCrewCount: '{n} / 5 Active',
    dismissResetsDream: 'Dismissing a crewmate resets their Dream progress',
    slotOpen: 'Slot {n} · Open',
    dreamProgressShort: 'Dream {cur}/{max}',
    tavernRecruitTitle: 'Tavern · Recruit Crew',
    eachPrice: '{n}c Each',
    recruitBtnPrice: 'Recruit · {n}c',
    tavernTitle: 'Tavern (15 Coins Each)',
    currentCrewDismiss: 'Current Crew (Dismiss loses Dream progress)',
    dismissBtn: 'Dismiss',
    noRecruits: 'No available recruits here (higher Bounty unlocks stronger crew).',
    blackMarketTitle: 'Black Market (20 Coins)',
    blackMarketShort: 'Black Market',
    devilFruitsPrice: '{n}c Devil Fruits',
    buyFruitBtn: 'Buy Fruit · {n}c',
    poneglyphName: 'Ancient Poneglyph ({n}/3)',
    poneglyphDesc: "Counts toward Robin's Dream.",
    soldOut: 'Sold out.',
    trainingTitle: 'Training (+5 PWR, +1 Will · 15c+)',
    trainingComboTitle: 'Training · Combo Upgrades',
    trainingPerLevel: '+5 PWR, +1 Will per level',
    trainBtnPrice: 'Train · {n}c',
    shipyardTitle: 'Shipyard',
    repairHullTitle: 'Repair 1 Hull',
    repairHullDesc: 'Restore 1 ship hull ({hull}/{max}).',
    hullFullDesc: 'Ship hull is already full ({hull}/{max})',
    fullPriceBadge: '{n}c · Full',
    buyBtnPrice: 'Buy · {n}c',
    maxHullTitle: 'Raise Max Hull to 6',
    maxHullDesc: 'Once per run. Also gains +1 hull.',
    portWelcomeTip: 'Welcome to Port! Spend Coins on new Crewmates (up to 5), Devil Fruits, Combo Training, or Hull repairs before sailing to the next Boss.',

    // Boss Prep Modal
    approachingBoss: 'Approaching Arc Boss',
    bossPrepDesc: '{arc} Boss · {resolve} Resolve · {strike} Strike · Rule: {rule} ({desc})',
    lieLowTitle: 'Lie Low',
    lieLowDesc: 'Fight the boss at normal Resolve, Strike, and rewards.',
    makeSceneTitle: 'Make a Scene!',
    makeSceneDesc: 'Boss gets +25% Resolve & +4 Strike. Bounty & coin rewards DOUBLE!',

    // Observation Haki & Usopp Modals
    obsTitle: 'Observation Haki — Next 5 Cards',
    obsConfirm: 'Confirm Order',
    obsDesc: 'Drag and drop cards horizontally to reorder your draw pile. Leftmost card (#1) is drawn first.',
    obsNextBadge: '#1 Next',
    usoppModalTitle: "Usopp's Lie — Pick Fake Card",
    usoppModalSub: 'Shift {rank} of {suit} by up to ±4 ({min}–{max} · {status}).',

    // Settings & End Modals
    settingsTitle: 'Settings',
    closeBtn: 'Close',
    masterVolume: 'Master Volume',
    savedAuto: 'Saved automatically',
    muteBtn: 'Mute',
    unmuteBtn: 'Unmute',
    mutedText: 'Muted',
    animSpeed: 'Animation Speed',
    speedSlow: '0.5× Slow',
    speedNormal: '1.0× Normal',
    speedTurbo: '3.0× Turbo',
    languageLabel: 'Language',
    tutorialBtn: 'Tutorial',
    voyageLogTitle: 'Voyage Log',
    victoryTitle: 'PIRATE KING!',
    defeatedTitle: 'DEFEATED',
    finalBountyLabel: 'Final Bounty',
    highestEverLabel: 'Highest Ever',
    newRecordBadge: 'NEW!',
    newVoyageBtn: 'New Voyage',
    lossRanOutAttacks: 'You ran out of attacks against {enemy} with {resolve} / {max} Resolve remaining.',
    lossShipSank: "Your ship sank! {enemy}'s Strike ({strike}) broke through your Guard ({guard}) and dropped your Hull to 0.",
    lossOutOfAttacksHull: 'You ran out of attacks against {enemy} and your ship Hull dropped to 0.',
    winAllBosses: 'You defeated Gunko and conquered all 27 bosses from East Blue to Elbaf!',

    // Tutorial
    tutStepBadge: 'Step {n} / {total}',
    tutSkip: 'Skip Tutorial',
    tutBack: 'Back',
    tutNext: 'Next →',
    tutFinish: 'Start Fighting!',
    tutSteps: [
      {
        title: '1. Beat the Boss',
        body: "Drop the Boss's <strong>Resolve</strong> to <strong>0</strong> before your <strong>4 Attacks</strong> run out. Watch the red <strong>Boss Rule</strong> badge — every boss bends the rules!",
      },
      {
        title: '2. Split Your Hand: Play vs. Keep',
        body: 'Pick <strong>1–5 cards</strong> to play a poker-style combo (<strong>Click / Swipe ↑</strong>). Every card you <strong>leave in hand</strong> automatically becomes your <strong>Guard</strong>!',
      },
      {
        title: '3. Power × Will = Damage',
        body: "Your combo sets the base <strong>Power × Will</strong>, plus each card's number. Tap <strong>?</strong> in the top bar anytime to see every combo ranked highest to lowest.",
      },
      {
        title: '4. Block the Enemy Strike',
        body: 'If the Boss survives your attack, they hit back with their <strong>Strike</strong>. Keep <strong>Guard ≥ Strike</strong> to block it — otherwise you lose <strong>1 Ship Hull</strong> (0 Hull = Defeat).',
      },
      {
        title: '5. Maneuver (2 Redraws Every Round)',
        body: "Want better cards? <strong>Right-click / Swipe ↓</strong> on cards you don't want, then press <strong>Maneuver</strong> to swap them. Your 2 Maneuvers refresh every round!",
      },
      {
        title: '6. Crewmates & Dreams',
        body: "Your <strong>Crew</strong> boosts combos and <strong>lights up in gold</strong> when active. Complete each crewmate's <strong>Dream</strong> to <strong>Awaken</strong> them for the run. Hover or long-press any crewmate for details.",
      },
      {
        title: '7. Captain Skill, Haki & Devil Fruits',
        body: "Trigger your <strong>Captain Skill</strong>, spend <strong>Haki Charges</strong> (Armament Shield 1, Observation 2, Conqueror's 3 — earn +1 per boss defeated), or feed <strong>Devil Fruits</strong> to cards. Good luck, Captain!",
      },
    ],
  },

  'pt-BR': {
    // Captain Selection
    heroBadge: '27 Chefes · East Blue → Elbaf',
    heroSubtitle: 'Divida sua mão entre <strong class="text-dark-primary">atacar</strong> o inimigo e <strong class="text-dark-secondary">proteger</strong> seu navio. Tripulantes evoluem realizando seus Sonhos.',
    step1Captain: '1. Escolha seu Capitão',
    step2Crew: '2. Escolha seu Tripulante Inicial (Espaço 1)',
    setSail: 'Zarpar — {cap} & {crew}',
    lockedCaptainBtn: 'Bloqueado — {mission}',
    unlockMissionLabel: 'Missão para Desbloquear:',
    unlockedToast: '★ Novo Capitão Desbloqueado: {name}!',
    passiveLabel: 'Passiva:',
    dreamLabel: 'Sonho:',
    footer1Title: 'Atacar ou Defender',
    footer1Body: 'Cartas jogadas atacam; cartas guardadas na mão viram sua Guarda contra o Golpe inimigo.',
    footer2Title: 'Sua Tripulação Evolui',
    footer2Body: 'Complete os Sonhos dos tripulantes para Despertá-los pelo resto da partida.',
    footer3Title: 'O Poder Tem um Preço',
    footer3Body: 'Uma 2ª Akuma no Mi destrói a carta; Frutas são desativadas em Tempestades e contra Blackbeard.',
    footer4Title: 'Fama Traz Perigo',
    footer4Body: 'Recompensas maiores desbloqueiam tripulantes mais fortes nas Tavernas dos Portos.',

    // Top HUD & Tooltips
    hullLabel: 'Casco:',
    bountyLabel: 'Recompensa:',
    coinsLabel: 'Moedas:',
    drawLabel: 'Compra:',
    discLabel: 'Desc:',
    tipStageTitle: 'Mar e Fase Atual',
    tipStageBody: 'Seu chefe atual na jornada de 27 chefes de East Blue até Elbaf.',
    tipHullTitle: 'Casco do Navio',
    tipHullBody: 'A vida do seu navio. Se sua Guarda for menor que o Golpe do inimigo, você perde 1 de Casco (2 de Casco contra chefes de Marineford e Novo Mundo #17–#27). Com 0, a partida acaba.',
    tipBountyTitle: 'Recompensa',
    tipBountyBody: 'Sua pontuação total ao derrotar chefes. Recompensas maiores desbloqueiam tripulantes mais fortes nos Portos.',
    tipCoinsTitle: 'Moedas',
    tipCoinsBody: 'Usadas na Loja do Porto entre chefes para recrutar tripulantes, comprar Frutas, treinar combos e reparar o Casco.',
    tipDrawTitle: 'Monte de Compra',
    tipDrawBody: 'Cartas restantes no seu baralho de 32 cartas aguardando para serem compradas.',
    tipDiscTitle: 'Monte de Descarte',
    tipDiscBody: 'Cartas já jogadas ou trocadas nesta luta. Embaralha de volta na Compra quando acabar.',
    combosHeader: 'Combos (Maior → Menor)',
    logBtn: 'Histórico',
    tipLogTitle: 'Diário de Bordo',
    tipLogBody: 'Veja ações recentes do combate, progresso dos Sonhos e dano causado.',
    settingsBtnTipTitle: 'Configurações',
    settingsBtnTipBody: 'Ajuste volume, velocidade das animações, idioma ou reveja o tutorial.',
    restartBtn: 'Reiniciar',
    tipRestartTitle: 'Reiniciar Partida',
    tipRestartBody: 'Apaga o progresso salvo e volta para a Seleção de Capitão.',

    // Enemy & Crew
    enemyResolve: 'Determinação do Chefe',
    strikeLabel: 'Golpe',
    blockedByGuard: 'Bloqueado pela Guarda',
    detailsBtn: 'Detalhes',
    crewSlotsTitle: 'Tripulação',
    crewActive: 'Ativos',
    crewOrderHint: 'Tripulantes ativam da esquerda para a direita ao Atacar e Defender',
    doneBtn: 'Fechar',
    slotEmpty: 'Espaço {n} · Vazio',
    silencedLucci: 'SILENCIADO (Lucci)',
    awakenedBadge: '★ DESPERTADO',
    skillActiveNow: 'Habilidade (Ativa Agora)',
    awakenedSkill: 'Habilidade Despertada',
    dreamComplete: 'Completo ★',
    awakenedReward: 'Recompensa ao Despertar:',

    // Skills & Haki
    skillsTitle: 'Habilidades',
    tipHakiTitle: 'Cargas de Haki',
    tipHakiBody: 'Comece com 1 carga de Haki. Ganhe +1 após cada chefe derrotado.',
    tipArmTitle: 'Haki do Armamento: Guarda Dobrada (1 Carga)',
    tipArmBody: 'Suas cartas ignoram penalidades neste turno e sua Guarda dobra.',
    tipObsTitle: 'Haki da Observação (2 Cargas)',
    tipObsBody: 'Veja as próximas 5 cartas do monte de compra e reordene como quiser.',
    tipConqTitle: 'Haki do Conquistador (3 Cargas)',
    tipConqBody: 'Cancela a regra do chefe neste turno.',
    feedFruitBanner: 'Toque em uma carta para dar a Fruta',
    feedFruitTipSuffix: 'Clique para dar a uma carta na mão. Aviso: uma 2ª fruta destrói a carta!',

    // Command Deck
    selectCards: 'Selecione 1–5 Cartas',
    attackOutput: 'Dano do Ataque',
    powerXWill: 'Poder × Vontade',
    powerLabel: 'Poder',
    willLabel: 'Vontade',
    damageLabel: 'Dano',
    playedAttackKeptGuard: 'Cartas jogadas atacam · Cartas na mão defendem',
    guardLabel: 'Guarda',
    keptLabel: 'Na mão',
    guardBlocksStrike: 'Guarda Bloqueia o Golpe',
    guardBelowStrike: 'Guarda < Golpe (-{n} Casco se sobreviver)',
    atkShort: 'Atq',
    mnvShort: 'Man',
    usoppLieBtn: 'Usopp: Mentir Valor',
    tipUsoppTitle: 'Mentira do Usopp',
    tipUsoppBody: 'Altere o número de 1 carta em até ±4 (entre 3 e 10). Mais longe = maior chance de ser descoberto (20% / 35% / 55% / 75%) e descartado!',
    handLabel: 'Mão',
    desktopHandHint: 'Clique / Arraste ↑: Jogar · Botão Dir. / Arraste ↓: Trocar',
    mobileHandHint: 'Toque: Jogar · Arraste ↓: Trocar',
    sortValue: 'Ordenar Valor',
    tipSortValueTitle: 'Ordenar por Valor',
    tipSortValueBody: 'Organiza sua mão do maior número (10) ao menor (3).',
    sortSuit: 'Ordenar Naipe',
    tipSortSuitTitle: 'Ordenar por Naipe',
    tipSortSuitBody: 'Agrupa sua mão por naipe: Lâminas (♠), Rumbles (♣), Berries (♦), Corações (♥).',
    attackBtn: 'Atacar',
    playSelected: 'Jogar selecionadas',
    tipAttackTitle: 'Atacar',
    tipAttackBody: 'Joga de 1 a 5 cartas selecionadas para causar dano. As outras cartas ficam na mão como Guarda.',
    maneuverBtn: 'Manobra',
    redrawLabel: 'Trocar',
    tipManeuverTitle: 'Manobra',
    tipManeuverBody: 'Descarta as cartas marcadas para troca e compra novas. Suas cartas de Ataque continuam selecionadas!',

    // Card badges & tooltips
    scoreBadge: '★ Conta',
    extraBadge: 'Extra',
    redrawBadge: 'Trocar',
    boundBadge: 'Presa',
    markedBadge: 'Marcada',
    tipExtraTitle: 'Fora do Combo',
    tipExtraBody: 'Apenas as cartas que formam o combo ({combo}) pontuam e ativam a tripulação.',
    tipMarkedTitle: 'Marca do Chefe',
    tipMarkedBody: 'Não pode ser trocada. Seu ataque precisa incluir todas as cartas marcadas.',
    tipBrookTitle: 'Bis do Brook',
    tipBrookBody: 'Esta carta vai ativar DUAS VEZES por causa do Brook!',
    tipBuggyTitle: 'Corte do Buggy',
    tipBuggyBody: 'Conta como DUAS cartas do mesmo número para combos nesta luta.',
    tipBonusPwrTitle: 'Poder Bônus',
    tipBonusPwrBody: 'Esta carta adiciona permanentemente +{n} de Poder ao pontuar e +{n} de Guarda ao ficar na mão.',
    tipOpOpSuit: 'Fruta Op-Op: Clique para escolher o naipe.',
    tipCloneRank: 'Fruta Clone-Clone: Clique no número para copiar outra carta na mão.',
    suitSuffix: 'Naipe {name}',

    // Mode Helper Bar
    lawSelectPrompt: 'Room do Law: Clique em 1 carta da sua mão para trocar por qualquer carta do Monte de Compra.',
    lawModalTitle: 'Room do Law — Trocar com o Baralho',
    lawModalSub: 'Trocando {card}. Escolha qualquer carta restante no baralho (ordenada por naipe e valor, fora da ordem de compra).',
    lawReadyPrompt: 'Room do Law: {a} ↔ {b} (Troque o naipe ou número entre elas)',
    sameSuit: 'Mesmo Naipe',
    swapSuits: 'Trocar Naipes',
    sameValue: 'Mesmo Valor',
    swapValues: 'Trocar Valores',
    buggyPrompt: 'Chop do Buggy: Selecione 1 carta na mão para contar como DUAS do mesmo número nesta luta.',
    doubleCardBtn: 'Dobrar Carta',
    usoppPickPrompt: 'Mentira do Usopp ({status}): Clique em qualquer carta na mão para alterar o valor (±4).',
    usoppAwkStatus: 'Despertado: 0% / 10% / 20% / 30% de falha',
    usoppFailStatus: 'Mais longe = maior chance de falha',
    lieBustedBadge: 'DESCOBERTO!',
    clearLieBtn: 'Limpar Mentira',
    cancelBtn: 'Cancelar',

    // Boss Rule Statuses
    conqCancelled: 'Haki do Conquistador: {rule} CANCELADA neste turno',
    robinInactive: 'Robin Despertada: {rule} inativa no ataque {n}',
    bossRulePrefix: 'Regra do Chefe: {rule} — {desc}',
    marineBindBadge: 'Marinha: Prende {n} carta{s} inicial',
    goalThreat: 'Cause {resolve} de dano com {attacks} ataque{s}. Próximo Golpe: {strike}.',
    zoroDreamHintBoss: '★ Ataque de Lâminas (Avança Sonho do Zoro!)',
    zoroDreamHintNormal: 'Ataque de Lâminas (Sonho do Zoro: só Chefes)',
    sanjiDreamHint: '★ All-Blue (Avança Sonho do Sanji!)',
    extraCountTag: '+{n} Extra',
    gear2Tag: 'Gear 2nd ×1.5',
    bossRuleSplashBadge: 'Regra do Chefe',
    clickToDismiss: 'Clique em qualquer lugar para fechar',
    lbBestTitle: 'Melhores de Todos (Top 3)',
    lbRecentTitle: 'Últimas 3 Tentativas',
    lbEmpty: 'Nenhuma viagem concluída ainda.',
    lbCleared: 'Zerado {n}/{total}',
    lbStageBoss: 'Chefe {n}/{total} · {boss}',
    lbWinBadge: 'VIT',
    lbKoBadge: 'DER',
    step3Stake: '3. Nível do Mar (Desbloqueie vencendo o Chefe #27)',
    stakeLockedHint: 'Vença o Nível {n} para liberar',
    stakeClearedBadge: 'Zerado',
    stakeUnlockedNote: 'Novo Nível do Mar Liberado: {name}!',

    // Port Shop
    portHarbor: 'Porto',
    portTitle: 'Porto de {arc}',
    nextBossBtn: 'Próximo Chefe',
    currentCrewTitle: 'Tripulação Atual',
    activeCrewCount: '{n} / 5 Ativos',
    dismissResetsDream: 'Dispensar um tripulante reinicia o progresso do Sonho',
    slotOpen: 'Vaga {n} · Livre',
    dreamProgressShort: 'Sonho {cur}/{max}',
    tavernRecruitTitle: 'Taverna · Recrutar Tripulação',
    eachPrice: '{n}c Cada',
    recruitBtnPrice: 'Recrutar · {n}c',
    tavernTitle: 'Taverna (15 Moedas cada)',
    currentCrewDismiss: 'Tripulação Atual (Dispensar perde o progresso do Sonho)',
    dismissBtn: 'Dispensar',
    noRecruits: 'Sem recrutas disponíveis aqui (Recompensa maior libera tripulantes mais fortes).',
    blackMarketTitle: 'Mercado Negro (20 Moedas)',
    blackMarketShort: 'Mercado Negro',
    devilFruitsPrice: '{n}c Akuma no Mi',
    buyFruitBtn: 'Comprar · {n}c',
    poneglyphName: 'Poneglyph Antigo ({n}/3)',
    poneglyphDesc: 'Conta para o Sonho da Robin.',
    soldOut: 'Esgotado.',
    trainingTitle: 'Treino (+5 Poder, +1 Vontade · 15c+)',
    trainingComboTitle: 'Treino · Melhorias de Combo',
    trainingPerLevel: '+5 Poder, +1 Vontade por nível',
    trainBtnPrice: 'Treinar · {n}c',
    shipyardTitle: 'Estaleiro',
    repairHullTitle: 'Reparar 1 Casco',
    repairHullDesc: 'Restaura 1 ponto de casco ({hull}/{max}).',
    hullFullDesc: 'Casco do navio já está cheio ({hull}/{max})',
    fullPriceBadge: '{n}c · Cheio',
    buyBtnPrice: 'Comprar · {n}c',
    maxHullTitle: 'Aumentar Casco Máx. para 6',
    maxHullDesc: 'Uma vez por partida. Também cura +1 de casco.',
    portWelcomeTip: 'Bem-vindo ao Porto! Gaste Moedas em novos Tripulantes (até 5), Akuma no Mi, Treino de Combos ou reparos no Casco antes do próximo Chefe.',

    // Boss Prep Modal
    approachingBoss: 'Chefe do Arco à Frente',
    bossPrepDesc: 'Chefe de {arc} · {resolve} Determinação · {strike} Golpe · Regra: {rule} ({desc})',
    lieLowTitle: 'Passar Discreto',
    lieLowDesc: 'Enfrente o chefe com Determinação, Golpe e recompensas normais.',
    makeSceneTitle: 'Fazer Escândalo!',
    makeSceneDesc: 'Chefe ganha +25% Determinação e +4 Golpe. Recompensa e Moedas em DOBRO!',

    // Observation Haki & Usopp Modals
    obsTitle: 'Haki da Observação — Próximas 5 Cartas',
    obsConfirm: 'Confirmar Ordem',
    obsDesc: 'Arraste e solte as cartas na horizontal para ordenar sua compra. A da esquerda (#1) será comprada primeiro.',
    obsNextBadge: '#1 Próxima',
    usoppModalTitle: 'Mentira do Usopp — Escolha a Carta Falsa',
    usoppModalSub: 'Altere {rank} de {suit} em até ±4 ({min}–{max} · {status}).',

    // Settings & End Modals
    settingsTitle: 'Configurações',
    closeBtn: 'Fechar',
    masterVolume: 'Volume Geral',
    savedAuto: 'Salvo automaticamente',
    muteBtn: 'Silenciar',
    unmuteBtn: 'Ativar Som',
    mutedText: 'Mudo',
    animSpeed: 'Velocidade das Animações',
    speedSlow: '0.5× Lento',
    speedNormal: '1.0× Normal',
    speedTurbo: '3.0× Turbo',
    languageLabel: 'Idioma',
    tutorialBtn: 'Tutorial',
    voyageLogTitle: 'Diário de Bordo',
    victoryTitle: 'REI DOS PIRATAS!',
    defeatedTitle: 'DERROTA',
    finalBountyLabel: 'Recompensa Final',
    highestEverLabel: 'Recorde Máximo',
    newRecordBadge: 'NOVO!',
    newVoyageBtn: 'Nova Viagem',
    lossRanOutAttacks: 'Seus ataques acabaram contra {enemy} faltando {resolve} / {max} de Determinação.',
    lossShipSank: 'Seu navio afundou! O Golpe de {enemy} ({strike}) furou sua Guarda ({guard}) e zerou seu Casco.',
    lossOutOfAttacksHull: 'Seus ataques acabaram contra {enemy} e seu Casco chegou a 0.',
    winAllBosses: 'Você derrotou Gunko e conquistou todos os 27 chefes de East Blue até Elbaf!',

    // Tutorial
    tutStepBadge: 'Passo {n} / {total}',
    tutSkip: 'Pular Tutorial',
    tutBack: 'Voltar',
    tutNext: 'Próximo →',
    tutFinish: 'Começar Luta!',
    tutSteps: [
      {
        title: '1. Derrote o Chefe',
        body: 'Zere a <strong>Determinação</strong> do Chefe antes que seus <strong>4 Ataques</strong> acabem. Fique de olho na <strong>Regra do Chefe</strong> em vermelho — cada chefe muda o jogo!',
      },
      {
        title: '2. Divida a Mão: Atacar vs. Guardar',
        body: 'Escolha de <strong>1 a 5 cartas</strong> para fazer um combo (<strong>Clique / Arraste ↑</strong>). Toda carta que ficar <strong>na mão</strong> vira sua <strong>Guarda</strong> automaticamente!',
      },
      {
        title: '3. Poder × Vontade = Dano',
        body: 'Seu combo define o <strong>Poder × Vontade</strong> base, somado ao valor de cada carta. Clique no <strong>?</strong> no topo a qualquer momento para ver todos os combos.',
      },
      {
        title: '4. Bloqueie o Golpe Inimigo',
        body: 'Se o Chefe sobreviver ao ataque, ele contra-ataca com seu <strong>Golpe</strong>. Mantenha <strong>Guarda ≥ Golpe</strong> para bloquear — senão perde <strong>1 Casco</strong> (0 Casco = Derrota).',
      },
      {
        title: '5. Manobra (2 Trocas por Rodada)',
        body: 'Quer cartas melhores? Clique com o <strong>botão direito / Arraste ↓</strong> nas cartas indesejadas e aperte <strong>Manobra</strong>. Suas 2 Manobras recarregam toda rodada!',
      },
      {
        title: '6. Tripulação e Sonhos',
        body: 'Sua <strong>Tripulação</strong> turbina combos e <strong>brilha em dourado</strong> quando ativa. Complete o <strong>Sonho</strong> de cada um para <strong>Despertá-lo</strong>. Passe o mouse ou segure para ver detalhes.',
      },
      {
        title: '7. Capitão, Haki e Akuma no Mi',
        body: 'Use sua habilidade de <strong>Capitão</strong>, gaste <strong>Cargas de Haki</strong> (Armamento 1, Observação 2, Conquistador 3 — ganhe +1 por chefe derrotado) ou dê <strong>Akuma no Mi</strong> às cartas. Boa sorte, Capitão!',
      },
    ],
  },
};

const PT_SUITS = {
  blades: 'Lâminas',
  fists: 'Rumbles',
  berries: 'Berries',
  hearts: 'Corações',
};

const PT_HANDS = {
  FIVE_OF_A_KIND: { name: 'Quina', desc: '5 cartas do mesmo número' },
  OVERDRIVE: { name: 'Overdrive', desc: '5 cartas seguidas do mesmo naipe' },
  CORE: { name: 'Quadra', desc: '4 cartas do mesmo número' },
  FULL_CREW: { name: 'Tripulação Cheia', desc: 'Trinca + Par (3 de um número + 2 de outro)' },
  MONOCHROME: { name: 'Cor Única', desc: '5 cartas do mesmo naipe' },
  ESCALATION: { name: 'Sequência', desc: '5 números seguidos' },
  TRIAD: { name: 'Trinca', desc: '3 cartas do mesmo número' },
  DOUBLE_MATCH: { name: 'Dois Pares', desc: '2 Pares diferentes (4 cartas)' },
  ALL_HANDS: { name: 'Todos os Naipes', desc: '4 cartas, 1 de cada naipe' },
  MATCH: { name: 'Par', desc: '2 cartas do mesmo número' },
  SOLO: { name: 'Solo', desc: 'Apenas a carta mais alta pontua' },
};

const PT_CAPTAINS = {
  luffy: {
    title: 'Capitão dos Chapéus de Palha',
    activeDesc: 'Uma vez por luta, multiplique sua Vontade por ×1.5 no próximo ataque.',
  },
  law: {
    title: 'Cirurgião da Morte',
    activeDesc: 'Uma vez por luta, troque 1 carta da sua mão por qualquer carta ainda no seu Monte de Compra.',
  },
  buggy: {
    title: 'Palhaço Gênio',
    activeDesc: 'Uma vez por luta, escolha 1 carta na mão para contar como DUAS do mesmo número em combos nesta luta.',
  },
  shanks: {
    title: 'Imperador Ruivo · Haki Puro',
    unlockText: 'Gaste 6 Cargas de Haki em uma única partida',
    activeDesc: 'Uma vez por luta, ganhe +1 Carga de Haki e cancele a Regra do Chefe neste turno (Haki Puro — sem Fruta).',
  },
  whitebeard: {
    title: 'O Homem Mais Forte do Mundo',
    unlockText: 'Cause 3.000+ de dano em um único ataque',
    activeDesc: 'Uma vez por luta, sua maior carta que pontuar ativa DUAS VEZES no próximo ataque.',
  },
  blackbeard: {
    title: 'Capitão dos Piratas Barba Negra',
    unlockText: 'Dê 3 Akuma no Mi às cartas em uma única partida',
    activeName: 'Anomalia (Passiva)',
    activeDesc: 'Apenas passiva: Cartas podem ter 2 Akuma no Mi sem serem destruídas (a 3ª destrói), e cartas com 2 Frutas ganham +15 Poder e +1 Vontade ao pontuar.',
  },
  kid: {
    title: 'Capitão Kid',
    unlockText: 'Vença 5 chefes usando "Fazer Escândalo!"',
    activeDesc: 'Uma vez por luta, ganhe +6 de Poder no próximo ataque para cada carta guardada na sua mão.',
  },
  roger: {
    title: 'Rei dos Piratas · Haki Puro',
    unlockText: 'Derrote o Chefe #27 (Gunko)',
    activeDesc: 'Uma vez por luta, TODAS as cartas jogadas pontuam no próximo ataque (sem cartas Extras) e ganhe +3 de Vontade.',
  },
};

const PT_CREW = {
  zoro: {
    role: 'Espadachim',
    effectText: 'Cada ♠ Lâmina no combo dá +2 Vontade. Ao bloquear um Golpe, cada ♠ na mão reflete 10% do dano do ataque.',
    dreamText: 'Derrote 3 chefes usando um combo com 2+ ♠ Lâminas',
    awakenedText: 'Cada ♠ Lâmina no combo conta seu Poder duas vezes e dá +4 Vontade.',
  },
  nami: {
    role: 'Navegadora',
    effectText: 'Cada ♦ Berry no combo dá +2 Moedas e +1 Vontade a cada 50 Moedas que você tiver (máx. 250 Moedas).',
    dreamText: 'Ganhe 50 Moedas com cartas ♦ Berries',
    awakenedText: 'Cada ♦ Berry no combo dá +3 Moedas e +1 Vontade a cada 25 Moedas que você tiver (máx. 250 Moedas).',
  },
  usopp: {
    role: 'Atirador',
    effectText: 'Altera o número de 1 carta em ±1 a ±4 (entre 3 e 10). Mais longe = maior chance de ser descoberto e removido ao jogar (20%/35%/55%/75%).',
    dreamText: 'Vença uma luta no seu último ataque',
    awakenedText: 'Chance de ser descoberto muito menor (0% / 10% / 20% / 30%).',
  },
  sanji: {
    role: 'Cozinheiro',
    effectText: 'Após cada vitória, 1 carta do seu ataque vencedor ganha +5 de Poder permanentemente.',
    dreamText: 'All-Blue: Jogue um ataque com 5 cartas azuis ♠ (Lâminas)',
    awakenedText: 'Ataques All-Blue (5 cartas azuis ♠) dobram sua Vontade (×2). Após cada vitória, 2 cartas do seu ataque vencedor ganham +10 de Poder permanentemente.',
  },
  chopper: {
    role: 'Médico',
    effectText: 'Dá +6 de Guarda todo turno. A cada 3 ♣ Rumbles pontuando cura +1 de Casco; com Casco Cheio, cada ♣ Rumble vira +2 Vontade!',
    dreamText: 'Use 12 ♣ Rumbles em combos',
    awakenedText: 'Dá +12 de Guarda todo turno. A cada 2 ♣ Rumbles pontuando cura +1 de Casco; com Casco Cheio, cada ♣ Rumble vira +4 Vontade e 2× Poder!',
  },
  robin: {
    role: 'Arqueóloga',
    effectText: 'Regras de Chefe ficam DESATIVADAS no seu 4º ataque.',
    dreamText: 'Colete 3 Poneglyphs',
    awakenedText: 'Regras de Chefe ficam DESATIVADAS no seu 2º e 4º ataques.',
  },
  franky: {
    role: 'Carpinteiro',
    effectText: 'Jogue 5 cartas em um ataque para multiplicar sua Vontade total por ×1.5.',
    dreamText: 'Jogue 4 ataques usando 5 cartas',
    awakenedText: 'Jogue 5 cartas em um ataque para multiplicar sua Vontade total por ×2.',
  },
  brook: {
    role: 'Músico',
    effectText: 'Sua carta mais à esquerda no combo ativa duas vezes (arraste cartas na mão para reordenar).',
    dreamText: 'Ative 10 acertos extras de cartas',
    awakenedText: 'Tanto a carta mais à esquerda quanto a mais à direita no combo ativam duas vezes.',
  },
  jinbe: {
    role: 'Timoneiro',
    effectText: 'Se suas cartas guardadas bloquearem o Golpe inimigo, multiplica sua Vontade total por ×1.5.',
    dreamText: 'Bloqueie 5 Golpes inimigos',
    awakenedText: 'Se suas cartas guardadas bloquearem o Golpe inimigo, multiplica sua Vontade total por ×2.',
  },
  ace: {
    role: 'Punhos de Fogo',
    effectText: 'Cada ♥ Coração no combo dá +2 Vontade.',
    dreamText: 'Use 20 ♥ Corações em combos',
    awakenedText: 'Cada ♥ Coração no combo conta seu Poder duas vezes e dá +4 Vontade.',
  },
  hancock: {
    role: 'Imperatriz',
    effectText: 'Multiplica sua Vontade total por ×1.5 em Trinca, Tripulação Cheia, Quadra ou Quina.',
    dreamText: 'Jogue 4 combos de Trinca ou superior',
    awakenedText: 'Multiplica sua Vontade total por ×2.25 em Trinca, Tripulação Cheia, Quadra ou Quina.',
  },
  yamato: {
    role: 'Princesa Oni',
    effectText: 'Combos de Sequência e Overdrive multiplicam sua Vontade total por ×1.75.',
    dreamText: 'Jogue 4 Sequências ou Overdrives',
    awakenedText: 'Sequência e Overdrive multiplicam sua Vontade por ×2.5 e dão +30 de Poder.',
  },
  carrot: {
    role: 'Vigia Mink',
    effectText: 'Cada Manobra usada nesta rodada dá +1 Vontade e +8 Poder ao seu ataque.',
    dreamText: 'Use 15 Manobras',
    awakenedText: 'Cada Manobra usada nesta rodada dá +2 Vontade e +12 Poder (comece a Rodada 1 com +1 Manobra extra).',
  },
  bonney: {
    role: 'Futuro Distorcido',
    effectText: 'Ganha +1 Vontade a cada 5 chefes derrotados nesta partida (máx. +4 Vontade).',
    dreamText: 'Derrote 5 chefes com Bonney na tripulação',
    awakenedText: 'Ganha +1 Vontade a cada 4 chefes derrotados (máx. +5 Vontade) e +1 de Poder por chefe derrotado.',
  },
  sabo: {
    role: 'Revolucionário',
    effectText: 'Se suas cartas pontuando tiverem 3+ naipes diferentes, multiplica Vontade por ×1.5 (×1.75 em Todos os Naipes).',
    dreamText: 'Jogue 5 ataques com 3+ naipes pontuando',
    awakenedText: '3+ naipes diferentes pontuando multiplicam Vontade por ×2 (×2.5 em Todos os Naipes).',
  },
  kuma: {
    role: 'Tirano',
    effectText: 'Adiciona 50% da sua Guarda na mão como Poder bônus no ataque.',
    dreamText: 'Alcance 30+ de Guarda em 5 ataques',
    awakenedText: 'Adiciona 100% da sua Guarda como Poder bônus e +1 Vontade a cada 15 de Guarda.',
  },
  mihawk: {
    role: 'Olhos de Falcão',
    effectText: 'Cartas 9 ou 10 pontuando dão +2 Vontade; ataques com 1–3 cartas multiplicam Vontade por ×1.5.',
    dreamText: 'Use 15 cartas 9 ou 10 em combos',
    awakenedText: 'Cartas 9 ou 10 pontuando dão +3 Vontade; ataques com 1–3 cartas multiplicam Vontade por ×2.25.',
  },
  rayleigh: {
    role: 'Rei das Trevas',
    effectText: 'Ganha +1 Vontade por cada Carga de Haki acumulada (máx. +6 Vontade).',
    dreamText: 'Gaste 6 Cargas de Haki',
    awakenedText: 'Ganha +2 Vontade por Carga de Haki (máx. +12) e +1 Haki bônus a cada 2 chefes.',
  },
  garp: {
    role: 'Herói da Marinha',
    effectText: 'Dá +30 de Poder em todo ataque, mais +3 Vontade sempre que a Regra do Chefe estiver ativa.',
    dreamText: 'Derrote 4 chefes com a Regra do Chefe ativa',
    awakenedText: 'Dá +60 de Poder em todo ataque, mais ×1.75 Vontade sempre que a Regra do Chefe estiver ativa.',
  },
};

const PT_FRUITS = {
  gum_gum: {
    name: 'Fruta Gum-Gum',
    cardEffect: 'Permite que uma Sequência de 5 cartas pule 1 número faltando (ex: 4-5-6-8-9).',
  },
  flame_flame: {
    name: 'Fruta Flame-Flame',
    cardEffect: 'Destrói esta carta após pontuar e passa permanentemente o Poder dela para a carta vizinha.',
  },
  chop_chop: {
    name: 'Fruta Chop-Chop',
    cardEffect: 'Divide uma carta (6 ou maior) em duas cartas permanentes com metade do número, arredondado para baixo (mesmo naipe).',
  },
  op_op: {
    name: 'Fruta Op-Op',
    cardEffect: 'Naipe curinga — você escolhe o naipe dela toda vez que jogar.',
  },
  clone_clone: {
    name: 'Fruta Clone-Clone',
    cardEffect: 'Número curinga — clique no número dela na mão para copiar o número de outra carta na mão.',
  },
  tremor_tremor: {
    name: 'Fruta Tremor-Tremor',
    cardEffect: 'Quando esta carta pontua, ela ativa DUAS VEZES (Poder e tripulação contam de novo; acumula com Brook).',
  },
  rumble_rumble: {
    name: 'Fruta Rumble-Rumble',
    cardEffect: 'Sempre que você trocar esta carta com Manobra, ela ganha +3 de Poder permanentemente pela partida.',
  },
  barrier_barrier: {
    name: 'Fruta Barrier-Barrier',
    cardEffect: 'Conta como Guarda dobrada (×2) na mão e é imune à destruição de Enel e Wapol.',
  },
  gold_gold: {
    name: 'Fruta Gold-Gold',
    cardEffect: 'Dá +5 Moedas toda vez que esta carta pontua.',
  },
  glint_glint: {
    name: 'Fruta Glint-Glint',
    cardEffect: 'Sempre começa na sua mão inicial no Turno 1 e dá +1 Manobra na primeira vez que pontuar em cada luta.',
  },
  mochi_mochi: {
    name: 'Fruta Mochi-Mochi',
    cardEffect: 'Grudenta — após ser jogada em um ataque, volta para sua mão em vez do Monte de Descarte.',
  },
  ice_ice: {
    name: 'Fruta Ice-Ice',
    cardEffect: 'Quando esta carta pontua, congela o chefe e reduz o Golpe dele em -5 neste turno.',
  },
  horm_horm: {
    name: 'Fruta Horm-Horm',
    cardEffect: 'Toda vez que esta carta pontua, ela ganha +2 de Poder permanentemente pelo resto da partida.',
  },
  press_press: {
    name: 'Fruta Press-Press',
    cardEffect: 'Quando esta carta pontua como o maior número do ataque, multiplica sua Vontade por ×1.35.',
  },
  heal_heal: {
    name: 'Fruta Heal-Heal',
    cardEffect: 'Uma vez por luta, quando esta carta pontua, repara +1 de Casco do Navio (se danificado).',
  },
  magnet_magnet: {
    name: 'Fruta Magnet-Magnet',
    cardEffect: 'Quando esta carta pontua, ganha +4 de Poder para cada carta do mesmo naipe guardada na sua mão.',
  },
  azure_dragon: {
    name: 'Fruta Fish-Fish: Azure Dragon',
    cardEffect: 'Se esta carta pontuar no ataque vencedor, você ganha +1 Carga de Haki bônus.',
  },
};

const PT_RULES = {
  alvida_rule: { name: 'Pele Escorregadia', desc: 'Cartas ímpares (3, 5, 7, 9) dão -2 de Poder cada.' },
  morgan_rule: { name: 'Autoridade do Machado', desc: 'Prende 1 carta aleatória no início da luta.' },
  buggy_rule: { name: 'Truque Chop-Chop', desc: 'Ataques Solo e Par causam 30% menos dano.' },
  kuro_rule: { name: 'Shakushi', desc: 'Você começa a Rodada 1 com apenas 1 Manobra em vez de 2.' },
  krieg_rule: { name: 'Armadura de Aço Wootz', desc: 'Reduz o dano final de todo ataque em -50.' },
  arlong_rule: { name: 'Ganância de Berries', desc: 'Cartas ♦ não dão Poder nem Guarda.' },
  mr3_rule: { name: 'Cadeado de Cera', desc: 'Prende 1 carta aleatória no início de toda rodada.' },
  wapol_rule: { name: 'Munch-Munch', desc: 'Come sua carta guardada de maior valor antes do 2º Golpe (some nesta luta).' },
  crocodile_rule: { name: 'Dreno do Deserto', desc: 'Atacar sem ♥ custa 1 Manobra na próxima rodada.' },
  bellamy_rule: { name: 'Spring Hopper', desc: 'Ganha +3 de Golpe após cada ataque que sobreviver.' },
  enel_rule: { name: 'El Thor', desc: 'Antes de cada golpe, destrói 1 carta guardada aleatória nesta luta.' },
  foxy_rule: { name: 'Raio Noro-Noro', desc: 'Máximo de 4 cartas por ataque (combos de 5 cartas não podem ser jogados).' },
  blueno_rule: { name: 'Tekkai', desc: 'Ataques com menos de 50 de Poder causam 40% menos dano.' },
  lucci_rule: { name: 'Silêncio Rokushiki', desc: 'No seu N-ésimo ataque, o tripulante no espaço N fica silenciado.' },
  moria_rule: { name: 'Corte de Sombra', desc: 'Cartas ♠ Lâminas dão 0 de Guarda quando ficam na mão.' },
  magellan_rule: { name: 'Venom Demon', desc: 'Reduz sua Guarda em -4 todo turno.' },
  akainu_rule: { name: 'Expurgo de Magma', desc: 'Cartas trocadas com Manobra são removidas pelo resto da partida (6 ataques).' },
  hody_rule: { name: 'Esteroide de Energia', desc: '+5 de Golpe nos ataques 3 e 4, mas recebe +15% de dano no ataque 4.' },
  caesar_rule: { name: 'Asfixia de Gás', desc: 'Tamanho da mão reduzido para 7 cartas em vez de 8.' },
  doflamingo_rule: { name: 'Fios Parasitas', desc: 'Marca 2 cartas na mão; elas não podem ser trocadas e seu ataque precisa incluir ambas.' },
  cracker_rule: { name: 'Soldados de Biscoito', desc: 'Seu 1º ataque causa 50% menos dano enquanto quebra a armadura dele.' },
  katakuri_rule: { name: 'Visão do Futuro', desc: 'Jogar o mesmo tipo de combo duas vezes seguidas causa 50% menos dano.' },
  kaido_rule: { name: 'Escamas de Dragão', desc: 'Recupera 10% da Determinação máxima após cada ataque que sobreviver.' },
  lucci_awk_rule: { name: 'Rokushiki Despertado', desc: 'Seu 1º ataque causa 35% menos dano, e o Golpe aumenta em +4 a cada turno.' },
  saturn_rule: { name: 'Olhar Abissal', desc: 'Silencia AMBOS os espaços N e N+1 no seu N-ésimo ataque.' },
  gaban_rule: { name: 'Devorador de Montanhas', desc: 'Todos os efeitos de Akuma no Mi ficam DESATIVADOS e 1 carta começa Presa.' },
  gunko_rule: { name: 'Destino Arrow-Arrow', desc: 'Marca 1 carta obrigatória no ataque E reduz toda Vontade em 25% (×0.75).' },
  blackbeard_rule: { name: 'Vórtice Sombrio', desc: 'Todos os efeitos de Akuma no Mi ficam desativados.' },
};

const PT_DEBUFFS = {
  seastone_bind: {
    name: 'Prisão de Kairoseki',
    desc: 'Ainda conta para formar combos, mas não dá Poder nem Guarda, desativa a tripulação no ataque e perde o efeito de Fruta até ser curada.',
  },
};

export function t(key, vars = {}) {
  const dict = UI_STRINGS[currentLang] || UI_STRINGS.en;
  let str = dict[key] ?? UI_STRINGS.en[key] ?? key;
  if (typeof str !== 'string') return str;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

export function tSuitName(suitId) {
  if (currentLang === 'pt-BR' && PT_SUITS[suitId]) return PT_SUITS[suitId];
  if (suitId === 'fists') return 'Rumbles';
  return suitId.charAt(0).toUpperCase() + suitId.slice(1);
}

export function tHand(hand) {
  if (currentLang === 'pt-BR' && PT_HANDS[hand.id]) {
    return { ...hand, ...PT_HANDS[hand.id] };
  }
  return hand;
}

export function tCaptain(cap) {
  if (currentLang === 'pt-BR' && PT_CAPTAINS[cap.id]) {
    return { ...cap, ...PT_CAPTAINS[cap.id] };
  }
  return cap;
}

export function tCrew(m) {
  if (currentLang === 'pt-BR' && PT_CREW[m.id]) {
    return { ...m, ...PT_CREW[m.id] };
  }
  return m;
}

export function tFruit(f) {
  if (currentLang === 'pt-BR' && PT_FRUITS[f.id]) {
    return { ...f, ...PT_FRUITS[f.id] };
  }
  return f;
}

export function tRule(rule) {
  if (!rule) return rule;
  if (currentLang === 'pt-BR' && PT_RULES[rule.id]) {
    return { ...rule, ...PT_RULES[rule.id] };
  }
  return rule;
}

const PT_STAKES = {
  grand_line: { name: 'Grand Line', desc: 'Viagem padrão de 27 chefes.' },
  calm_belt: { name: 'Calm Belt', desc: 'Todos os Chefes têm +25% de Determinação.' },
  tight_deck: { name: 'Mão Reduzida', desc: 'Limite de 7 cartas na mão em vez de 8.' },
  skirmish: { name: 'Escaramuça', desc: 'Jogue no máximo 4 cartas por ataque.' },
  pirate_king: { name: 'Rei dos Piratas', desc: '+30% Determinação · Limite de 7 cartas na mão.' },
};

export function tStake(stake) {
  if (!stake) return stake;
  if (currentLang === 'pt-BR' && PT_STAKES[stake.id]) {
    return { ...stake, ...PT_STAKES[stake.id] };
  }
  return stake;
}

export function tDebuff(d) {
  if (!d) return d;
  if (currentLang === 'pt-BR' && PT_DEBUFFS[d.id]) {
    return { ...d, ...PT_DEBUFFS[d.id] };
  }
  return d;
}

export function applyStaticTranslations() {
  document.documentElement.lang = currentLang;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (key) el.textContent = t(key);
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const key = el.dataset.i18nHtml;
    if (key) el.innerHTML = t(key);
  });
  document.querySelectorAll('[data-i18n-tip-title]').forEach((el) => {
    const key = el.dataset.i18nTipTitle;
    if (key) el.dataset.tipTitle = t(key);
  });
  document.querySelectorAll('[data-i18n-tip]').forEach((el) => {
    const key = el.dataset.i18nTip;
    if (key) el.dataset.tip = t(key);
  });
}
