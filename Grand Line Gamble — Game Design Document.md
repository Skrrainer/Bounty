# Grand Line Gamble — Game Design Document

**Genre:** One Piece Roguelike Poker-Style Deckbuilder  
**Platform:** Web Browser (Desktop & Mobile — optimized for Samsung Galaxy Z Fold 7 closed & open layouts)  
**Languages:** English (`EN`) & Brazilian Portuguese (`PT-BR`, keeping One Piece proper nouns untranslated)  
**Live Build:** https://skrrainer.github.io/Bounty/

---

## 1. High Concept & Core Loop

**Grand Line Gamble** is a tactical roguelike deckbuilder where every hand forces a single sharp tradeoff: **split your 8 cards between attacking the boss and defending your ship**.

- **Played cards (1–5)** form a poker-style combo that deals `Power × Will` damage to the boss's **Resolve**.
- **Kept cards (unplayed)** automatically form your **Guard** against the boss's **Strike**. If `Guard < Strike` and the boss survives your attack, your ship loses **1 Hull** (`0 Hull = Defeat`).
- **Crewmates** grow over the run by pursuing their personal **Dreams**, unlocking permanent **Awakened** upgrades.

### Run Flow (27-Boss Chronological Gauntlet)
```
Captain & Starting Crew Selection
        ↓
Boss Fight (#1 Alvida → #27 Gunko)
  • Defeat boss within 4 Attacks (6 vs. Akainu)
  • Gain Bounty (total damage dealt), Coins, +1 Haki Charge
  • Post-win triggers (Chopper Hull repair, Sanji permanent card cooking)
        ↓
Port Shop (after every boss)
  • Tavern (Recruit Crew, up to 5 slots)
  • Black Market (Devil Fruit + Poneglyphs if Robin is in crew)
  • Combo Training (3 random combos available per Port)
  • Shipyard (Repair Hull / Raise Max Hull to 6)
        ↓
Boss Prep Choice
  • Lie Low — normal Resolve, Strike, and rewards
  • Make a Scene! — Boss gets +25% Resolve & +4 Strike, Bounty & Coin rewards DOUBLE
        ↓
Next Boss (repeat until #27 Gunko is defeated → Pirate King!)
```

---

## 2. Starting Resources & Ship Stats

| Resource | Starting Value | Notes |
|---|---|---|
| **Deck** | 32 cards | 4 Suits × Values `3–10` (1 copy of each) |
| **Hand Size** | 8 cards | Reduced to 7 cards against Caesar Clown |
| **Ship Hull** | `5 / 5` | Upgradeable once per run to `6 / 6` at the Shipyard (`25c`) |
| **Coins** | `35c` | Spent at Port Shops between bosses |
| **Haki Charges** | `1` | Gain `+1` after every boss defeated |
| **Bounty** | `0 ฿` | Total score; unlocks stronger Crewmates in Port Taverns |
| **Attacks per Boss** | `4` | `6` against Akainu |
| **Maneuvers (Redraws)** | `2 / round` | Refreshes every round (`1` on Round 1 vs. Kuro) |

---

## 3. Deck, Suits & Card Properties

### Suits (4 Suits × 8 Cards = 32 Cards)
| Suit | Symbol | Color | Cards | Key Synergies & Counters |
|---|---|---|---|---|
| **Blades** | `♠` | Blue (`#0284C7`) | 8 (`3–10`) | Zoro (`+2/+4 Will`, `2× Power`, `10%` counter); Sanji (All-Blue = 5 `♠`); Moria (`♠` gives 0 Guard) |
| **Rumbles** | `♣` | Green (`#047857`) | 8 (`3–10`) | Chopper (every `3/2` scoring `♣` heals `+1 Hull`; at Full Hull Overheals into `+2/+4 Will` & `2× Power` Awk) |
| **Berries** | `♦` | Gold (`#B45309`) | 8 (`3–10`) | Nami (`+2/+3c` & `+1 Will` per `50/25c`); Arlong (`♦` gives 0 Power & 0 Guard) |
| **Hearts** | `♥` | Crimson (`#D91B45`) | 8 (`3–10`) | Ace (`+2/+4 Will`, `2× Power`); Crocodile (no `♥` played = `-1` Maneuver next round) |

### Card Values (`3–10`)
- Each card's numeric value equals both its **Base Power** (when scored) and its **Base Guard** (when kept in hand).
- **Permanent `bonusPower`** (from Sanji or Flame-Flame Fruit) adds to both Power and Guard for the rest of the run.
- **Total starting deck Power/Guard:** `208` (`52` per suit, average card value `6.5`).

### Debuffs & Card States
- **Seastone Bind:** Card still counts toward forming combos, but contributes **0 Power** and **0 Guard**, disables all Crew triggers for that attack, and loses its Devil Fruit effect (ignored while Armament Haki is active).
- **Marked (Doflamingo / Gunko):** Cannot be redrawn via Maneuver; your attack must include all marked cards.
- **Buggy Chop (`×2`):** Counts as two cards of its rank for combos for the rest of that fight.
- **Usopp's Lie (`N*`):** Temporarily pretends to be another value within `±4` (clamped `3–10`) for that turn.

---

## 4. Combat Mechanics & Controls

### Damage Formula
1. **Base Combo Power & Will** come from the highest valid combo formed by your `1–5` played cards (plus any Port Training levels: `+5 Power` and `+1 Will` per level).
2. **Scoring Cards (Right-to-Left animation):** Each card that participates in the combo adds its `value + bonusPower` to Power and triggers per-card Crewmates (Zoro, Ace, Nami). Brook retriggers the leftmost scoring card (and rightmost when Awakened).
3. **Multiplicative Crewmates (Slot 1 → Slot 5):** Franky, Jinbe, Hancock, and Awakened Sanji multiply total Will in slot order.
4. **Captain / Boss Will Modifiers:** Luffy Gear 2nd (`×2 Will`), Gunko (`×0.75 Will`).
5. **Final Damage:** `floor(Power × Will)` modified by active Boss Damage Rules (Buggy, Don Krieg, Blueno, Cracker, Katakuri, Gaban, Hody).

> Only cards that actually form the combo (**Score** cards) add Power and trigger Crewmates. Uninvolved played cards are marked **Extra** (useful for triggering Franky's 5-card requirement or clearing cards).

### Defense (Guard vs. Strike)
- Every unplayed card left in hand adds `value + bonusPower` to **Guard** (plus Chopper's `+6 / +12`, minus Magellan's `-4`, doubled by Armament Haki).
- Each round, the boss rolls a Strike within `baseStrike ± 4` (modified by Bellamy's `+3` stacking or Hody's `+5` on Attacks 3–4).
- If the boss is defeated on your attack, their Strike is **prevented**.
- If the boss survives and `Guard ≥ Strike`, the Strike is **blocked** (triggering Jinbe, Chopper Dream, and Zoro's `10%` per kept `♠` counterattack). Otherwise, you lose **1 Hull** on Bosses `#1–#16`, or **2 Hull** on high-tier bosses `#17 Akainu → #27 Gunko`.

### Controls (Desktop & Mobile)
- **Play Toggle:** Click / Tap or **Swipe ↑** on a card.
- **Redraw Toggle:** Right-click or **Swipe ↓** on a card.
- **Reorder Hand:** Hold or drag a card horizontally to reposition it (neighboring cards shake to indicate drop target; automatically turns off the Sort filter, enabling precise Brook leftmost/rightmost setups).
- **Tooltips:** Hover on desktop; **380ms long-press** on mobile (suppresses tap so you can inspect without accidentally clicking).

---

## 5. Action Combos (Probability-Ranked)

| Rank | Combo | Requirement | Base Power | Base Will |
|---|---|---|---|---|
| 11 | **Five of a Kind** | 5 cards of the same value *(requires Buggy Chop or Chop-Chop Fruit)* | 120 | 11 |
| 10 | **Overdrive** | 5 consecutive values of the same suit | 110 | 10 |
| 9 | **Monochrome** | 5 cards of the same suit | 65 | 6 |
| 8 | **Core** | 4 cards of the same value | 75 | 7 |
| 7 | **Full Crew** | Triad + Match (3 of one value + 2 of another) | 40 | 4 |
| 6 | **Escalation** | 5 consecutive values | 30 | 4 |
| 5 | **Triad** | 3 cards of the same value | 25 | 3 |
| 4 | **Double Match** | 2 different Matches (4 cards) | 20 | 3 |
| 3 | **All-Hands** | 4 cards, 1 of each suit | 15 | 2 |
| 2 | **Match** | 2 cards of the same value | 10 | 2 |
| 1 | **Solo** | Highest single card scores | 5 | 1 |

---

## 6. Captains (8 — Skill-Only, Mission-Unlockable)

Every Captain has **1 signature Active Skill (1/fight)** and no passives. Unlockable Captains stay permanently unlocked in `localStorage` once their mission is completed.

| Captain | Unlock Mission | Active Skill (1/fight) |
|---|---|---|
| **Monkey D. Luffy** | Starter (Unlocked) | **Gear 2nd:** Multiply your Will by `×1.5` on your next attack. |
| **Trafalgar Law** | Starter (Unlocked) | **Room:** Swap 1 card in hand with any card remaining in your Draw Pile (sorted, not draw order). |
| **Buggy the Clown** | Starter (Unlocked) | **Chop:** Pick 1 card in hand to count as **TWO** cards of its number for combos this fight. |
| **Shanks** *(Pure Haki)* | Spend **6 Haki Charges** in a single run | **Haki Mastery:** Gain **+1 Haki Charge** and **cancel the Boss Rule** this turn (Pure Haki — no Devil Fruit). |
| **Edward Newgate** | Deal **3,000+ damage** in a single attack | **Quake Punch:** Your **highest scoring card** triggers **twice** on your next attack. |
| **Marshall D. Teach** | Feed **3 Devil Fruits** in a single run | **Anomaly (Passive Only):** Cards can hold **2 Devil Fruits** at once without being destroyed (a 3rd destroys it), and any dual-fruit card gains **`+15 Power` & `+1 Will`** when it scores. |
| **Eustass Kid** | Win **5 bosses** using **Make a Scene!** | **Damned Punk:** Gain **+6 Power** on your next attack for every card **kept in hand**. |
| **Gol D. Roger** *(Pure Haki)* | Defeat **Boss #27 (Gunko)** | **Divine Departure:** **All played cards score** on your next attack (no Extra cards) and gain **+3 Will**. |

---

## 7. Crewmates & Dreams (11)

Players start with **1 Starter Crewmate** (Slot 1) and can recruit up to **5 total Crewmates** at Port Taverns (`15c` each). Crewmates can be freely reordered between Slots `1–5` during combat (crucial for dodging Rob Lucci's Slot Silence).

### Starters (6 — `0 ฿` min Bounty)
| Crewmate | Role | Base Skill | Dream | Awakened Skill |
|---|---|---|---|---|
| **Roronoa Zoro** | Swordsman | Each scoring `♠` gives `+2 Will`. When blocking a Strike, each kept `♠` counters for `10%` of attack damage. | Beat **3 bosses** with a combo using `2+ ♠` | Each scoring `♠` counts its **Power twice** and gives **`+4 Will`**. |
| **Nami** | Navigator | Each scoring `♦` gives **`+2 Coins`** and **`+1 Will` per `50 Coins`** held (max `250 Coins` → `+5 Will`). | Earn **50 Coins** from `♦` Berries | Each scoring `♦` gives **`+3 Coins`** and **`+1 Will` per `25 Coins`** held (max `250 Coins` → `+10 Will`). |
| **Usopp** | Sniper | Shift 1 card's number by `±1` to `±4` (within `3–10`). Hidden until played; fail chance scales by distance (`20% / 35% / 55% / 75%`). If caught, that card breaks & drops while remaining cards still score. | Win a fight on your **very last attack** | Much lower fail chance (**`0% / 10% / 20% / 30%`**). |
| **Sanji** | Cook | After every win, 1 card from your winning attack permanently gains **`+5 Power`**. | **All-Blue:** Play an attack with 5 blue `♠` cards | **All-Blue attacks double Will (`×2`)**; after every win, 2 winning cards permanently gain **`+10 Power`**. |
| **Tony Tony Chopper** | Doctor | Gives **`+6 Guard`** every turn. Every **3 scoring `♣` Rumbles** heals `+1 Hull`; at **Full Hull**, each scoring `♣` Rumble **Overheals** into **`+2 Will`**. | Score **12** `♣` Rumbles | Gives **`+12 Guard`** every turn. Every **2 scoring `♣` Rumbles** heals `+1 Hull`; at **Full Hull**, each scoring `♣` Rumble **Overheals** into **`+4 Will` & `2× Power`**. |
| **Nico Robin** | Archaeologist | Reveals upcoming Boss rules early. | Collect **3 Poneglyphs** (only appear in Port while Robin is in crew) | **Boss rules are turned OFF** on your **2nd and 4th attacks**. |

### Port Tavern Recruits (14 — Bounty-Gated, 3 offered per Port)
| Crewmate | Role | Min Bounty | Base Skill | Dream | Awakened Skill |
|---|---|---|---|---|---|
| **Franky** | Shipwright | `3,000 ฿` | Play 5 cards in an attack → **`×1.5 Will`**. | Play **4** attacks using 5 cards | Play 5 cards in an attack → **`×2 Will`**. |
| **Brook** | Musician | `3,000 ฿` | Leftmost scoring card activates **twice** (power + crew procs). | Activate **10** extra card hits | Both **leftmost AND rightmost** scoring cards activate twice. |
| **Yamato** | Oni Princess | `3,000 ฿` | Escalation & Overdrive → **`×1.75 Will`**. | Play **4** Escalations/Overdrives | Escalation & Overdrive → **`×2.5 Will` & `+30 Power`**. |
| **Carrot** | Mink Lookout | `3,000 ฿` | Each Maneuver used this round → **`+1 Will` & `+10 Power`**. | Use **15** Maneuvers | Each Maneuver → **`+2 Will` & `+15 Power`** (+1 Round 1 Maneuver). |
| **Jewelry Bonney** | Distorted Future | `15,000 ฿` | **`+1 Will`** per **5** bosses defeated (max `+4`). | Defeat **5** bosses with Bonney | **`+1 Will`** per **3** bosses defeated (max `+7`) + **`+2 Power`** per boss defeated. |
| **Jinbe** | Helmsman | `15,000 ฿` | If kept Guard blocks enemy Strike → **`×1.5 Will`**. | Block **5** enemy Strikes | If kept Guard blocks enemy Strike → **`×2 Will`**. |
| **Boa Hancock** | Empress | `15,000 ฿` | Triad, Full Crew, Core, or Five of a Kind → **`×1.5 Will`**. | Play **4** Triad+ combos | Triad+ combos → **`×2.25 Will`**. |
| **Sabo** | Revolutionary | `15,000 ฿` | 3+ scoring suits → **`×1.5 Will`** (**`×1.75`** All-Hands). | Play **5** attacks with 3+ suits | 3+ scoring suits → **`×2 Will`** (**`×2.5`** All-Hands). |
| **Bartholomew Kuma** | Tyrant | `15,000 ฿` | Adds **50% of kept Guard** as bonus Power. | Reach **30+ Guard** in 5 attacks | Adds **100% of kept Guard** as bonus Power + **`+1 Will` per 15 Guard**. |
| **Portgas D. Ace** | Fire Fist | `50,000 ฿` | Each scoring `♥` gives **`+2 Will`**. | Use **20** scoring `♥` Hearts | Each scoring `♥` counts its **Power twice** and gives **`+4 Will`**. |
| **Sanji** | Cook | `50,000 ฿` | After every win, 1 winning card gains **`+5 Power`**. | **All-Blue:** 5 blue `♠` cards | **All-Blue `×2 Will`**; 2 winning cards gain **`+10 Power`**. |
| **Dracule Mihawk** | Hawk Eyes | `50,000 ฿` | Scoring `9`/`10` → **`+2 Will`**; 1–3 card attacks → **`×1.5 Will`**. | Score **15** `9`s or `10`s | Scoring `9`/`10` → **`+3 Will`**; 1–3 card attacks → **`×2.25 Will`**. |
| **Silvers Rayleigh** | Dark King | `50,000 ฿` | **`+1 Will`** per Haki Charge held (max `+6`). | Spend **6** Haki Charges | **`+2 Will`** per Haki Charge (max `+12`) + **`+1 Haki`** every 2 bosses. |
| **Monkey D. Garp** | Hero of the Marines | `50,000 ฿` | **`+30 Power`** every attack + **`+3 Will`** when Boss Rule active. | Defeat **4** bosses with Rule active | **`+60 Power`** every attack + **`×1.75 Will`** when Boss Rule active. |

---

## 8. Haki & Devil Fruits

### Haki (Start with 1 Charge, +1 per Boss Defeated)
1. **Armament Haki (`1 Charge`):** Ignore all card debuffs this turn and **double your Guard (`×2`)**.
2. **Observation Haki (`2 Charges`):** Inspect the next **5 cards** in your Draw Pile and **drag-and-drop** them horizontally to set their exact draw order.
3. **Conqueror's Haki (`3 Charges`):** **Cancels the Boss Rule** for this turn.

### Devil Fruits (`20c` at Black Market — 2 random fruits offered per Port)
Feed a Devil Fruit to any card in hand during combat for a **permanent** deck upgrade. **Warning:** Feeding a **2nd Devil Fruit** to a card permanently **destroys** it! All Devil Fruit effects turn OFF in Storms and against Saint Jaygarcia Saturn.

- **Gum-Gum Fruit:** Lets a 5-card Escalation skip 1 missing number (e.g., `4-5-6-8-9`).
- **Flame-Flame Fruit:** Destroys the card after it scores and permanently transfers its Power (`value + bonusPower`) to an adjacent card.
- **Chop-Chop Fruit:** Splits a card (`6+`) into two permanent cards of `floor(value / 2)` of the same suit.
- **Op-Op Fruit:** Wild suit — click the card's corner suit icon anytime to cycle its suit.
- **Clone-Clone Fruit:** Wild number — click its number in hand to copy the number of another card in hand.
- **Tremor-Tremor Fruit:** Triggers **twice** when it scores (adds Power & crew triggers a 2nd time; stacks with Brook).
- **Rumble-Rumble Fruit:** Permanently gains **+3 Power** for the run whenever redrawn with a Maneuver.
- **Barrier-Barrier Fruit:** **×2 Guard** when kept in hand, and immune to Enel & Wapol card destruction.
- **Gold-Gold Fruit:** Grants **+5 Coins** every time this card scores.
- **Glint-Glint Fruit:** Always starts in your **opening hand** on Turn 1, and grants **+1 Maneuver** the first time it scores each fight.
- **Mochi-Mochi Fruit:** **Sticky** — returns to your hand after being played instead of going to Discard.
- **Ice-Ice Fruit:** Freezes the boss when scored, reducing their **Strike by -5** this turn.
- **Horm-Horm Fruit:** Permanently gains **+2 Power** for the run every time it scores.
- **Press-Press Fruit:** Multiplies Will by **×1.35** when it scores as the highest number in your attack.
- **Heal-Heal Fruit:** Once per fight when scored, repairs **+1 Ship Hull** (if damaged).
- **Magnet-Magnet Fruit:** Gains **+4 Power** for every card of the same suit kept in your hand when scored.
- **Fish-Fish Fruit: Azure Dragon:** Grants **+1 bonus Haki Charge** if it scores on your winning attack.

---

## 9. Port Shop Economy

Visited after every boss victory (`26 Ports` total across a full run):
- **Tavern (`15c`):** Offers **3 random** unowned Crewmates whose `minBounty` you've unlocked. You may dismiss existing crew to free slots (loses Dream progress).
- **Black Market (`20c`):** Offers 1 random Devil Fruit, plus an **Ancient Poneglyph (`20c`)** if **Robin** is in your crew and you have `< 3`.
- **Training (`15c`, +`5c` per level on that combo):** Offers **3 random combos** per Port. Each upgrade permanently adds **`+5 Power` and `+1 Will`** to that combo.
- **Shipyard:** Repair `+1 Hull` (`10c`) or Raise Max Hull to `6` + heal `+1` (`25c`, once per run).

---

## 10. Full 27-Boss Chronological Gauntlet

| # | Boss | Arc | Resolve | Base Strike | Coins | Unique Boss Rule |
|---|---|---|---|---|---|---|
| 1 | **Alvida** | East Blue | 600 | 12 | 15c | **Slip-Slip Skin:** Odd cards (3, 5, 7, 9) give `-2` Power each. |
| 2 | **Captain Morgan** | East Blue | 850 | 14 | 15c | **Axe-Hand Authority:** Binds 1 random card at fight start. |
| 3 | **Buggy the Clown** | East Blue | 1,150 | 15 | 15c | **Chop-Chop Trick:** Solo & Match deal 30% less damage. |
| 4 | **Captain Kuro** | East Blue | 1,450 | 16 | 16c | **Shakushi:** Round 1 starts with 1 Maneuver instead of 2. |
| 5 | **Don Krieg** | East Blue | 1,800 | 17 | 16c | **Wootz Steel Armor:** Flat `-50` final damage on every attack. |
| 6 | **Arlong** | East Blue | 2,200 | 18 | 17c | **Berry Greed:** `♦` Berries add 0 Power and 0 Guard. |
| 7 | **Mr. 3** | Little Garden | 2,800 | 18 | 17c | **Candle Lock:** Binds 1 random card at the start of every round. |
| 8 | **Wapol** | Drum Island | 3,500 | 19 | 18c | **Munch-Munch:** Eats your highest kept card before his 2nd Strike (gone for fight). |
| 9 | **Sir Crocodile** | Alabasta | 4,300 | 20 | 18c | **Desert Drain:** Attacking without `♥` costs 1 Maneuver next round. |
| 10 | **Bellamy** | Jaya | 5,300 | 21 | 18c | **Spring Hopper:** Gains `+3` Strike after every attack he survives. |
| 11 | **Enel** | Skypiea | 6,500 | 22 | 19c | **El Thor:** Destroys 1 random kept card before each Strike (Luffy immune). |
| 12 | **Foxy** | Long Ring Long Land | 8,000 | 22 | 19c | **Slow-Slow Beam:** Max 4 cards per attack (no 5-card combos). |
| 13 | **Blueno** | Water 7 | 9,200 | 24 | 20c | **Iron Body:** Attacks under 50 Power deal 40% less damage. |
| 14 | **Rob Lucci** | Enies Lobby | 11,000 | 26 | 20c | **Rokushiki Silence:** On Attack `N`, Slot `N` is silenced. |
| 15 | **Gecko Moria** | Thriller Bark | 13,000 | 28 | 20c | **Shadow Cut:** `♠` Blades add 0 Guard when kept in hand. |
| 16 | **Magellan** | Impel Down | 15,000 | 30 | 20c | **Venom Demon:** Lowers your Guard by `-4` every turn. |
| 17 | **Akainu** | Marineford | 18,000 | 31 | 22c | **Magma Purge:** Maneuvered cards are permanently removed for the run (`6` Attacks). |
| 18 | **Hody Jones** | Fish-Man Island | 20,000 | 32 | 22c | **Energy Steroid:** `+5` Strike on Attacks 3 & 4, takes `+15%` damage on Attack 4. |
| 19 | **Caesar Clown** | Punk Hazard | 18,500 | 33 | 22c | **Gas-Gas Suffocation:** Hand size reduced to 7 cards instead of 8. |
| 20 | **Donquixote Doflamingo** | Dressrosa | 25,000 | 34 | 22c | **Parasite Strings:** Marks 2 held cards (cannot redraw; must play both). |
| 21 | **Charlotte Cracker** | Whole Cake Island | 28,000 | 35 | 23c | **Biscuit Soldiers:** Your 1st attack deals 50% less damage. |
| 22 | **Charlotte Katakuri** | Whole Cake Island | 31,000 | 36 | 23c | **Future Sight:** Playing the same combo type twice in a row deals 50% less damage. |
| 23 | **Kaido** | Wano | 34,000 | 38 | 24c | **Dragon Scales:** Regains 10% of max Resolve after every attack he survives. |
| 24 | **Rob Lucci (Awakened)** | Egghead | 31,000 | 39 | 24c | **Awakened Leopard:** Silences BOTH Slot `N` and Slot `N+1` on Attack `N`. |
| 25 | **Saint Jaygarcia Saturn** | Egghead | 42,000 | 40 | 25c | **Abyssal Gaze:** All Devil Fruits OFF + 1 card Bound at fight start. |
| 26 | **Scopper Gaban** | Elbaf | 48,000 | 42 | 25c | **Mountain Eater:** Attacks using 1 or 2 cards deal 50% less damage. |
| 27 | **Gunko** | Elbaf | 55,000 | 44 | 25c | **Arrow-Arrow Fate:** Marks 1 mandatory card AND reduces all Will by 25% (`×0.75`). |

---

## 11. UX, Persistence & Technical Architecture

- **Auto-Save & Records:** Full run state auto-saves to `localStorage` (`grand_line_gamble_save_v1`) and resumes automatically on reload; `Restart` clears the save. Highest Bounty ever is persisted (`grand_line_gamble_best_bounty`).
- **Settings Menu:** Master Volume slider (defaults to `50%`) + Mute toggle, Animation Speed (`0.5×`, `0.75×`, `1.0×`, `2.0×`, `3.0×`), Language (`EN` / `PT-BR`), Replay Tutorial, Voyage Log, and Restart.
- **First-Time Onboarding:** Interactive 7-step Spotlight Tutorial on the first fight + first Port Shop welcome banner.
- **Core Source Files:**
  - `index.html` — Responsive Tailwind UI, modals (Combos, Observation Haki, Usopp Lie, Law Room Deck Swap, Settings, Tutorial, Boss Prep, End Run).
  - `src/gameData.js` — Suits, values, 11 combos, 3 Captains, 11 Crewmates, 4 Devil Fruits, Port prices, and all 27 Bosses.
  - `src/pokerEngine.js` — Pure game-logic engine (deck creation, combo evaluation, Guard calculation, full attack resolution, boss rules).
  - `src/main.js` — State management, combat loop, animations (right-to-left scoring, redraw/play sweep, drag-to-reorder), mobile layout & touch gestures, Port shop, persistence.
  - `src/i18n.js` — Complete `EN` and `PT-BR` string tables & translation helpers.
  - `src/audioManager.js` — Sound effect loader, master volume/mute persistence, and fallback handling (including `lie_break`).
  - `tests/pokerEngine.test.mjs` — Automated Node test suite (`npm test`).
