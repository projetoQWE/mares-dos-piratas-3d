// Câmera: segue o navio por trás com giro e zoom limitados; modo órbita para menu e porto.
(function (M3D) {
  'use strict';
  const { Mat, U } = M3D;
  class ChaseCam {
    constructor() {
      this.mode = 'orbit'; this.yawOff = 0; this.pitch = .26; this.dist = 46; this.idle = 0;
      this.yaw = 0; this.pos = [0, 30, 60]; this.tgt = [0, 6, 0]; this.fov = .95;
      this.view = Mat.ident(); this.proj = Mat.ident(); this.orbitA = 0;
    }
    update(dt, ship, camIn, ocean, t, aspect) {
      const [dx, dy, dz] = camIn;
      if (this.mode === 'follow') {
        if (dx || dy) this.idle = 0; else this.idle += dt;
        this.yawOff = U.clamp(this.yawOff - dx * .005, -1.9, 1.9);
        if (this.idle > 3) this.yawOff = U.damp(this.yawOff, 0, .8, dt);
        this.pitch = U.clamp(this.pitch + dy * .004, .1, .95);
        this.dist = U.clamp(this.dist * (1 + dz * .08), 18, 95);
        const want = ship.h + Math.PI + this.yawOff;
        this.yaw += U.wrapAngle(want - this.yaw) * (1 - Math.exp(-3.2 * dt));
        const ty = [ship.x, ship.y + 7, ship.z];
        this.tgt = [U.damp(this.tgt[0], ty[0], 8, dt), U.damp(this.tgt[1], ty[1], 3, dt), U.damp(this.tgt[2], ty[2], 8, dt)];
      } else {
        this.orbitA += dt * .07 - dx * .004;
        this.pitch = U.clamp(this.pitch + dy * .003, .08, .8);
        this.dist = U.clamp(this.dist * (1 + dz * .08), 24, 90);
        this.yaw = ship.h + Math.PI * .72 + this.orbitA;
        this.tgt = [U.damp(this.tgt[0], ship.x, 4, dt), U.damp(this.tgt[1], ship.y + 9, 3, dt), U.damp(this.tgt[2], ship.z, 4, dt)];
      }
      // tela em pé (celular): câmera um pouco mais longe e com ângulo maior para caber o navio
      const tall = aspect < 1, cp = Math.cos(this.pitch), d = this.dist * (tall ? 1.35 : 1);
      this.fov = tall ? 1.12 : .95;
      const p = [this.tgt[0] + Math.sin(this.yaw) * cp * d, this.tgt[1] + Math.sin(this.pitch) * d, this.tgt[2] + Math.cos(this.yaw) * cp * d];
      const wy = ocean.heightAt(p[0], p[2], t) + 2.2;
      if (p[1] < wy) p[1] = wy;
      this.pos = p;
      Mat.lookAt(p, this.tgt, [0, 1, 0], this.view);
      Mat.perspective(this.fov, aspect, .5, 3200, this.proj);
    }
  }
  M3D.ChaseCam = ChaseCam;
})(window.M3D);
