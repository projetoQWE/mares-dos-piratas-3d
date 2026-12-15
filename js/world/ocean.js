// Oceano: ondas de Gerstner (mesma conta na GPU e aqui no JS para o navio boiar certo),
// malha mais densa perto da câmera, rasos e espuma da costa pela textura de profundidade.
(function (M3D) {
  'use strict';
  const { Mat, U } = M3D;

  const Ocean = {
    waves: [[1, .3, .15, 72], [.6, 1, .12, 40], [-.4, .9, .09, 22], [.9, -.5, .07, 12.5]],
    foam: .55, quality: 2,
    init(R, depthTex, bounds) {
      this.R = R; this.depthTex = depthTex; this.bounds = bounds;
      this.uW = new Float32Array(16); this.waves.forEach((w, i) => this.uW.set(w, i * 4));
      this.amp = this.waves.reduce((a, w) => a + w[2] * w[3] / 6.28318, 0);
      this.buildGrid(160);
      this.model = Mat.ident();
    },
    // grade não uniforme: células pequenas no centro, grandes na borda
    buildGrid(N) {
      const Rr = 1000, c = .1, xs = [];
      for (let i = 0; i <= N; i++) { const s = i / N * 2 - 1; xs.push(Rr * s * (c + (1 - c) * s * s)); }
      const g = { p: [], i: [] };
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) g.p.push(xs[i], 0, xs[j]);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i, b = a + 1, cc = a + N + 2, d = a + N + 1;
        g.i.push(a, d, cc, a, cc, b);
      }
      if (this.mesh) { /* malha antiga é descartada pelo GC do navegador */ }
      this.mesh = this.R.mesh(g, { noCull: true });
      this.cell = xs[N / 2 + 1] - xs[N / 2];
    },
    setQuality(q) { this.quality = q; this.buildGrid([110, 160, 220][q]); },

    // deslocamento horizontal+vertical das ondas num ponto
    disp(x, z, t) {
      let dx = 0, dy = 0, dz = 0;
      for (const w of this.waves) {
        const L = Math.hypot(w[0], w[1]), ux = w[0] / L, uz = w[1] / L, k = 6.28318 / w[3], c = Math.sqrt(9.8 / k);
        const f = k * (ux * x + uz * z - c * t), a = w[2] / k;
        dx += ux * a * Math.cos(f); dy += a * Math.sin(f); dz += uz * a * Math.cos(f);
      }
      return [dx, dy, dz];
    },
    atten(x, z) { const depth = -M3D.Terrain.heightAt(x, z); return U.lerp(.18, 1, U.smooth(0, 14, depth)); },
    heightAt(x, z, t) {
      let px = x, pz = z;
      for (let i = 0; i < 3; i++) { const d = this.disp(px, pz, t); px = x - d[0]; pz = z - d[2]; }
      return this.disp(px, pz, t)[1] * this.atten(x, z);
    },

    draw(F, cam, env, ship, glow) {
      const R = this.R, gl = R.gl, p = R.program('ocean');
      gl.useProgram(p.p); R.globals(p, F);
      const s = this.cell * 2;
      this.model[12] = Math.round(cam.pos[0] / s) * s; this.model[14] = Math.round(cam.pos[2] / s) * s;
      const b = this.bounds;
      R.set(p, 'uModel', this.model); R.set(p, 'uW', this.uW); R.set(p, 'uAmp', this.amp);
      R.set(p, 'uDepth', this.depthTex); R.set(p, 'uWorldRect', [b.min[0], b.min[1], b.size, 1 / b.size]);
      R.set(p, 'uNoise', env.noiseTex); R.set(p, 'uFoam', this.foam); R.set(p, 'uQ', this.quality);
      R.set(p, 'uShip', ship); R.set(p, 'uShipGlow', glow);
      gl.enable(gl.CULL_FACE); gl.depthMask(true);
      R.draw(this.mesh);
    },
  };
  M3D.Ocean = Ocean;
})(window.M3D);
