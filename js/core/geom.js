// Geometria: peças básicas (caixa, cilindro, esfera, telhado, torno...) e junção em lotes.
// Uma geometria é {p:[], n:[], uv:[], i:[]} em arrays simples; vira malha na GPU depois.
(function (M3D) {
  'use strict';
  const { Mat, V } = M3D;

  function G() { return { p: [], n: [], uv: [], i: [] }; }

  function quad(g, a, b, c, d, n, uvs) {
    const o = g.p.length / 3;
    for (const v of [a, b, c, d]) g.p.push(v[0], v[1], v[2]);
    for (let k = 0; k < 4; k++) g.n.push(n[0], n[1], n[2]);
    for (const t of uvs) g.uv.push(t[0], t[1]);
    g.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }

  // caixa centrada; uvScale = metros por repetição da textura
  function box(w, h, d, uvScale) {
    const g = G(), x = w / 2, y = h / 2, z = d / 2, s = uvScale || 0;
    const u = (a, b) => s ? [a / s, b / s] : null;
    const F = (a, b, c, e, n, uw, uh) => quad(g, a, b, c, e, n, s ? [u(0, 0), u(uw, 0), u(uw, uh), u(0, uh)] : [[0, 0], [1, 0], [1, 1], [0, 1]]);
    F([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], [0, 0, 1], w, h);
    F([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], [0, 0, -1], w, h);
    F([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], [1, 0, 0], d, h);
    F([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], [-1, 0, 0], d, h);
    F([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], [0, 1, 0], w, d);
    F([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [0, -1, 0], w, d);
    return g;
  }

  // cilindro em pé (eixo Y), base em y=0; rTop/rBot permitem cone
  function cylinder(rTop, rBot, h, seg, caps, uvScale) {
    const g = G(); seg = seg || 12;
    const slope = (rBot - rTop) / h;
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2, c = Math.cos(a), si = Math.sin(a);
      const n = V.norm([c, slope, si]);
      const u = uvScale ? (s / seg) * 2 * Math.PI * Math.max(rTop, rBot) / uvScale : s / seg;
      const vv = uvScale ? h / uvScale : 1;
      g.p.push(c * rBot, 0, si * rBot, c * rTop, h, si * rTop);
      g.n.push(n[0], n[1], n[2], n[0], n[1], n[2]);
      g.uv.push(u, 0, u, vv);
    }
    for (let s = 0; s < seg; s++) { const k = s * 2; g.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    if (caps !== false) {
      for (const [y, r, ny] of [[h, rTop, 1], [0, rBot, -1]]) {
        if (r <= 0) continue;
        const o = g.p.length / 3; g.p.push(0, y, 0); g.n.push(0, ny, 0); g.uv.push(.5, .5);
        for (let s = 0; s <= seg; s++) {
          const a = s / seg * Math.PI * 2; g.p.push(Math.cos(a) * r, y, Math.sin(a) * r); g.n.push(0, ny, 0); g.uv.push(.5 + Math.cos(a) * .5, .5 + Math.sin(a) * .5);
        }
        for (let s = 0; s < seg; s++) ny > 0 ? g.i.push(o, o + s + 2, o + s + 1) : g.i.push(o, o + s + 1, o + s + 2);
      }
    }
    return g;
  }

  function sphere(r, ws, hs, phiLen) {
    const g = G(); ws = ws || 12; hs = hs || 8; phiLen = phiLen || Math.PI;
    for (let y = 0; y <= hs; y++) {
      const v = y / hs, th = v * phiLen;
      for (let x = 0; x <= ws; x++) {
        const u = x / ws, ph = u * Math.PI * 2;
        const n = [Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)];
        g.p.push(n[0] * r, n[1] * r, n[2] * r); g.n.push(n[0], n[1], n[2]); g.uv.push(u, v);
      }
    }
    for (let y = 0; y < hs; y++) for (let x = 0; x < ws; x++) {
      const a = y * (ws + 1) + x, b = a + ws + 1;
      g.i.push(a, a + 1, b + 1, a, b + 1, b);
    }
    return g;
  }

  // telhado de duas águas: largura w (x), profundidade d (z), altura h; beiral 'eave'
  function gable(w, d, h, eave, uvScale) {
    const g = G(), x = w / 2 + eave, z = d / 2 + eave, s = uvScale || 2;
    const slope = Math.hypot(x, h);
    const nL = V.norm([-h, x, 0]), nR = V.norm([h, x, 0]);
    quad(g, [-x, 0, z], [0, h, z], [0, h, -z], [-x, 0, -z], nL, [[0, 0], [slope / s, 0], [slope / s, 2 * z / s], [0, 2 * z / s]]);
    quad(g, [0, h, z], [x, 0, z], [x, 0, -z], [0, h, -z], nR, [[slope / s, 0], [0, 0], [0, 2 * z / s], [slope / s, 2 * z / s]]);
    // empenas (triângulos)
    const o = g.p.length / 3, gx = w / 2, gz = d / 2;
    g.p.push(-gx, 0, gz, gx, 0, gz, 0, h, gz, gx, 0, -gz, -gx, 0, -gz, 0, h, -gz);
    g.n.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1);
    g.uv.push(0, 0, w / s, 0, w / 2 / s, h / s, 0, 0, w / s, 0, w / 2 / s, h / s);
    g.i.push(o, o + 1, o + 2, o + 3, o + 4, o + 5);
    return g;
  }

  // sólido de revolução: perfil [[raio, y], ...] de baixo para cima
  function lathe(profile, seg) {
    const g = G(); seg = seg || 14;
    const L = profile.length;
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2, c = Math.cos(a), si = Math.sin(a);
      for (let k = 0; k < L; k++) {
        const [r, y] = profile[k];
        const p0 = profile[Math.max(0, k - 1)], p1 = profile[Math.min(L - 1, k + 1)];
        const dr = p1[0] - p0[0], dy = p1[1] - p0[1];
        const n = V.norm([c * dy, -dr, si * dy]);
        g.p.push(c * r, y, si * r); g.n.push(n[0], n[1], n[2]); g.uv.push(s / seg, k / (L - 1));
      }
    }
    for (let s = 0; s < seg; s++) for (let k = 0; k < L - 1; k++) {
      const a = s * L + k, b = a + L;
      g.i.push(a, a + 1, b + 1, a, b + 1, b);
    }
    return g;
  }

  // anel (toro) no plano XY, eixo Z
  function torus(R, r, seg, tseg) {
    const g = G(); seg = seg || 20; tseg = tseg || 6;
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2;
      for (let t = 0; t <= tseg; t++) {
        const b = t / tseg * Math.PI * 2;
        const n = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
        g.p.push(Math.cos(a) * (R + r * Math.cos(b)), Math.sin(a) * (R + r * Math.cos(b)), r * Math.sin(b));
        g.n.push(n[0], n[1], n[2]); g.uv.push(s / seg, t / tseg);
      }
    }
    for (let s = 0; s < seg; s++) for (let t = 0; t < tseg; t++) {
      const a = s * (tseg + 1) + t, b = a + tseg + 1;
      g.i.push(a, b, b + 1, a, b + 1, a + 1);
    }
    return g;
  }

  // grade plana no plano XY (para velas e bandeiras): u 0..1 em x, v 0..1 de cima para baixo
  function cloth(w, h, sx, sy) {
    const g = G();
    for (let y = 0; y <= sy; y++) for (let x = 0; x <= sx; x++) {
      const u = x / sx, v = y / sy;
      g.p.push((u - .5) * w, -v * h, 0); g.n.push(0, 0, 1); g.uv.push(u, v);
    }
    for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
      const a = y * (sx + 1) + x, b = a + sx + 1;
      g.i.push(a, b, b + 1, a, b + 1, a + 1);
    }
    return g;
  }

  // vela triangular/trapezoidal no plano XY: pontos (a,b,c[,d]) com u ao longo da largura
  function clothQuad(A, B, C, D, sx, sy) {
    const g = G();
    for (let y = 0; y <= sy; y++) for (let x = 0; x <= sx; x++) {
      const u = x / sx, v = y / sy;
      const top = V.lerp(A, B, u), bot = V.lerp(D, C, u), p = V.lerp(top, bot, v);
      g.p.push(p[0], p[1], p[2]); g.n.push(0, 0, 1); g.uv.push(u, v);
    }
    for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
      const a = y * (sx + 1) + x, b = a + sx + 1;
      g.i.push(a, b, b + 1, a, b + 1, a + 1);
    }
    return g;
  }

  // aplica matriz (posição e normal) e devolve geometria nova
  function transform(g, m) {
    const nm = Mat.normal3(m), out = G();
    for (let k = 0; k < g.p.length; k += 3) {
      const p = Mat.xfPoint(m, [g.p[k], g.p[k + 1], g.p[k + 2]]);
      out.p.push(p[0], p[1], p[2]);
      const x = g.n[k], y = g.n[k + 1], z = g.n[k + 2];
      const n = V.norm([nm[0] * x + nm[3] * y + nm[6] * z, nm[1] * x + nm[4] * y + nm[7] * z, nm[2] * x + nm[5] * y + nm[8] * z]);
      out.n.push(n[0], n[1], n[2]);
    }
    out.uv = g.uv.slice(); out.i = g.i.slice();
    if (g.c) out.c = g.c.slice();
    return out;
  }

  function merge(list) {
    const out = G(); let hasC = list.some(g => g.c);
    if (hasC) out.c = [];
    for (const g of list) {
      const o = out.p.length / 3;
      out.p.push(...g.p); out.n.push(...g.n); out.uv.push(...g.uv);
      for (const i of g.i) out.i.push(i + o);
      if (hasC) { if (g.c) out.c.push(...g.c); else for (let k = 0; k < g.p.length / 3; k++) out.c.push(1, 1, 1); }
    }
    return out;
  }

  // pinta a geometria inteira com uma cor de vértice (para variar tons sem nova textura)
  function tint(g, c) { g.c = []; for (let k = 0; k < g.p.length / 3; k++) g.c.push(c[0], c[1], c[2]); return g; }

  function flipNormals(g) {
    for (let k = 0; k < g.n.length; k++) g.n[k] = -g.n[k];
    for (let k = 0; k < g.i.length; k += 3) { const t = g.i[k + 1]; g.i[k + 1] = g.i[k + 2]; g.i[k + 2] = t; }
    return g;
  }

  // Lote: junta muitas peças por material para gastar poucas chamadas de desenho
  class Batch {
    constructor() { this.parts = {}; }
    add(matKey, g, pos, rot, scl) {
      const m = Mat.trs(pos || [0, 0, 0], rot || [0, 0, 0], scl || [1, 1, 1]);
      (this.parts[matKey] = this.parts[matKey] || []).push(transform(g, m));
    }
    addM(matKey, g, m) { (this.parts[matKey] = this.parts[matKey] || []).push(transform(g, m)); }
    build() { const r = {}; for (const k in this.parts) r[k] = merge(this.parts[k]); return r; }
  }

  // normais suaves pela média das faces
  function computeNormals(g) {
    const n = new Float32Array(g.p.length);
    for (let k = 0; k < g.i.length; k += 3) {
      const a = g.i[k] * 3, b = g.i[k + 1] * 3, c = g.i[k + 2] * 3;
      const e1 = [g.p[b] - g.p[a], g.p[b + 1] - g.p[a + 1], g.p[b + 2] - g.p[a + 2]];
      const e2 = [g.p[c] - g.p[a], g.p[c + 1] - g.p[a + 1], g.p[c + 2] - g.p[a + 2]];
      const f = V.cross(e1, e2);
      for (const v of [a, b, c]) { n[v] += f[0]; n[v + 1] += f[1]; n[v + 2] += f[2]; }
    }
    g.n = [];
    for (let k = 0; k < n.length; k += 3) { const v = V.norm([n[k], n[k + 1], n[k + 2]]); g.n.push(v[0], v[1], v[2]); }
    return g;
  }

  // superfície a partir de linhas de pontos (rows[r][k]); 'hint' diz para onde a face deve apontar
  function surface(rows, uvFn, hint) {
    const g = G(), R = rows.length, K = rows[0].length;
    for (let r = 0; r < R; r++) for (let k = 0; k < K; k++) {
      const p = rows[r][k]; g.p.push(p[0], p[1], p[2]);
      const uv = uvFn ? uvFn(r, k, p) : [r / (R - 1), k / (K - 1)]; g.uv.push(uv[0], uv[1]);
    }
    const P = i => [g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]];
    const tri = (a, b, c) => {
      const f = V.cross(V.sub(P(b), P(a)), V.sub(P(c), P(a)));
      if (V.len(f) < 1e-9) return;
      const h = typeof hint === 'function' ? hint(P(a)) : hint;
      if (V.dot(f, h) < 0) g.i.push(a, c, b); else g.i.push(a, b, c);
    };
    for (let r = 0; r < R - 1; r++) for (let k = 0; k < K - 1; k++) {
      const a = r * K + k, b = (r + 1) * K + k, c = b + 1, d = a + 1;
      tri(a, b, c); tri(a, c, d);
    }
    return computeNormals(g);
  }

  // leque (tampa) a partir de um contorno e um centro
  function fan(center, ring, hint, uvFn) {
    const g = G();
    const all = [center].concat(ring);
    for (const p of all) { g.p.push(p[0], p[1], p[2]); const uv = uvFn ? uvFn(p) : [0, 0]; g.uv.push(uv[0], uv[1]); }
    for (let k = 1; k < all.length - 1; k++) {
      const f = V.cross(V.sub(all[k], all[0]), V.sub(all[k + 1], all[0]));
      if (V.dot(f, hint) < 0) g.i.push(0, k + 1, k); else g.i.push(0, k, k + 1);
    }
    for (let k = 0; k < all.length; k++) g.n.push(hint[0], hint[1], hint[2]);
    return g;
  }

  M3D.Geom = { G, quad, box, cylinder, sphere, gable, lathe, torus, cloth, clothQuad, transform, merge, tint, flipNormals, Batch, computeNormals, surface, fan };
})(window.M3D);
