// Pure WebAudio 8-bit Handheld Sound Synthesizer
(function (global) {
  'use strict';

  class SoundChip {
    constructor() {
      this.ctx = null;
      this.soundMode = 2; // 0: mute, 1: sfx only, 2: sfx + music
      this.isPlayingMusic = false;
      this.isGameActive = false;
      this.musicTimer = null;
      this.volume = 0.22;
    }

    init() {
      if (this.ctx) return;
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }

    ensureContext() {
      if (!this.ctx) this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setGameActive(active) {
      const nextActive = Boolean(active);
      this.isGameActive = nextActive;
      if (nextActive && this.soundMode === 2) {
        this.startMusic();
      } else {
        this.stopMusic();
      }
    }

    setMode(mode) {
      const nextMode = Math.max(0, Math.min(2, Number(mode) || 0));
      this.soundMode = nextMode;
      if (nextMode < 2 || !this.isGameActive) {
        this.stopMusic();
      } else if (nextMode === 2 && this.isGameActive && !this.isPlayingMusic) {
        this.startMusic();
      }
    }

    cycleMode() {
      const nextMode = (this.soundMode + 1) % 3;
      this.setMode(nextMode);
      if (nextMode > 0) {
        this.ensureContext();
        this.play('move');
      }
      return nextMode;
    }

    // Play a single 8-bit square-wave tone
    playTone(freq, duration, type = 'square', startDelay = 0) {
      if (this.soundMode === 0 || !this.ctx) return;
      try {
        const startTime = this.ctx.currentTime + startDelay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(this.volume, startTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.onended = () => {
          try {
            osc.disconnect();
            gain.disconnect();
          } catch (e) {}
        };

        osc.start(startTime);
        osc.stop(startTime + duration + 0.02);
      } catch (e) {}
    }

    play(name) {
      if (this.soundMode === 0) return;
      this.ensureContext();
      if (!this.ctx) return;

      switch (name) {
        case 'move':
          this.playTone(1800, 0.025, 'square');
          break;
        case 'rotate':
          this.playTone(900, 0.03, 'square');
          this.playTone(1400, 0.04, 'square', 0.03);
          break;
        case 'softDrop':
          this.playTone(320, 0.02, 'square');
          break;
        case 'hardDrop':
          this.playTone(220, 0.06, 'sawtooth');
          this.playTone(120, 0.08, 'square', 0.04);
          break;
        case 'lineClear':
          this.playTone(659, 0.06, 'square');
          this.playTone(987, 0.09, 'square', 0.06);
          break;
        case 'tetris':
          this.playTone(523, 0.06, 'square');
          this.playTone(659, 0.06, 'square', 0.06);
          this.playTone(784, 0.06, 'square', 0.12);
          this.playTone(1046, 0.12, 'square', 0.18);
          break;
        case 'roundClear':
          [523, 659, 784, 1046, 1318].forEach((f, i) => {
            this.playTone(f, 0.07, 'square', i * 0.07);
          });
          break;
        case 'gameOver':
          [440, 392, 349, 293, 220, 164].forEach((f, i) => {
            this.playTone(f, 0.12, 'sawtooth', i * 0.11);
          });
          break;
        case 'pause':
          this.playTone(1200, 0.04, 'square');
          this.playTone(1600, 0.05, 'square', 0.06);
          break;
        case 'start':
          this.playTone(880, 0.05, 'square');
          this.playTone(1320, 0.07, 'square', 0.06);
          this.playTone(1760, 0.10, 'square', 0.13);
          break;
        case 'hold':
          this.playTone(1050, 0.03, 'square');
          this.playTone(850, 0.04, 'square', 0.03);
          break;
      }
    }

    // 8-bit Korobeiniki retro melody synthesizer (active only during PLAYING state)
    startMusic() {
      if (this.soundMode !== 2 || !this.isGameActive || this.isPlayingMusic) return;
      this.ensureContext();
      this.isPlayingMusic = true;

      const E5 = 659.25, B4 = 493.88, C5 = 523.25, D5 = 587.33;
      const A4 = 440.00, G4 = 392.00, F4 = 349.23;
      const REST = 0;

      const melody = [
        [E5, 4], [B4, 2], [C5, 2], [D5, 4], [C5, 2], [B4, 2],
        [A4, 4], [A4, 2], [C5, 2], [E5, 4], [D5, 2], [C5, 2],
        [B4, 6], [C5, 2], [D5, 4], [E5, 4],
        [C5, 4], [A4, 4], [A4, 6], [REST, 2],
        [D5, 4], [F4, 2], [A4, 4], [G4, 2], [F4, 2],
        [E5, 6], [C5, 2], [E5, 4], [D5, 2], [C5, 2],
        [B4, 4], [B4, 2], [C5, 2], [D5, 4], [E5, 4],
        [C5, 4], [A4, 4], [A4, 6], [REST, 2]
      ];

      const tempo = 135; // bpm
      const beatUnit = (60 / tempo) / 4; // 16th note duration

      let currentNoteIdx = 0;

      const playNextNote = () => {
        if (!this.isPlayingMusic || this.soundMode !== 2 || !this.isGameActive) {
          this.isPlayingMusic = false;
          this.musicTimer = null;
          return;
        }
        const [freq, durationUnits] = melody[currentNoteIdx];
        const durationSec = durationUnits * beatUnit;

        if (freq > 0 && this.ctx && this.ctx.state === 'running') {
          try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
            gain.gain.setValueAtTime(this.volume * 0.45, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + durationSec * 0.9);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.onended = () => {
              try {
                osc.disconnect();
                gain.disconnect();
              } catch (e) {}
            };
            osc.start();
            osc.stop(this.ctx.currentTime + durationSec);
          } catch (e) {}
        }

        currentNoteIdx = (currentNoteIdx + 1) % melody.length;
        this.musicTimer = setTimeout(playNextNote, durationSec * 1000);
      };

      playNextNote();
    }

    stopMusic() {
      this.isPlayingMusic = false;
      if (this.musicTimer) {
        clearTimeout(this.musicTimer);
        this.musicTimer = null;
      }
    }
  }

  const audio = new SoundChip();

  if (typeof require === 'function' && (!global.BG || !global.BG.export)) {
    require('./bg-namespace.js');
  }
  const mod = typeof module !== 'undefined' ? module : null;
  global.BG.export('audio', audio, mod);
  global.BG.export('SoundChip', SoundChip, mod);
})(typeof globalThis !== 'undefined' ? globalThis : this);
