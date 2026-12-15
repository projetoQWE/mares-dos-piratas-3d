// Partículas (pontos com textura): borrifos, fumaça das chaminés, energia espectral, brilho de lanternas.
(function (M3D) {
  'use strict';
  class Particles {
    constructor(R, tex, max, blend, fog) {
      this.R = R; this.tex = tex; this.max = max; this.blend = blend; this.fog = fog === false ? 0 : 1;
      this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
      this.p = []; for (let i = 0; i < max; i++) this.p.push({ life: 0 });
      this.mesh = R.mesh({ p: this.pos, c: this.col, s: this.size, n: [], uv: [], i: [] }, { mode: R.gl.POINTS, dynamic: true, noCull: true });
      this.count = 0; this.cursor = 0; this.scale = 1;
    }
    emit(o) {
      let q = null;
      for (let k = 0; k < this.max; k++) { const c = this.p[(this.cursor + k) % this.max]; if (c.life <= 0) { q = c; this.cursor = (this.cursor + k + 1) % this.max; break; } }
      if (!q) return;
      q.x = o.pos[0]; q.y = o.pos[1]; q.z = o.pos[2];
      q.vx = o.vel ? o.vel[0] : 0; q.vy = o.vel ? o.vel[1] : 0; q.vz = o.vel ? o.vel[2] : 0;
      q.life = q.max = o.life || 1; q.s0 = o.size || 1; q.s1 = o.size1 === undefined ? q.s0 : o.size1;
      q.c = o.color || [1, 1, 1]; q.a = o.alpha === undefined ? 1 : o.alpha; q.g = o.gravity || 0; q.drag = o.drag || 0;
      q.fadeIn = o.fadeIn || 0;
    }
    update(dt) {
      let n = 0;
      for (const q of this.p) {
        if (q.life <= 0) continue;
        q.life -= dt; if (q.life <= 0) continue;
        q.vy -= q.g * dt; const d = 1 - q.drag * dt; q.vx *= d; q.vy *= d; q.vz *= d;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        const t = 1 - q.life / q.max;
        let a = q.a * (1 - t); if (q.fadeIn) a *= Math.min(1, t / q.fadeIn);
        this.pos[n * 3] = q.x; this.pos[n * 3 + 1] = q.y; this.pos[n * 3 + 2] = q.z;
        this.col[n * 4] = q.c[0]; this.col[n * 4 + 1] = q.c[1]; this.col[n * 4 + 2] = q.c[2]; this.col[n * 4 + 3] = a;
        this.size[n] = q.s0 + (q.s1 - q.s0) * t;
        n++;
      }
      this.count = n;
    }
    // pontos fixos (brilho de lanternas): sem simulação, só preenche o buffer
    setStatic(list) {
      let n = 0;
      for (const s of list) {
        if (n >= this.max) break;
        this.pos.set(s.pos, n * 3); this.col.set([s.color[0], s.color[1], s.color[2], s.alpha], n * 4); this.size[n] = s.size; n++;
      }
      this.count = n;
    }
    draw(F, viewportH, proj) {
      if (!this.count) return;
      const R = this.R, gl = R.gl, prog = R.program('part');
      R.updateBuffer(this.mesh, 'p', this.pos.subarray(0, this.count * 3), this.count);
      R.updateBuffer(this.mesh, 'c', this.col.subarray(0, this.count * 4));
      R.updateBuffer(this.mesh, 's', this.size.subarray(0, this.count));
      gl.useProgram(prog.p); R.globals(prog, F);
      R.set(prog, 'uTex', this.tex); R.set(prog, 'uScale', viewportH * proj[5] * .5 * this.scale); R.set(prog, 'uFogOn', this.fog);
      gl.enable(gl.BLEND); gl.depthMask(false);
      this.blend === 'add' ? gl.blendFunc(gl.SRC_ALPHA, gl.ONE) : gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      R.draw(this.mesh);
    }
  }

  // fita de espuma atrás de um navio
  class Wake {
    constructor(R, n) {
      this.R = R; this.N = n || 80; this.pts = []; this.et = 0;
      this.pos = new Float32Array(this.N * 6); this.uv = new Float32Array(this.N * 4);
      const idx = [];
      for (let i = 0; i < this.N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      this.mesh = R.mesh({ p: this.pos, uv: this.uv, n: [], i: idx }, { dynamic: true, noCull: true });
    }
    clear() { this.pts.length = 0; }
    update(dt, t, x, z, h, v, back, width, ocean) {
      const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
      this.et -= dt;
      if (Math.abs(v) > .6 && this.et <= 0) {
        this.et = .1; this.pts.unshift({ x: x - fx * back, z: z - fz * back, px: rx, pz: rz, a: 0, s: Math.min(1, Math.abs(v) / 7) });
        if (this.pts.length > this.N) this.pts.pop();
      }
      for (const p of this.pts) p.a += dt;
      while (this.pts.length && this.pts[this.pts.length - 1].a > 7) this.pts.pop();
      const p0 = this.pts[0];
      for (let i = 0; i < this.N; i++) {
        const p = this.pts[i];
        if (!p) {
          if (p0) { this.pos.set([p0.x, -50, p0.z, p0.x, -50, p0.z], i * 6); }
          this.uv.set([0, 0, 1, 0], i * 4); continue;
        }
        const wd = width + p.a * .95, y = ocean.heightAt(p.x, p.z, t) + .3, a = Math.max(0, 1 - p.a / 7) * (.35 + .65 * p.s);
        this.pos.set([p.x + p.px * wd, y, p.z + p.pz * wd, p.x - p.px * wd, y, p.z - p.pz * wd], i * 6);
        this.uv.set([0, a, 1, a], i * 4);
      }
      this.R.updateBuffer(this.mesh, 'p', this.pos); this.R.updateBuffer(this.mesh, 'uv', this.uv);
    }
    draw(F, env) {
      if (!this.pts.length) return;
      const R = this.R, gl = R.gl, prog = R.program('wake');
      gl.useProgram(prog.p); R.globals(prog, F); R.set(prog, 'uNoise', env.noiseTex);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      R.draw(this.mesh);
    }
  }
  M3D.Particles = Particles; M3D.Wake = Wake;
})(window.M3D);
