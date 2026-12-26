const SOUND_NAMES = [
  'bond_tier1',
  'bond_tier2',
  'bond_tier3',
  'boss_counter',
  'boss_defeat',
  'card_hover',
  'card_lock',
  'card_recruit',
  'card_slot',
  'card_unlock',
  'card_unslot',
  'clash_heavy',
  'clash_impact',
  'clash_weak',
  'defeat',
  'discard_redraw',
  'discard_select',
  'energy_reject',
  'finisher_ready',
  'guard_break',
  'lie_break',
  'relic_trigger',
  'score_jam',
  'step_tick',
  'synergy_bond',
  'victory',
];

const VOLUME_STORAGE_KEY = 'grand_line_gamble_volume';

class AudioManager {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.loaded = false;
    this.masterVolume = this.loadSavedVolume();
    this.muted = false;
  }

  loadSavedVolume() {
    try {
      const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
      if (raw !== null && !Number.isNaN(Number(raw))) {
        return Math.max(0, Math.min(1, Number(raw)));
      }
    } catch {
      // Ignore storage errors
    }
    return 0.5;
  }

  setVolume(val) {
    this.masterVolume = Math.max(0, Math.min(1, Number(val)));
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(this.masterVolume));
    } catch {
      // Ignore storage errors
    }
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
  }

  async ensureLoaded() {
    if (this.loaded) return;
    this.loaded = true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    // Soft master compressor so overlapping combo sounds never clip or spike loudly
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.15;
    this.compressor.connect(this.ctx.destination);

    await Promise.all(
      SOUND_NAMES.map(async (name) => {
        try {
          const res = await fetch(`assets/audio/${name}.wav`);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await this.ctx.decodeAudioData(arr);
          this.buffers.set(name, buf);
        } catch {
          // Ignore missing/unplayable audio in headless or restricted contexts
        }
      })
    );
  }

  play(name, pitchScale = 1.0, volume = 0.75) {
    if (this.muted || this.masterVolume <= 0) return;
    if (!this.ctx) {
      this.ensureLoaded();
      return;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const buf = this.buffers.get(name) || (name === 'lie_break' ? this.buffers.get('guard_break') : null);
    if (!buf) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = pitchScale;

    const gain = this.ctx.createGain();
    gain.gain.value = volume * this.masterVolume;

    src.connect(gain);
    gain.connect(this.compressor || this.ctx.destination);
    src.start(0);
  }
}

export const audio = new AudioManager();
