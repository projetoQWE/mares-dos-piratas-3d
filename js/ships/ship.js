// Navio em jogo: navegação com vento, velas, inércia, leme, balanço nas ondas, colisão e animação das partes.
(function (M3D) {
  'use strict';
  const { U, V, Mat } = M3D;
  const PI = Math.PI;

  class Ship {
    constructor(R, model, stats) {
      const b = M3D.ShipBuilder.build(R, model);
      this.root = b.root; this.parts = b.parts; this.info = b.info; this.stats = stats; this.model = model;
      this.x = 0; this.z = 0; this.h = 0; this.v = 0; this.w = 0; this.y = 0;
      this.sailLevel = 0; this.deploy = 0; this.rudder = 0; this.roll = 0; this.pitch = 0; this.heel = 0;
      this.eff = 0; this.rb = 0; this.bump = 0;
      this.lights = (b.parts.lights || []).map(l => ({ local: l.pos, pos: l.pos.slice(), radius: l.radius, color: l.color, intensity: l.intensity }));
      for (const l of this.lights) R.lights.push(l);
      this.col = model.collision || { bow: 14, stern: -13, beam: 4.2 };
    }
    setSail(level) { this.sailLevel = U.clamp(level, 0, this.stats.sailLevels.length - 1); }
    windEff(deg) {
      const tb = this.stats.windTable;
      for (let i = 0; i < tb.length - 1; i++) if (deg <= tb[i + 1][0]) { const t = (deg - tb[i][0]) / (tb[i + 1][0] - tb[i][0]); return U.lerp(tb[i][1], tb[i + 1][1], t); }
      return tb[tb.length - 1][1];
    }
    // avanço físico (quando no mar)
    step(dt, t, rudderIn, wind, world) {
      const S = this.stats;
      this.rudder = U.damp(this.rudder, rudderIn, 3.2, dt);
      this.deploy = U.damp(this.deploy, S.sailLevels[this.sailLevel], .9, dt);
      const wa = Math.atan2(wind.dir[0], wind.dir[1]);
      this.rb = U.wrapAngle(wa - this.h);
      const deg = Math.abs(this.rb) * 180 / PI;
      this.eff = this.windEff(deg);
      const target = S.maxSpeed * this.deploy * this.eff * wind.speed;
      this.v += (target - this.v) * (target > this.v ? S.accel : S.decel) * dt;
      const steer = S.turnMinSpeed + (1 - S.turnMinSpeed) * U.clamp(Math.abs(this.v) / (S.maxSpeed * .55), 0, 1);
      this.w = U.damp(this.w, -this.rudder * S.turnRate * steer, 1.3, dt);
      this.h = U.wrapAngle(this.h + this.w * dt);
      const fx = Math.sin(this.h), fz = Math.cos(this.h);
      let nx = this.x + fx * this.v * dt, nz = this.z + fz * this.v * dt;
      // colisão: terra (amostra a altura do fundo na proa, popa e laterais)
      const rx = Math.cos(this.h), rz = -Math.sin(this.h), C = this.col;
      const probes = [[0, C.bow], [0, C.stern], [C.beam, 2], [-C.beam, 2], [C.beam * .7, C.bow * .6], [-C.beam * .7, C.bow * .6]];
      let hit = false;
      for (const [sx, sz] of probes) {
        const px = nx + rx * sx + fx * sz, pz = nz + rz * sx + fz * sz;
        if (M3D.Terrain.heightAt(px, pz) > -1.6) { hit = true; break; }
        for (const c of world.colliders) if (px > c[0] && px < c[2] && pz > c[1] && pz < c[3]) { hit = true; break; }
        if (hit) break;
      }
      if (hit) {
        nx = this.x - fx * Math.sign(this.v || 1) * .4; nz = this.z - fz * Math.sign(this.v || 1) * .4;
        const impact = Math.abs(this.v); this.v = -this.v * .25; this.bump = Math.max(this.bump, Math.min(1, impact / 6));
        if (impact > .8 && world.onBump) world.onBump(impact);
      }
      // limite do mundo
      const d = Math.hypot(nx, nz);
      if (d > world.limit) { nx *= world.limit / d; nz *= world.limit / d; this.v *= .9; if (world.onLimit) world.onLimit(); }
      this.x = nx; this.z = nz;
      // adernar com o vento de través e nas curvas
      const side = Math.sin(this.rb);
      this.heel = U.damp(this.heel, -side * this.deploy * this.eff * S.heel * wind.speed + this.w * .55, 1.1, dt);
      this.bump = Math.max(0, this.bump - dt * 1.5);
    }
    // pose sobre as ondas + animação de velas, vergas, leme, bandeira e luzes
    pose(t, ocean, wind, dt) {
      const fx = Math.sin(this.h), fz = Math.cos(this.h), rx = Math.cos(this.h), rz = -Math.sin(this.h);
      const L = 11, Bm = 3.6;
      const hb = ocean.heightAt(this.x + fx * L, this.z + fz * L, t), hs = ocean.heightAt(this.x - fx * L, this.z - fz * L, t);
      const hr = ocean.heightAt(this.x + rx * Bm, this.z + rz * Bm, t), hl = ocean.heightAt(this.x - rx * Bm, this.z - rz * Bm, t);
      const hy = (hb + hs + hr + hl) / 4;
      this.y = U.damp(this.y, hy, 4, dt || .016);
      this.pitch = U.damp(this.pitch, Math.atan2(hs - hb, 2 * L) * .9, 4, dt || .016);
      this.roll = U.damp(this.roll, Math.atan2(hr - hl, 2 * Bm) * .6, 3, dt || .016);
      const shake = this.bump ? Math.sin(t * 40) * this.bump * .03 : 0;
      this.root.pos = [this.x, this.y - .15, this.z];
      this.root.rot = [this.pitch + shake, this.h, this.roll + this.heel];
      // velas
      const P = this.parts, furl = 1 - this.deploy;
      const fill = (Math.abs(this.rb) < 2.5 ? 1 : -.55) * (.45 + .55 * this.eff) * wind.speed;
      const flutter = .12 + (1 - this.eff) * 1.1 * this.deploy;
      const brace = U.clamp(this.rb * .42, -.6, .6);
      for (const yd of P.yards) yd.rot[1] = U.damp(yd.rot[1], brace, 1.5, dt || .016);
      for (const s of P.sails) { s.uni.uSail[1] = furl; s.uni.uSailFl[0] = flutter; }
      const sq = P.sails.filter(s => s.uni.uSail[3] > 0);
      for (const s of sq) s.uni.uSail[0] = fill;
      const lee = this.rb >= 0 ? 1 : -1;
      if (P.gaff) {
        P.gaff.rot[1] = U.damp(P.gaff.rot[1], -PI / 2 + U.clamp(-this.rb * .55, -1.0, 1.0), 1.2, dt || .016);
        P.gaff.children[0].uni.uSail[0] = -lee * .9 * (.4 + .6 * this.eff);
      }
      for (const j of P.jibs) { j.uni.uSail[0] = -lee * .9 * (.4 + .6 * this.eff); const k = 1 - furl * .94; j.scl = [k, k, 1]; }
      if (P.gaff) P.gaff.children[0].scl = [1 - furl * .86, 1, 1];
      if (P.rudder) P.rudder.rot[1] = this.rudder * .5;
      if (P.wheel) P.wheel.rot[2] = -this.rudder * 2.6;
      if (P.flag) { P.flag.rot[1] = this.rb - PI / 2; P.flagCloth.uni.uFlag[2] = U.clamp(wind.speed * (1 - Math.min(1, Math.abs(this.v) / 30)), .3, 1); }
      this.root.update(null);
      for (const l of this.lights) l.pos = Mat.xfPoint(this.root.world, l.local);
    }
    worldPoint(p) { return Mat.xfPoint(this.root.world, p); }
  }
  M3D.Ship = Ship;
})(window.M3D);
