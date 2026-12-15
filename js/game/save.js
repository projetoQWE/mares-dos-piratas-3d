// Salvamento local: progresso do jogo e configurações. Save inválido nunca é apagado em silêncio.
(function (M3D) {
  'use strict';
  const KEY = 'm3d_save_v1', KEY_CFG = 'm3d_settings_v1';
  const DEF_CFG = { quality: 'auto', autoLevel: 1, master: .8, sfx: .9, amb: .8, sens: 1, invertY: false, fps: false };
  const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };

  const Save = {
    settings() {
      const raw = read(KEY_CFG);
      try { return Object.assign({}, DEF_CFG, raw ? JSON.parse(raw) : {}); } catch (e) { return Object.assign({}, DEF_CFG); }
    },
    saveSettings(s) { write(KEY_CFG, JSON.stringify(s)); },
    // devolve {state} | {empty:true} | {invalid:true}
    load() {
      const raw = read(KEY);
      if (!raw) return { empty: true };
      try {
        const s = JSON.parse(raw);
        const ok = s && s.v === 1 && Number.isFinite(s.x) && Number.isFinite(s.z) && Number.isFinite(s.h) && Array.isArray(s.found);
        return ok ? { state: s } : { invalid: true };
      } catch (e) { return { invalid: true }; }
    },
    store(state) { return write(KEY, JSON.stringify(Object.assign({ v: 1, when: Date.now() }, state))); },
    backupInvalid() { const raw = read(KEY); if (raw) write(KEY + '_corrompido_' + Date.now(), raw); },
  };
  M3D.Save = Save;
})(window.M3D);
