// Porto Bruma: cais de pedra, píeres, armazéns, casas na encosta, guindaste, bandeiras, lampiões, farol e botes.
// Tudo posicionado à mão em data/world.json.
(function (M3D) {
  'use strict';
  const { Geom, Mat, V, U, Node, material } = M3D;
  const PI = Math.PI;

  const Port = {
    flags: [], boats: [], beams: null, smoke: [], lights: [], colliders: [],
    build(R, T, data, terrain) {
      const root = new Node('porto');
      const warm = [1.0, .72, .42];
      const mats = {
        stone: material({ tex: T.stone_wall, uvScale: [1, 1], spec: .08, shin: 12 }),
        pave: material({ tex: T.stone_wall, color: [.86, .84, .8], uvScale: [1, 1], spec: .05 }),
        wood: material({ tex: T.wood_warm, spec: .08, shin: 14 }),
        dark: material({ tex: T.wood_warm, color: [.48, .42, .38], spec: .06 }),
        plaster: material({ tex: T.plaster, spec: .05 }),
        roof: material({ tex: T.roof_tiles, spec: .12, shin: 20 }),
        iron: material({ tex: T.iron, spec: .45, shin: 40 }),
        glass: material({ color: [1, .8, .5], emis: [1.0, .66, .32], spec: .6, shin: 50 }),
        crate: material({ tex: T.crate, spec: .05 }),
        canvas: material({ tex: T.sail_canvas, cull: false, spec: .02, transl: .5 }),
      };
      const flagMat = material({ tex: T.flag_port, defines: 'FLAG', cull: false, spec: 0, transl: .45 });
      const B = new Geom.Batch();
      const P = data;

      // ------------------------------------------------ cais de pedra
      const [qx0, qz0, qx1, qz1, qy] = P.quay;
      const qw = qx1 - qx0, qd = qz1 - qz0;
      B.add('stone', Geom.box(qw, qy + 7, qd, 3.2), [(qx0 + qx1) / 2, (qy - 7) / 2, (qz0 + qz1) / 2]);
      B.add('pave', Geom.box(qw - .6, .12, qd - .6, 2.4), [(qx0 + qx1) / 2, qy + .06, (qz0 + qz1) / 2]);
      B.add('dark', Geom.box(qw, .45, .7, 1.5), [(qx0 + qx1) / 2, qy + .2, qz1 - .3]);
      for (let x = qx0 + 6; x < qx1; x += 12) B.add('iron', Geom.lathe([[.32, 0], [.32, .5], [.22, .62], [.38, .8], [.3, .95], [0, .95]], 10), [x, qy, qz1 - .9]);
      for (const sx of [-70, 70]) for (let k = 0; k < 6; k++) B.add('stone', Geom.box(4, .45, 1.2, 1.5), [sx, qy - .45 - k * .45, qz1 + .6 + k * 1.1]);
      this.colliders.push([qx0, qz0 - 200, qx1, qz1 + .5]);

      // ------------------------------------------------ píeres de madeira
      for (const pr of P.piers) {
        const len = pr.z1 - pr.z0, cz = (pr.z0 + pr.z1) / 2;
        B.add('wood', Geom.box(pr.w, .35, len, 1.6), [pr.x, pr.y, cz], [0, PI / 2 * 0, 0]);
        for (let z = pr.z0 + 2; z <= pr.z1; z += 5) for (const s of [-1, 1]) {
          B.add('dark', Geom.cylinder(.3, .34, pr.y + 7.6, 8, true, 1.6), [pr.x + s * (pr.w / 2 - .2), -7.4, z]);
          B.add('dark', Geom.box(.25, .25, .25), [pr.x + s * (pr.w / 2 - .2), pr.y + .3, z]);
        }
        for (let z = pr.z0 + 2; z <= pr.z1; z += 5) B.add('dark', Geom.box(pr.w, .3, .35), [pr.x, pr.y - .45, z]);
        for (const s of [-1, 1]) B.add('dark', Geom.box(.18, .14, len), [pr.x + s * (pr.w / 2 - .1), pr.y + .95, cz]);
        for (let z = pr.z0 + 4.5; z <= pr.z1; z += 5) for (const s of [-1, 1]) B.add('dark', Geom.box(.14, .9, .14), [pr.x + s * (pr.w / 2 - .1), pr.y + .5, z]);
        this.colliders.push([pr.x - pr.w / 2 - .5, pr.z0, pr.x + pr.w / 2 + .5, pr.z1 + .5]);
      }

      // ------------------------------------------------ armazéns e sobrado
      for (const w of P.warehouses) {
        const m = Mat.trs([w.pos[0], qy, w.pos[1]], [0, w.rot || 0, 0], [1, 1, 1]);
        const add = (k, g, p, r) => B.addM(k, g, Mat.mul(m, Mat.trs(p, r || [0, 0, 0], [1, 1, 1])));
        const [W, D] = w.size, wallMat = w.mat === 'wood' ? 'wood' : 'plaster';
        add('stone', Geom.box(W + .6, .8, D + .6, 2), [0, .4, 0]);
        add(wallMat, Geom.box(W, w.wall, D, 3.2), [0, .8 + w.wall / 2, 0]);
        add('roof', Geom.gable(D, W, w.roof, .7, 2.4), [0, .8 + w.wall, 0], [0, PI / 2, 0]);
        for (const [cx, cz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) add('dark', Geom.box(.45, w.wall, .45, 1), [cx, .8 + w.wall / 2, cz]);
        add('dark', Geom.box(W + .1, .35, D + .1, 1), [0, .8 + w.wall * .52, 0]);
        add('dark', Geom.box(Math.min(5, W * .3), Math.min(4.2, w.wall * .62), .25, 1.2), [0, .8 + Math.min(4.2, w.wall * .62) / 2, D / 2 + .1]);
        for (const fx of [-W * .33, W * .33]) {
          add('glass', Geom.box(1.1, 1.2, .12), [fx, .8 + w.wall * .7, D / 2 + .08]);
          add('dark', Geom.box(1.4, .14, .22), [fx, .8 + w.wall * .7 - .68, D / 2 + .12]);
        }
        add('canvas', Geom.box(W * .5, .06, 2.4, 2), [0, .8 + Math.min(4.2, w.wall * .62) + .5, D / 2 + 1.2], [-.25, 0, 0]);
        if (w.chimney) {
          add('stone', Geom.box(1.2, 3.4, 1.2, 1), [W * .25, .8 + w.wall + w.roof * .5 + 1.2, 0]);
          this.smoke.push(Mat.xfPoint(m, [W * .25, .8 + w.wall + w.roof * .5 + 3.1, 0]));
          this.lights.push({ pos: Mat.xfPoint(m, [0, 3, D / 2 + 2]), radius: 16, color: warm, intensity: 1.2 });
        }
      }
      // casas na encosta
      for (const [hx, hz, rot] of P.houses) {
        const y = Math.max(terrain.heightAt(hx, hz), qy);
        const m = Mat.trs([hx, y, hz], [0, rot, 0], [1, 1, 1]);
        const add = (k, g, p, r) => B.addM(k, g, Mat.mul(m, Mat.trs(p, r || [0, 0, 0], [1, 1, 1])));
        add('stone', Geom.box(8.6, 4, 7.6, 2), [0, -1.6, 0]);
        add('plaster', Geom.box(8, 5, 7, 3), [0, 2.9, 0]);
        add('roof', Geom.gable(7, 8, 3, .5, 2.4), [0, 5.4, 0], [0, PI / 2, 0]);
        add('dark', Geom.box(1.2, 2.2, .2), [-1.8, 1.5, 3.55]);
        add('glass', Geom.box(.9, .9, .1), [1.6, 3.2, 3.55]);
        add('glass', Geom.box(.9, .9, .1), [-1.8, 4.2, 3.55]);
        add('stone', Geom.box(.9, 2.2, .9, 1), [2.5, 7.2, -1.5]);
        this.smoke.push(Mat.xfPoint(m, [2.5, 8.4, -1.5]));
      }

      // ------------------------------------------------ guindaste
      {
        const [x, z, rot] = P.crane, m = Mat.trs([x, qy, z], [0, rot, 0], [1, 1, 1]);
        const add = (k, g, p, r) => B.addM(k, g, Mat.mul(m, Mat.trs(p, r || [0, 0, 0], [1, 1, 1])));
        add('stone', Geom.cylinder(2.2, 2.4, .8, 12, true, 2), [0, 0, 0]);
        add('dark', Geom.cylinder(.45, .55, 13, 10, true, 2), [0, .8, 0]);
        add('dark', Geom.box(.5, .5, 10, 2), [0, 12.4, -3.6], [-.32, 0, 0]);
        add('dark', Geom.box(.4, 6.2, .4, 2), [0, 9.2, -2.2], [.62, 0, 0]);
        add('stone', Geom.box(1.6, 1.4, 1.6, 1), [0, 13.2, 1.6]);
        add('iron', Geom.torus(1.1, .12, 16, 5), [1.0, 2.2, 0], [0, PI / 2, 0]);
        add('iron', Geom.cylinder(.04, .04, 5.6, 4), [0, 8.3, -8.2]);
        add('crate', Geom.box(1.8, 1.4, 1.8), [0, 7.6, -8.2], [0, .3, 0]);
      }
      // bandeiras
      const flagGeo = R.mesh(Geom.cloth(3.4, 1.9, 14, 6), { pad: 2 });
      for (const [fx, fz] of P.flags) {
        B.add('dark', Geom.cylinder(.1, .16, 11, 8, true, 2), [fx, qy, fz]);
        B.add('iron', Geom.sphere(.2, 8, 6), [fx, qy + 11.1, fz]);
        const n = new Node('bandeira'); n.pos = [fx, qy + 10.8, fz]; n.rot = [0, 0, 0];
        const c = new Node('pano'); c.pos = [1.7, 0, 0]; c.mesh = flagGeo; c.mat = flagMat; c.uni = { uFlag: [3.4, 1.9, 1] };
        n.add(c); root.add(n); this.flags.push(n);
      }
      // lampiões
      for (const [lx, lz] of P.lamps) {
        const onPier = P.piers.some(p => Math.abs(lx - p.x) < p.w && lz > p.z0 && lz < p.z1);
        const y0 = onPier ? 2.2 : qy;
        B.add('dark', Geom.cylinder(.09, .12, 3.6, 6, true, 1), [lx, y0, lz]);
        B.add('iron', Geom.box(.08, .08, .7), [lx, y0 + 3.5, lz + .3]);
        B.add('glass', Geom.box(.32, .45, .32), [lx, y0 + 3.15, lz + .62]);
        B.add('iron', Geom.cylinder(.05, .28, .22, 6), [lx, y0 + 3.38, lz + .62]);
        this.lights.push({ pos: [lx, y0 + 3.1, lz + .62], radius: 15, color: warm, intensity: 1.15 });
      }
      // caixotes e barris
      for (const [cx, cz, r] of P.crates) {
        B.add('crate', Geom.box(1.5, 1.3, 1.5), [cx, qy + .65, cz], [0, r, 0]);
        if (r > .5) B.add('crate', Geom.box(1.2, 1.0, 1.2), [cx + .1, qy + 1.8, cz], [0, r * 1.7, 0]);
      }
      const barrel = Geom.lathe([[.42, 0], [.5, .25], [.54, .6], [.5, .95], [.42, 1.2], [0, 1.2]], 12);
      for (const [bx, bz] of P.barrels) {
        const y0 = P.piers.some(p => Math.abs(bx - p.x) < p.w && bz > p.z0) ? 2.2 : qy;
        B.add('wood', barrel, [bx, y0, bz]);
        for (const hy of [.22, .98]) B.add('iron', Geom.cylinder(.5, .5, .06, 12, false), [bx, y0 + hy, bz]);
      }

      // ------------------------------------------------ farol
      {
        const [lx, lz] = P.lighthouse, y = terrain.heightAt(lx, lz);
        B.add('stone', Geom.cylinder(5.2, 5.8, 2.4, 16, true, 2.4), [lx, y - 1, lz]);
        B.add('plaster', Geom.lathe([[3.8, 0], [3.5, 6], [3.1, 12], [2.8, 17], [0, 17]], 16), [lx, y + 1.4, lz]);
        for (let k = 0; k < 4; k++) B.add('roof', Geom.cylinder(3.75 - k * .24, 3.8 - k * .24, .9, 16, false), [lx, y + 3 + k * 4, lz]);
        B.add('stone', Geom.cylinder(3.6, 3.2, .5, 16, true, 2), [lx, y + 18.4, lz]);
        for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2; B.add('iron', Geom.cylinder(.05, .05, 1, 4), [lx + Math.cos(a) * 3.3, y + 18.9, lz + Math.sin(a) * 3.3]); }
        B.add('glass', Geom.cylinder(1.6, 1.6, 2.6, 12), [lx, y + 18.9, lz]);
        B.add('roof', Geom.cylinder(0, 2.1, 1.8, 12), [lx, y + 21.5, lz]);
        B.add('dark', Geom.box(1.3, 2.4, .3), [lx, y + 2.6, lz + 3.7]);
        this.lights.push({ pos: [lx, y + 20, lz], radius: 70, color: [1, .82, .55], intensity: 1.6 });
        // feixes de luz girando
        const beam = new Node('feixe'); beam.pos = [lx, y + 20.2, lz];
        beam.mesh = R.mesh(Geom.merge([this.beamGeo(1), this.beamGeo(-1)]), { pad: 60 });
        beam.mat = material({ tex: T.particle_soft, color: [0, 0, 0], emis: [1, .85, .6], emisTex: 1, spec: 0, blend: 'add', cull: false, opacity: .3, castShadow: false });
        root.add(beam); this.beams = beam;
        this.colliders.push(null);
      }

      // ------------------------------------------------ botes atracados
      const boatModel = M3D.Assets.json.bote;
      for (const [bx, bz, r] of P.boats) {
        const b = M3D.ShipBuilder.build(R, boatModel);
        b.root.pos = [bx, 0, bz]; b.root.rot = [0, r, 0]; root.add(b.root); this.boats.push(b.root);
      }

      const built = B.build();
      for (const k in built) { const n = new Node('porto_' + k); n.mesh = R.mesh(built[k]); n.mat = mats[k]; root.add(n); }
      this.colliders = this.colliders.filter(Boolean);
      return root;
    },
    // feixe do farol: faixa plana que se abre com a distância
    beamGeo(dir) {
      const g = { p: [], n: [], uv: [], i: [] }, L = 70, seg = 8;
      for (let k = 0; k <= seg; k++) {
        const t = k / seg, x = dir * t * L, w = .6 + t * 7;
        for (const s of [-1, 1]) { g.p.push(x, s * w * .3, s * w); g.n.push(0, 1, 0); g.uv.push(.5 + s * .5, .5 + .5 * t); }
      }
      for (let k = 0; k < seg; k++) { const a = k * 2; g.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      return g;
    },
    update(t, dt, ocean, windDir) {
      for (const f of this.flags) f.rot[1] = Math.atan2(windDir[0], windDir[1]) - PI / 2;
      for (const b of this.boats) { b.pos[1] = ocean.heightAt(b.pos[0], b.pos[2], t) - .1; b.rot[2] = Math.sin(t * 1.3 + b.pos[0]) * .04; b.rot[0] = Math.sin(t * 1.1 + b.pos[2]) * .03; }
      if (this.beams) this.beams.rot[1] = t * .6;
    },
  };
  M3D.Port = Port;
})(window.M3D);
