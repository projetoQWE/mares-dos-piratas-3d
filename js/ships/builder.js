// Construtor de navios a partir do modelo JSON feito à mão.
// Casco por seções (loft), conveses, amuradas, portinholas, canhões, mastros, vergas, velas, cordame, leme e timão.
(function (M3D) {
  'use strict';
  const { Geom, Mat, V, U, Node, material } = M3D;
  const PI = Math.PI;

  // ---------------------------------------------------------------- seção do casco
  function cr(p0, p1, p2, p3, t) { // Catmull-Rom
    const t2 = t * t, t3 = t2 * t;
    return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function sectionAt(st, z) {
    if (z <= st[0][0]) return { z, w: st[0][1], rail: st[0][2], keel: st[0][3], n: st[0][4] };
    const L = st.length;
    if (z >= st[L - 1][0]) { const s = st[L - 1]; return { z, w: s[1], rail: s[2], keel: s[3], n: s[4] }; }
    let i = 0; while (st[i + 1][0] < z) i++;
    const a = st[Math.max(0, i - 1)], b = st[i], c = st[i + 1], d = st[Math.min(L - 1, i + 2)];
    const t = (z - b[0]) / (c[0] - b[0]);
    const f = k => cr(a[k], b[k], c[k], d[k], t);
    return { z, w: Math.max(.02, f(1)), rail: f(2), keel: f(3), n: f(4) };
  }
  function xAt(sec, y) { // meia-boca na altura y
    if (y >= sec.rail) return sec.w;
    if (y <= sec.keel) return 0;
    const s = Math.pow((sec.rail - y) / (sec.rail - sec.keel), sec.n / 2);
    return sec.w * Math.pow(Math.sqrt(Math.max(0, 1 - s * s)), 2 / sec.n);
  }

  function makeMats(model) {
    const T = M3D.Assets.tex, mats = {};
    for (const k in model.materials) {
      const m = model.materials[k];
      const o = { tex: m.tex ? T[m.tex] : null, color: m.color || [1, 1, 1], emis: m.emis || [0, 0, 0], emisTex: m.emisTex || 0, spec: m.spec, shin: m.shin, alphaTest: m.alphaTest || 0, transl: m.transl || 0 };
      if (k === 'sail') Object.assign(o, { defines: 'SAIL', cull: false });
      if (k === 'flag') Object.assign(o, { defines: 'FLAG', cull: false });
      mats[k] = material(o);
    }
    return mats;
  }

  function build(R, model, opts) {
    opts = opts || {};
    const mats = makeMats(model), H = model.hull, st = H.stations;
    const B = new Geom.Batch();
    const z0 = st[0][0], z1 = st[st.length - 1][0];
    const rings = [];
    for (let r = 0; r <= H.rings; r++) rings.push(sectionAt(st, z0 + (z1 - z0) * r / H.rings));
    const thick = H.thick;
    const decks = model.decks || [];
    const deckY = z => { let y = null; for (const d of decks) if (z >= d.z0 - 1e-3 && z <= d.z1 + 1e-3) y = y === null ? d.y : Math.max(y, d.y); return y === null ? rings[0].keel + .5 : y; };

    // ------------------------------------------------ casco externo (dois lados)
    for (const s of [1, -1]) {
      const rows = rings.map(sec => {
        const pts = [];
        for (let k = 0; k <= H.girth; k++) {
          const a = k / H.girth * PI / 2;
          const x = sec.w * Math.pow(Math.cos(a), 2 / sec.n), y = sec.rail - (sec.rail - sec.keel) * Math.pow(Math.sin(a), 2 / sec.n);
          pts.push([s * x, y, sec.z]);
        }
        return pts;
      });
      // comprimento ao longo da cintura para o UV não esticar
      const arcs = rows.map(row => { const a = [0]; for (let k = 1; k < row.length; k++) a.push(a[k - 1] + V.dist(row[k], row[k - 1])); return a; });
      B.add('hull', Geom.surface(rows, (r, k, p) => [p[2] / H.uv[0], arcs[r][k] / H.uv[1]], [s, -.25, 0]));
    }
    // ------------------------------------------------ amurada interna e corrimão
    for (const s of [1, -1]) {
      const inner = [], cap = [];
      for (const sec of rings) {
        const yd = deckY(sec.z), xi = Math.max(.05, sec.w - thick);
        const xd = Math.max(.05, xAt(sec, yd) - thick);
        inner.push([[s * xi, sec.rail, sec.z], [s * xd, yd, sec.z]]);
        cap.push([[s * sec.w, sec.rail, sec.z], [s * xi, sec.rail, sec.z]]);
      }
      B.add('deck', Geom.surface(inner, (r, k, p) => [p[2] / 3, p[1] / 1.5], [-s, 0, 0]));
      B.add('dark', Geom.surface(cap, (r, k, p) => [p[2] / 3, k * .2], [0, 1, 0]));
    }
    // ------------------------------------------------ espelho de popa e tampa da proa
    const outline = (sec, yTop) => {
      const pts = [];
      for (let k = 0; k <= H.girth; k++) { const a = k / H.girth * PI / 2; pts.push([sec.w * Math.pow(Math.cos(a), 2 / sec.n), sec.rail - (sec.rail - sec.keel) * Math.pow(Math.sin(a), 2 / sec.n), sec.z]); }
      const right = pts, left = pts.slice().reverse().map(p => [-p[0], p[1], p[2]]);
      return right.concat(left.slice(1));
    };
    const sternSec = rings[0], bowSec = rings[rings.length - 1];
    B.add('hull', Geom.fan([0, (sternSec.rail + sternSec.keel) / 2, sternSec.z], outline(sternSec).concat([outline(sternSec)[0]]), [0, 0, -1], p => [p[0] / H.uv[1], p[1] / H.uv[1]]));
    B.add('hull', Geom.fan([0, (bowSec.rail + bowSec.keel) / 2, bowSec.z], outline(bowSec).concat([outline(bowSec)[0]]), [0, 0, 1], p => [p[0], p[1]]));

    // ------------------------------------------------ conveses
    for (const d of decks) {
      const zs = [d.z0]; for (const sec of rings) if (sec.z > d.z0 && sec.z < d.z1) zs.push(sec.z); zs.push(d.z1);
      const rows = zs.map(z => { const sec = sectionAt(st, z), x = Math.max(.05, xAt(sec, d.y) - thick); return [[-x, d.y, z], [x, d.y, z]]; });
      B.add('deck', Geom.surface(rows, (r, k, p) => [p[2] / 6, p[0] / 3], [0, 1, 0]));
    }
    // anteparas (frente do tombadilho e do castelo de proa)
    for (const bh of model.bulkheads || []) {
      const sec = sectionAt(st, bh.z), w = 2 * (xAt(sec, bh.y0) - thick), h = bh.y1 - bh.y0;
      B.add('dark', Geom.box(w, h, .25, 2), [0, bh.y0 + h / 2, bh.z]);
      const face = bh.z < 0 ? 1 : -1;
      if (bh.door) B.add('iron', Geom.box(1.1, Math.min(1.9, h - .2), .12), [0, bh.y0 + Math.min(1.9, h - .2) / 2, bh.z + face * .15]);
      for (const x of bh.windows || []) B.add('glass', Geom.box(.7, .55, .1), [x, bh.y0 + h * .62, bh.z + face * .15]);
      // balaustrada na borda do convés de cima
      if (bh.z < 0) {
        for (let x = -w / 2 + .3; x <= w / 2 - .3; x += .55) B.add('dark', Geom.cylinder(.06, .08, .8, 6), [x, bh.y1, bh.z + .1]);
        B.add('dark', Geom.box(w - .4, .12, .2), [0, bh.y1 + .85, bh.z + .1]);
      }
    }
    // ------------------------------------------------ cintas (com brilho verde fraco)
    for (const [y, h] of model.wales || []) {
      for (const s of [1, -1]) {
        const rows = rings.filter(sec => y - h / 2 > sec.keel + .2 && y + h / 2 < sec.rail + .05).map(sec => [
          [s * (xAt(sec, y + h / 2) + .07), y + h / 2, sec.z], [s * (xAt(sec, y - h / 2) + .07), y - h / 2, sec.z]]);
        if (rows.length > 1) B.add('trim', Geom.surface(rows, (r, k, p) => [p[2] / 4, k], [s, 0, 0]));
      }
    }
    // ------------------------------------------------ popa: janelas, galeria, lanternas
    if (model.transom) {
      const tz = sternSec.z - .06;
      for (const x of model.transom.windows) {
        B.add('glass', Geom.box(.62, .85, .08), [x, model.transom.y, tz]);
        B.add('dark', Geom.box(.78, .1, .14), [x, model.transom.y + .48, tz]);
        B.add('dark', Geom.box(.78, .1, .14), [x, model.transom.y - .48, tz]);
      }
      B.add('trim', Geom.box(sternSec.w * 2 - .3, .14, .12), [0, model.transom.y + .75, tz]);
      if (model.transom.gallery) {
        B.add('dark', Geom.box(sternSec.w * 2 - .2, .16, 1.1), [0, model.transom.y - .95, tz - .5]);
        for (let x = -sternSec.w + .4; x <= sternSec.w - .4; x += .45) B.add('dark', Geom.cylinder(.05, .05, .7, 5), [x, model.transom.y - .87, tz - 1.0]);
        B.add('dark', Geom.box(sternSec.w * 2 - .2, .1, .12), [0, model.transom.y - .15, tz - 1.0]);
      }
    }
    for (const L of model.lanterns || []) {
      B.add('glass', Geom.sphere(.3, 10, 8), L);
      B.add('iron', Geom.cylinder(.12, .36, .3, 8), [L[0], L[1] + .25, L[2]]);
      B.add('iron', Geom.cylinder(.05, .05, .7, 5), [L[0], L[1] - .95, L[2]]);
    }
    // ------------------------------------------------ portinholas e canhões
    const cannons = [];
    if (model.gunports) {
      const gp = model.gunports;
      const barrel = Geom.lathe([[0, 0], [.2, 0], [.27, .1], [.3, .22], [.3, .4], [.25, .48], [.22, 1.5], [.26, 1.62], [.26, 1.78], [.2, 1.82], [.08, 1.82], [.08, 1.7], [0, 1.7]], 12);
      for (const z of gp.z) for (const s of [1, -1]) {
        const sec = sectionAt(st, z), xh = xAt(sec, gp.y), yd = deckY(z);
        B.add('iron', Geom.box(.22, gp.h, gp.w), [s * (xh + .02), gp.y, z]);
        B.add('hull', Geom.box(.1, gp.h * .95, gp.w * 1.08, .8), [s * (xh + .3), gp.y + gp.h * .62, z], [0, 0, s * -1.05]);
        B.add('iron', barrel, [s * (xh - 1.5), gp.y, z], [0, 0, -s * PI / 2]);
        B.add('dark', Geom.box(1.25, .42, .85), [s * (xh - 1.05), yd + .21, z]);
        for (const dz of [-.36, .36]) for (const dx of [-.4, .4]) B.add('dark', Geom.cylinder(.17, .17, .1, 8), [s * (xh - 1.05 + dx), yd + .17, z + dz], [PI / 2, 0, 0]);
        cannons.push({ pos: [s * (xh + .3), gp.y, z], side: s });
      }
    }
    // ------------------------------------------------ detalhes do convés
    if (model.gunports) {
      const md = decks[0];
      B.add('dark', Geom.box(2.4, .35, 2.0, 1.2), [0, md.y + .17, -1.9]);
      B.add('dark', Geom.box(2.0, .35, 1.8, 1.2), [0, md.y + .17, 4.6]);
      B.add('dark', Geom.lathe([[.55, 0], [.55, .1], [.38, .2], [.32, .7], [.42, .8], [.42, .95], [0, .95]], 12), [0, md.y, -3.7]);
      for (const s of [1, -1]) {
        B.add('dark', Geom.box(.9, .14, 2.6), [s * 2.2, (md.y + decks[1].y) / 2, -6.3], [-.65, 0, 0]);
        B.add('dark', Geom.cylinder(.34, .38, .85, 10), [s * 2.6, md.y, 6.6]);
      }
    }
    // ------------------------------------------------ carranca (caveira) e âncoras
    if (model.figurehead) {
      const f = model.figurehead;
      B.add('bone', Geom.sphere(.62, 12, 10), [f[0], f[1] + .25, f[2]], [0, 0, 0], [1, 1.05, 1.15]);
      B.add('bone', Geom.box(.7, .28, .5), [f[0], f[1] - .28, f[2] + .22]);
      for (const ex of [-.24, .24]) B.add('glass', Geom.sphere(.12, 8, 6), [f[0] + ex, f[1] + .3, f[2] + .62]);
      for (const s of [1, -1]) {
        const sec = sectionAt(st, 10.8), x = xAt(sec, 3.0) + .15;
        B.add('iron', Geom.box(.18, 2.0, .18), [s * x, 2.8, 10.8]);
        B.add('iron', Geom.box(.16, .16, 1.5), [s * x, 1.85, 10.8], [0, 0, 0]);
        B.add('iron', Geom.box(.16, .7, .16), [s * x, 2.15, 11.5], [.5, 0, 0]);
        B.add('iron', Geom.box(.16, .7, .16), [s * x, 2.15, 10.1], [-.5, 0, 0]);
        B.add('iron', Geom.torus(.22, .05, 12, 4), [s * x, 3.85, 10.8], [0, PI / 2, 0]);
      }
    }
    // ------------------------------------------------ bancos e remos (bote)
    for (const z of model.thwarts || []) { const sec = sectionAt(st, z); B.add('dark', Geom.box(2 * (sec.w - thick), .08, .32), [0, sec.rail - .22, z]); }
    if (model.oars) for (const s of [1, -1]) B.add('dark', Geom.box(.08, .06, 3.2), [s * .55, rings[0].rail - .1, .1], [0, s * .12, 0]);

    // ------------------------------------------------ mastros (fixos) e cordame
    const lines = [];
    const masts = [];
    for (const m of model.masts || []) {
      B.add('dark', Geom.cylinder(m.r * .55, m.r, m.h, 12, true, 2), [0, m.base, m.z]);
      const topY = m.base + m.h * m.top;
      B.add('dark', Geom.cylinder(1.5, 1.5, .22, 12, true, 1.5), [0, topY, m.z]);
      B.add('dark', Geom.cylinder(m.r * 1.25, m.r * 1.25, .55, 10), [0, topY + .2, m.z]);
      B.add('trim', Geom.sphere(.26, 8, 6), [0, m.base + m.h + .15, m.z]);
      for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; B.add('dark', Geom.cylinder(.05, .06, .5, 5), [Math.cos(a) * (m.r + .3), m.base + .35, m.z + Math.sin(a) * (m.r + .3)]); }
      masts.push({ m, topY });
      // ovéns (cordas laterais)
      for (const s of [1, -1]) for (const dz of [-1.7, -.6, .5]) {
        const sec = sectionAt(st, m.z + dz);
        lines.push([s * .3, topY, m.z], [s * (sec.w + .1), sec.rail, m.z + dz]);
        lines.push([s * .2, m.base + m.h * .95, m.z], [s * 1.4, topY + .1, m.z + dz * .5]);
      }
    }
    // gurupés
    let sprit = null;
    if (model.bowsprit) {
      const b = model.bowsprit, dir = [0, Math.sin(b.pitch), Math.cos(b.pitch)];
      B.add('dark', Geom.cylinder(.16, .32, b.len, 10), b.from, [PI / 2 - b.pitch, 0, 0]);
      const tip = V.add(b.from, V.mul(dir, b.len));
      sprit = { from: b.from, dir, tip };
      if (masts[0]) {
        const fm = masts[0];
        lines.push([0, fm.m.base + fm.m.h, fm.m.z], tip);
        lines.push([0, fm.topY, fm.m.z], V.add(b.from, V.mul(dir, b.len * .55)));
        lines.push(tip, [0, 1.0, 13.6]);
      }
    }
    for (let i = 1; i < masts.length; i++) {
      const a = masts[i], b = masts[i - 1];
      if (a.m.z > b.m.z) continue;
      lines.push([0, a.m.base + a.m.h * .97, a.m.z], [0, b.m.base + b.m.h * .7, b.m.z]);
    }
    const last = masts[masts.length - 1];
    if (last && model.transom) for (const s of [1, -1]) lines.push([0, last.m.base + last.m.h * .97, last.m.z], [s * (sternSec.w - .3), sternSec.rail, sternSec.z + .6]);

    // ------------------------------------------------ monta nós
    const root = new Node(model.name);
    const built = B.build();
    for (const k in built) {
      const n = new Node('casco_' + k); n.mesh = R.mesh(built[k]); n.mat = mats[k] || mats.dark; root.add(n);
    }
    const parts = { yards: [], sails: [], gaff: null, jibs: [], rudder: null, wheel: null, flag: null, cannons, mats, lights: model.lights || [], sprit };
    // vergas + velas redondas
    const yardG = (len, r) => Geom.transform(Geom.cylinder(r * .6, r, len / 2, 8), Mat.trs([0, 0, 0], [0, 0, PI / 2], [1, 1, 1]));
    for (const { m } of masts) {
      for (const y of m.yards || []) {
        const yn = new Node('verga'); yn.pos = [0, m.base + m.h * y.at, m.z + .5];
        const half = yardG(y.len, .17);
        const yg = Geom.merge([half, Geom.transform(half, Mat.trs([0, 0, 0], [0, PI, 0], [1, 1, 1]))]);
        yn.mesh = R.mesh(Geom.computeNormals(yg)); yn.mat = mats.dark; root.add(yn);
        const sn = new Node('vela'); sn.pos = [0, -.25, .15];
        sn.mesh = R.mesh(Geom.cloth(y.sail[0], y.sail[1], 12, 10), { pad: 3 }); sn.mat = mats.sail;
        sn.uni = { uSail: [1, 0, y.sail[0], y.sail[1]], uSailFl: [0, Math.random() * 6] };
        yn.add(sn);
        parts.yards.push(yn); parts.sails.push(sn);
      }
      if (m.gaff) {
        const g = m.gaff, gn = new Node('carangueja'); gn.pos = [0, m.base + m.h * g.boom, m.z - .4]; gn.rot = [0, -PI / 2, 0];
        const topH = m.h * (g.y - g.boom), ga = .5;
        const A = [0, topH, 0], Bp = [-g.len * Math.cos(ga), topH + g.len * Math.sin(ga), 0], C = [-g.boomLen, .2, 0], D = [0, .2, 0];
        const sail = new Node('vela_ré'); sail.mesh = R.mesh(Geom.clothQuad(A, Bp, C, D, 10, 10), { pad: 3 }); sail.mat = mats.sail;
        sail.uni = { uSail: [1, 0, g.boomLen, -topH], uSailFl: [0, 1.3] };
        gn.add(sail);
        const spar = (a, b, r) => { const len = V.dist(a, b), n = new Node('verga'); n.mesh = R.mesh(Geom.cylinder(r * .7, r, len, 8)); n.mat = mats.dark;
          n.pos = a; n.rot = [0, 0, Math.atan2(-(b[0] - a[0]), b[1] - a[1])]; return n; };
        gn.add(spar(A, Bp, .14)); gn.add(spar([0, 0, 0], [-g.boomLen, 0, 0], .16));
        root.add(gn); parts.gaff = gn; parts.sails.push(sail);
      }
    }
    // bujarronas (velas de proa)
    if (model.jibs && sprit && masts[0]) {
      const fz = masts[0].m.z;
      const jn = new Node('bujarronas'); jn.rot = [0, -PI / 2, 0]; root.add(jn);
      for (const j of model.jibs) {
        const tp = V.add(sprit.from, V.mul(sprit.dir, j.tack));
        // coordenadas relativas ao punho da amura (a vela enrola em direção ao gurupés)
        const head = [fz + j.head[0] - tp[2], j.head[1] - tp[1], 0];
        const tack = [0, 0, 0], clew = [fz + j.clew[0] - tp[2], j.clew[1] - tp[1], 0];
        const n = new Node('bujarrona'); n.pos = [0, 0, 0];
        const g = Geom.clothQuad(head, head, clew, tack, 6, 8);
        // centro da vela na origem do nó do mastro de proa
        n.mesh = R.mesh(g, { pad: 2 }); n.mat = mats.sail;
        n.uni = { uSail: [1, 0, V.dist(tack, clew), -(head[1] - clew[1])], uSailFl: [0, 2.2] };
        const holder = new Node('j'); holder.pos = [0, tp[1], tp[2]]; holder.rot = [0, -PI / 2, 0]; holder.add(n); root.add(holder);
        parts.jibs.push(n); parts.sails.push(n);
        lines.push([0, j.head[1], fz + j.head[0]], [0, tp[1], tp[2]]);
      }
      root.remove(jn);
    }
    // leme e timão
    if (model.rudder) {
      const r = model.rudder, rn = new Node('leme'); rn.pos = [0, 0, r.z];
      const g = Geom.merge([Geom.transform(Geom.box(.28, r.y1 - r.y0, r.w, 1), Mat.trs([0, (r.y0 + r.y1) / 2, -r.w / 2], [0, 0, 0], [1, 1, 1])),
        Geom.transform(Geom.box(.18, .18, 2.2), Mat.trs([0, r.y1 - .2, 1.0], [0, 0, 0], [1, 1, 1]))]);
      rn.mesh = R.mesh(g); rn.mat = mats.hull; root.add(rn); parts.rudder = rn;
    }
    if (model.wheel) {
      const w = model.wheel, wn = new Node('timão'); wn.pos = w.pos;
      const parts2 = [Geom.torus(w.r, .07, 20, 5)];
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * PI * 2;
        parts2.push(Geom.transform(Geom.cylinder(.04, .05, w.r * 1.35, 5), Mat.trs([0, 0, 0], [0, 0, a], [1, 1, 1])));
      }
      parts2.push(Geom.transform(Geom.cylinder(.16, .16, .3, 10), Mat.trs([0, 0, -.15], [PI / 2, 0, 0], [1, 1, 1])));
      wn.mesh = R.mesh(Geom.merge(parts2)); wn.mat = Object.assign({}, mats.dark, { cull: false }); root.add(wn); parts.wheel = wn;
      const post = new Node('coluna'); post.mesh = R.mesh(Geom.box(.35, w.pos[1] - decks[1].y, .35)); post.mat = mats.dark;
      post.pos = [0, (w.pos[1] + decks[1].y) / 2, w.pos[2] - .3]; root.add(post);
    }
    // bandeira
    if (model.flag && masts[model.flag.mast]) {
      const mm = masts[model.flag.mast].m, f = model.flag;
      const fn = new Node('bandeira'); fn.pos = [0, mm.base + mm.h + .1, mm.z]; root.add(fn);
      const cloth = new Node('pano'); cloth.mesh = R.mesh(Geom.cloth(f.size[0], f.size[1], 14, 6), { pad: 2 }); cloth.mat = mats.flag;
      cloth.pos = [f.size[0] / 2, 0, 0]; cloth.uni = { uFlag: [f.size[0], f.size[1], 1] };
      fn.add(cloth); parts.flag = fn; parts.flagCloth = cloth;
    }
    // cordame (linhas)
    if (lines.length) {
      const g = { p: [].concat(...lines), n: [], uv: [], i: [] };
      parts.rigging = R.mesh(g, { mode: R.gl.LINES });
    }
    return { root, parts, info: { stern: z0, bow: z1, beam: Math.max(...rings.map(r => r.w)), sectionAt: z => sectionAt(st, z), xAt } };
  }

  M3D.ShipBuilder = { build, sectionAt, xAt };
})(window.M3D);
