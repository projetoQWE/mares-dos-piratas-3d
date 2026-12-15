// Terreno das ilhas: altura esculpida por morros posicionados à mão + malha + adereços (palmeiras, rochas, cabana, destroço).
(function (M3D) {
  'use strict';
  const { Geom, Mat, V, U, Node, material } = M3D;
  const SEA_FLOOR = -30;

  // ruído de valor pequeno e determinístico (só para detalhe fino do chão)
  function hash(x, z) { let h = (x * 374761393 + z * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }
  const bump = t => t < 1 ? (1 - t * t) * (1 - t * t) : 0;

  const Terrain = {
    islands: [],
    init(world) { this.islands = world.islands; this.bounds = world.bounds; },
    islandHeight(isl, x, z) {
      const dx0 = x - isl.center[0], dz0 = z - isl.center[1], d0 = Math.hypot(dx0, dz0);
      if (d0 > isl.extent) return SEA_FLOOR;
      let h = isl.base;
      for (const [dx, dz, r, hh] of isl.hills) h += hh * bump(Math.hypot(dx0 - dx, dz0 - dz) / r);
      for (const [x0, z0, x1, z1, y] of isl.flat || []) {
        const ex = Math.max(x0 - x, x - x1, 0), ez = Math.max(z0 - z, z - z1, 0), w = U.clamp(1 - Math.hypot(ex, ez) / 12, 0, 1);
        if (h > y) h = h * (1 - w) + y * w;
      }
      if (h > -2) h += (vnoise(x * .09, z * .09) - .5) * 1.1 + (vnoise(x * .31, z * .31) - .5) * .35;
      return U.lerp(SEA_FLOOR, h, U.smooth(isl.extent, isl.extent * .72, d0));
    },
    heightAt(x, z) {
      let h = SEA_FLOOR;
      for (const isl of this.islands) { const v = this.islandHeight(isl, x, z); if (v > h) h = v; }
      return h;
    },
    // textura de altura do fundo para o oceano (rasos e espuma da costa)
    depthTexture(R, N) {
      const b = this.bounds, data = new Uint8Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = b.min[0] + (i + .5) / N * b.size, z = b.min[1] + (j + .5) / N * b.size;
        data[j * N + i] = Math.round(U.clamp((this.heightAt(x, z) + 30) / 40, 0, 1) * 255);
      }
      return R.textureR8(data, N, N);
    },

    // ---------------------------------------------------------------- malha de uma ilha
    islandMesh(isl, step) {
      const n = Math.ceil(isl.extent * 2 / step), x0 = isl.center[0] - isl.extent, z0 = isl.center[1] - isl.extent;
      const H = new Float32Array((n + 1) * (n + 1));
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H[j * (n + 1) + i] = this.islandHeight(isl, x0 + i * step, z0 + j * step);
      const g = Geom.G(), idx = new Int32Array((n + 1) * (n + 1)).fill(-1);
      const at = (i, j) => H[U.clamp(j, 0, n) * (n + 1) + U.clamp(i, 0, n)];
      const need = (i, j) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (at(i + a, j + b) > -6) return true; return false; };
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        if (!need(i, j)) continue;
        idx[j * (n + 1) + i] = g.p.length / 3;
        const x = x0 + i * step, z = z0 + j * step;
        g.p.push(x, at(i, j), z);
        const nn = V.norm([at(i - 1, j) - at(i + 1, j), 2 * step, at(i, j - 1) - at(i, j + 1)]);
        g.n.push(nn[0], nn[1], nn[2]); g.uv.push(x * .1, z * .1);
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const a = idx[j * (n + 1) + i], b = idx[j * (n + 1) + i + 1], c = idx[(j + 1) * (n + 1) + i + 1], d = idx[(j + 1) * (n + 1) + i];
        if (a < 0 || b < 0 || c < 0 || d < 0) continue;
        g.i.push(a, d, c, a, c, b);
      }
      return g;
    },

    // ---------------------------------------------------------------- peças
    palm(height, lean, seed) {
      const rnd = U.rng(seed), parts = { trunk: [], frond: [] };
      const segs = 7, pts = [];
      for (let k = 0; k <= segs; k++) { const t = k / segs; pts.push([lean * height * t * t * 1.1, height * t, 0]); }
      const rows = pts.map((p, k) => {
        const r = U.lerp(.42, .24, k / segs), ring = [];
        for (let s = 0; s <= 8; s++) { const a = s / 8 * Math.PI * 2; ring.push([p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r]); }
        return ring;
      });
      parts.trunk.push(Geom.surface(rows, (r, k) => [k / 8, r * .8], p => [p[0] - pts[Math.min(segs, Math.round(p[1] / height * segs))][0], 0, p[2]]));
      const top = pts[segs];
      for (let f = 0; f < 9; f++) {
        const a = f / 9 * Math.PI * 2 + rnd() * .4, L = 4.2 + rnd() * 1.4, droop = .55 + rnd() * .35;
        const dir = [Math.cos(a), 0, Math.sin(a)], side = [-dir[2], 0, dir[0]];
        const rows2 = [];
        for (let k = 0; k <= 4; k++) {
          const t = k / 4, d = L * t, y = top[1] + .3 + Math.sin(t * 2.2) * 1.1 - t * t * L * droop;
          const c = [top[0] + dir[0] * d, y, top[2] + dir[2] * d], w = 1.4 * Math.sin(Math.PI * Math.min(1, t * 1.1 + .08));
          rows2.push([V.add(c, V.mul(side, -w)), c, V.add(c, V.mul(side, w))]);
        }
        parts.frond.push(Geom.surface(rows2, (r, k) => [k / 2, 1 - r / 4], [0, 1, 0]));
      }
      for (let k = 0; k < 3; k++) { const a = k * 2.1; parts.trunk.push(Geom.transform(Geom.sphere(.32, 7, 5), Mat.trs([top[0] + Math.cos(a) * .4, top[1] - .35, Math.sin(a) * .4], [0, 0, 0], [1, 1, 1]))); }
      return parts;
    },
    rock(size, seed) {
      const g = Geom.sphere(size, 12, 9), rnd = U.rng(seed), off = rnd() * 50;
      for (let k = 0; k < g.p.length; k += 3) {
        const x = g.p[k], y = g.p[k + 1], z = g.p[k + 2];
        const s = 1 + (vnoise(x * .45 + off, z * .45 + y * .3) - .5) * .7 + (vnoise(x * 1.3 + off, y * 1.3 + z) - .5) * .18;
        g.p[k] = x * s; g.p[k + 1] = Math.max(y * s * .72, -size * .3); g.p[k + 2] = z * s;
      }
      return Geom.computeNormals(g);
    },

    build(R, T) {
      const root = new Node('ilhas');
      const terrMat = material({ defines: 'TERRAIN', spec: .05, shin: 10, extra: { uTexSand: T.sand, uTexGrass: T.grass, uTexRock: T.rock } });
      const mats = {
        trunk: material({ tex: T.palm_bark, uvScale: [1, 1], spec: .05 }),
        frond: material({ tex: T.palm_frond, alphaTest: .45, cull: false, transl: .5, spec: .1, color: [.95, 1, .9] }),
        rock: material({ tex: T.rock, uvScale: [1.5, 1.5], spec: .1, shin: 16 }),
        wood: material({ tex: T.wood_warm, uvScale: [1, 1], spec: .08 }),
        thatch: material({ tex: T.palm_bark, color: [.95, .8, .55], uvScale: [1.5, .5], spec: .02 }),
      };
      this.collide = [];
      for (const isl of this.islands) {
        const n = new Node('ilha_' + isl.id);
        n.mesh = R.mesh(this.islandMesh(isl, isl.extent > 150 ? 3 : 2)); n.mat = terrMat; root.add(n);
        const B = new Geom.Batch(), [cx, cz] = isl.center;
        let seed = 7;
        for (const [dx, dz, rot, lean, sc] of isl.palms || []) {
          const x = cx + dx, z = cz + dz, y = this.heightAt(x, z);
          if (y < .5 || y > 9) continue;
          const p = this.palm(9 * sc, lean, seed++);
          for (const t of p.trunk) B.add('trunk', t, [x, y - .3, z], [0, rot, 0]);
          for (const f of p.frond) B.add('frond', f, [x, y - .3, z], [0, rot, 0]);
        }
        for (const [dx, dz, s, rot] of isl.rocks || []) {
          const x = cx + dx, z = cz + dz;
          B.add('rock', this.rock(s, seed++), [x, Math.max(this.heightAt(x, z), -2.5) - s * .15, z], [0, rot, 0]);
        }
        if (isl.hut) {
          const [dx, dz, rot] = isl.hut, x = cx + dx, z = cz + dz, y = this.heightAt(x, z);
          const m = Mat.trs([x, y, z], [0, rot, 0], [1, 1, 1]);
          const add = (k, g, p, r) => B.addM(k, g, Mat.mul(m, Mat.trs(p, r || [0, 0, 0], [1, 1, 1])));
          for (const [px, pz] of [[-2.2, -1.8], [2.2, -1.8], [-2.2, 1.8], [2.2, 1.8]]) add('wood', Geom.cylinder(.14, .16, 3.0, 6), [px, -.3, pz]);
          add('wood', Geom.box(5, .2, 4.2, 1.2), [0, .5, 0]);
          add('thatch', Geom.gable(5, 4.2, 1.9, .7, 1.5), [0, 2.7, 0], [0, Math.PI / 2, 0]);
          add('wood', Geom.box(1.2, .6, .8, .8), [1.4, .9, .6]);
          add('rock', Geom.cylinder(.9, 1.0, .3, 10), [-.3, -.1, 3.6]);
        }
        if (isl.wreck) {
          const [dx, dz, rot] = isl.wreck, x = cx + dx, z = cz + dz, y = this.heightAt(x, z);
          isl._wreck = [x, y, z, rot];
        }
        const built = B.build();
        for (const k in built) { const pn = new Node(isl.id + '_' + k); pn.mesh = R.mesh(built[k]); pn.mat = mats[k]; root.add(pn); }
      }
      return root;
    },
  };
  M3D.Terrain = Terrain;
})(window.M3D);
