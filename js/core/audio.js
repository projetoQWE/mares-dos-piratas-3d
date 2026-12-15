// Áudio: canais separados (geral, efeitos, ambiente), loops com volume dinâmico e sons pontuais.
(function (M3D) {
  'use strict';
  const Audio = {
    ctx: null, ready: false, buffers: {}, loops: {}, vol: { master: .8, sfx: .9, amb: .8 },
    async init(raw) {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
      this.ambBus = this.ctx.createGain(); this.ambBus.connect(this.master);
      this.applyVolumes();
      for (const k in raw) {
        try { this.buffers[k] = await this.ctx.decodeAudioData(raw[k].slice(0)); } catch (e) { console.warn('som', k, e); }
      }
      this.ready = true;
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    applyVolumes() {
      if (!this.ctx) return;
      this.master.gain.value = this.vol.master; this.sfxBus.gain.value = this.vol.sfx; this.ambBus.gain.value = this.vol.amb;
    },
    loop(name) {
      if (!this.ready || this.loops[name] || !this.buffers[name]) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = this.buffers[name]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.ambBus); s.start();
      this.loops[name] = { s, g };
    },
    setLoop(name, v) {
      const l = this.loops[name]; if (!l) return;
      l.g.gain.setTargetAtTime(Math.max(0, v), this.ctx.currentTime, .25);
    },
    play(name, vol, rate) {
      if (!this.ready || !this.buffers[name]) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = this.buffers[name]; s.playbackRate.value = rate || 1; g.gain.value = vol === undefined ? 1 : vol;
      s.connect(g); g.connect(this.sfxBus); s.start();
    },
  };
  M3D.Audio = Audio;
})(window.M3D);
