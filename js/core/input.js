// Entrada: teclado, mouse e toque (joystick do leme, arrastar câmera, pinça para zoom).
(function (M3D) {
  'use strict';
  const Input = {
    keys: {}, rudderTouch: 0, events: [], camDX: 0, camDY: 0, zoom: 0, sens: 1, invertY: false,
    touchActive: false, joy: null,
    init(canvas, joyEl, knobEl) {
      this.canvas = canvas; this.joyEl = joyEl; this.knobEl = knobEl;
      addEventListener('keydown', e => {
        if (e.repeat) return;
        const k = e.key.toLowerCase(); this.keys[k] = true;
        if (k === 'w' || k === 'arrowup') this.events.push('sailUp');
        if (k === 's' || k === 'arrowdown') this.events.push('sailDown');
        if (k === 'f' || k === 'enter') this.events.push('interact');
        if (k === 'escape' || k === 'p') this.events.push('pause');
        if (k === 'm') this.events.push('map');
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      });
      addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
      addEventListener('blur', () => { this.keys = {}; });

      // mouse: arrastar gira a câmera, roda dá zoom
      let drag = null;
      canvas.addEventListener('mousedown', e => { drag = [e.clientX, e.clientY]; });
      addEventListener('mousemove', e => {
        if (!drag) return;
        this.camDX += (e.clientX - drag[0]); this.camDY += (e.clientY - drag[1]); drag = [e.clientX, e.clientY];
      });
      addEventListener('mouseup', () => { drag = null; });
      canvas.addEventListener('wheel', e => { this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });

      // toque
      const T = {}; let pinch = null;
      canvas.addEventListener('touchstart', e => {
        this.touchActive = true;
        for (const t of e.changedTouches) {
          const left = t.clientX < innerWidth * .42 && t.clientY > innerHeight * .35;
          if (left && !this.joy) {
            this.joy = { id: t.identifier, x: t.clientX, y: t.clientY, sent: 0 };
            joyEl.style.left = t.clientX + 'px'; joyEl.style.top = t.clientY + 'px'; joyEl.hidden = false; knobEl.style.transform = '';
          } else T[t.identifier] = [t.clientX, t.clientY];
        }
        const ids = Object.keys(T);
        if (ids.length === 2) pinch = Math.hypot(T[ids[0]][0] - T[ids[1]][0], T[ids[0]][1] - T[ids[1]][1]);
        e.preventDefault();
      }, { passive: false });
      canvas.addEventListener('touchmove', e => {
        for (const t of e.changedTouches) {
          if (this.joy && t.identifier === this.joy.id) {
            let dx = t.clientX - this.joy.x, dy = t.clientY - this.joy.y; const L = Math.hypot(dx, dy), R = 56;
            if (L > R) { dx *= R / L; dy *= R / L; }
            knobEl.style.transform = `translate(${dx}px,${dy}px)`;
            this.rudderTouch = Math.abs(dx) > 8 ? dx / R : 0;
            // empurrar para cima/baixo sobe/desce as velas (uma vez por empurrão)
            if (dy < -R * .8 && this.joy.sent !== -1) { this.events.push('sailUp'); this.joy.sent = -1; }
            else if (dy > R * .8 && this.joy.sent !== 1) { this.events.push('sailDown'); this.joy.sent = 1; }
            else if (Math.abs(dy) < R * .35) this.joy.sent = 0;
          } else if (T[t.identifier]) {
            const ids = Object.keys(T);
            if (ids.length === 2 && pinch) {
              T[t.identifier] = [t.clientX, t.clientY];
              const d = Math.hypot(T[ids[0]][0] - T[ids[1]][0], T[ids[0]][1] - T[ids[1]][1]);
              this.zoom += (pinch - d) * .03; pinch = d;
            } else {
              this.camDX += t.clientX - T[t.identifier][0]; this.camDY += t.clientY - T[t.identifier][1];
              T[t.identifier] = [t.clientX, t.clientY];
            }
          }
        }
        e.preventDefault();
      }, { passive: false });
      const end = e => {
        for (const t of e.changedTouches) {
          if (this.joy && t.identifier === this.joy.id) { this.joy = null; this.rudderTouch = 0; joyEl.hidden = true; }
          delete T[t.identifier];
        }
        if (Object.keys(T).length < 2) pinch = null;
      };
      canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
    },
    rudder() {
      const k = this.keys;
      const kb = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0);
      return Math.max(-1, Math.min(1, kb + this.rudderTouch));
    },
    camKeys() { const k = this.keys; return (k.e ? 1 : 0) - (k.q ? 1 : 0); },
    take() { const e = this.events; this.events = []; return e; },
    takeCam() { const r = [this.camDX * this.sens, this.camDY * this.sens * (this.invertY ? -1 : 1), this.zoom]; this.camDX = this.camDY = this.zoom = 0; return r; },
  };
  M3D.Input = Input;
})(window.M3D);
