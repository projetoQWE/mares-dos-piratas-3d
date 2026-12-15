// HUD: velocímetro, velas, vento, bússola, minimapa, mapa grande, avisos.
(function (M3D) {
  'use strict';
  const { U } = M3D;
  const $ = id => document.getElementById(id);
  const DIRS = [['N', 0], ['NE', 45], ['L', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]];

  const Hud = {
    init(world) {
      this.world = world;
      // faixa da bússola: letras a cada 45°, marcas a cada 15°
      const strip = $('compassStrip'); let html = '';
      for (let rep = -1; rep <= 1; rep++) {
        for (let d = 0; d < 360; d += 15) {
          const x = (rep * 360 + d) * 2.2, lab = DIRS.find(o => o[1] === d);
          html += lab ? `<span class="${lab[0].length === 1 ? 'c' : ''}" style="left:${x}px">${lab[0]}</span>` : `<span style="left:${x}px;opacity:.45">·</span>`;
        }
      }
      strip.innerHTML = html;
      this.mini = $('mini').getContext('2d'); this.big = $('bigMap').getContext('2d');
      this.land = this.makeLand(world);
      this.bannerT = 0; this.toastT = 0;
    },
    // imagem do mundo (terra, praia, rasos) feita uma vez a partir do terreno
    makeLand(world) {
      const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
      const ctx = c.getContext('2d'), img = ctx.createImageData(N, N), b = world.bounds;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = b.min[0] + (i + .5) / N * b.size, z = b.min[1] + (j + .5) / N * b.size, h = M3D.Terrain.heightAt(x, z), k = (j * N + i) * 4;
        let col;
        if (h > 10) col = [120, 112, 96]; else if (h > 1.6) col = [92, 120, 66]; else if (h > -.2) col = [218, 198, 150];
        else if (h > -8) col = [96, 168, 170]; else col = [0, 0, 0, 0];
        img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = col.length === 4 ? 0 : 255;
      }
      ctx.putImageData(img, 0, 0);
      return c;
    },
    update(s) {
      $('spdV').textContent = Math.max(0, Math.round(s.speed * 1.94));
      const lv = $('sailLv').children;
      for (let i = 0; i < lv.length; i++) lv[i].classList.toggle('on', s.sailLevel > i);
      $('sailTxt').textContent = ['Velas recolhidas', 'Meia vela', 'Todas as velas'][s.sailLevel];
      $('windArrow').setAttribute('transform', `rotate(${(-s.windRel * 180 / Math.PI + 180).toFixed(1)})`);
      const hdg = ((180 - s.heading * 180 / Math.PI) % 360 + 360) % 360;
      $('compassStrip').style.left = `calc(50% - ${(hdg * 2.2).toFixed(1)}px)`;
      $('regionName').textContent = s.region || 'Mar aberto';
      this.drawMini(s);
      if (this.bannerT > 0) { this.bannerT -= s.dt; if (this.bannerT <= 0) $('banner').classList.remove('show'); }
      if (this.toastT > 0) { this.toastT -= s.dt; if (this.toastT <= 0) $('toast').classList.remove('show'); }
    },
    banner(sub, txt, secs) { $('bannerSub').textContent = sub; $('bannerTxt').textContent = txt; $('banner').classList.add('show'); this.bannerT = secs || 4; },
    toast(txt, secs) { $('toast').textContent = txt; $('toast').classList.add('show'); this.toastT = secs || 2.5; },
    objective(txt) { $('objTxt').textContent = txt; },
    // minimapa redondo, norte para cima, ~450 m de raio
    drawMini(s) {
      const g = this.mini, W = 300, R = 450, b = this.world.bounds, sc = W / (2 * R);
      g.save(); g.clearRect(0, 0, W, W);
      g.beginPath(); g.arc(150, 150, 148, 0, Math.PI * 2); g.clip();
      const grd = g.createRadialGradient(150, 150, 20, 150, 150, 150); grd.addColorStop(0, '#1d4f5c'); grd.addColorStop(1, '#0f2a33');
      g.fillStyle = grd; g.fillRect(0, 0, W, W);
      const px = b.size / 512;
      g.drawImage(this.land, (s.x - R - b.min[0]) / px, (s.z - R - b.min[1]) / px, 2 * R / px, 2 * R / px, 0, 0, W, W);
      // porto e regiões descobertas
      for (const r of this.world.regions) {
        if (!s.found.includes(r.id)) continue;
        const x = 150 + (r.pos[0] - s.x) * sc, y = 150 + (r.pos[1] - s.z) * sc;
        g.fillStyle = '#eadcbc'; g.font = '600 20px Alegreya Sans, sans-serif'; g.textAlign = 'center';
        if (x > -40 && x < W + 40 && y > -20 && y < W + 20) { g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 4; g.strokeText(r.name, x, y); g.fillText(r.name, x, y); }
      }
      // navio
      g.translate(150, 150); g.rotate(-s.heading + Math.PI);
      g.fillStyle = '#5dffad'; g.strokeStyle = '#0b1a12'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, -16); g.lineTo(9, 12); g.lineTo(0, 7); g.lineTo(-9, 12); g.closePath(); g.stroke(); g.fill();
      g.restore();
      g.fillStyle = '#eadcbc'; g.font = '700 22px Alegreya Sans, sans-serif'; g.textAlign = 'center'; g.fillText('N', 150, 26);
    },
    drawBig(s) {
      const g = this.big, W = 900, b = this.world.bounds, sc = W / b.size;
      g.clearRect(0, 0, W, W);
      const grd = g.createRadialGradient(W / 2, W / 2, 100, W / 2, W / 2, W * .7); grd.addColorStop(0, '#e8d9b4'); grd.addColorStop(1, '#bfa576');
      g.fillStyle = grd; g.fillRect(0, 0, W, W);
      g.globalAlpha = .9; g.drawImage(this.land, 0, 0, W, W); g.globalAlpha = 1;
      // névoa sobre o que não foi descoberto (feita numa camada à parte e depois aplicada)
      const fogC = this.fogC || (this.fogC = document.createElement('canvas')); fogC.width = fogC.height = W;
      const fg = fogC.getContext('2d');
      fg.fillStyle = 'rgba(190,165,118,.86)'; fg.fillRect(0, 0, W, W);
      fg.globalCompositeOperation = 'destination-out';
      for (const r of this.world.regions) if (s.found.includes(r.id)) {
        const x = (r.pos[0] - b.min[0]) * sc, y = (r.pos[1] - b.min[1]) * sc, rr = r.radius * sc * 1.35;
        const rg = fg.createRadialGradient(x, y, rr * .5, x, y, rr); rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        fg.fillStyle = rg; fg.beginPath(); fg.arc(x, y, rr, 0, Math.PI * 2); fg.fill();
      }
      fg.fillStyle = 'rgba(0,0,0,.9)';
      for (const p of s.trail) { fg.beginPath(); fg.arc((p[0] - b.min[0]) * sc, (p[1] - b.min[1]) * sc, 26, 0, Math.PI * 2); fg.fill(); }
      g.drawImage(fogC, 0, 0);
      // grade e rosa dos ventos
      g.strokeStyle = 'rgba(80,55,30,.25)'; g.lineWidth = 1;
      for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(k * W / 8, 0); g.lineTo(k * W / 8, W); g.moveTo(0, k * W / 8); g.lineTo(W, k * W / 8); g.stroke(); }
      g.save(); g.translate(W - 80, 80); g.fillStyle = '#5a3a1c';
      g.beginPath(); g.moveTo(0, -50); g.lineTo(10, 0); g.lineTo(0, 50); g.lineTo(-10, 0); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-50, 0); g.lineTo(0, 10); g.lineTo(50, 0); g.lineTo(0, -10); g.closePath(); g.globalAlpha = .6; g.fill(); g.globalAlpha = 1;
      g.font = '28px Pirata One, serif'; g.textAlign = 'center'; g.fillText('N', 0, -58); g.restore();
      for (const r of this.world.regions) {
        const x = (r.pos[0] - b.min[0]) * sc, y = (r.pos[1] - b.min[1]) * sc, f = s.found.includes(r.id);
        g.font = f ? '32px Pirata One, serif' : '26px Pirata One, serif'; g.textAlign = 'center';
        g.fillStyle = f ? '#3b2210' : 'rgba(59,34,16,.55)';
        g.fillText(f ? r.name : '???', x, y - r.radius * sc * .55);
        if (f) { g.font = '600 18px Alegreya Sans, sans-serif'; g.fillText(r.sub, x, y - r.radius * sc * .55 + 22); }
      }
      // navio
      g.save(); g.translate((s.x - b.min[0]) * sc, (s.z - b.min[1]) * sc); g.rotate(-s.heading + Math.PI);
      g.fillStyle = '#1f8f5a'; g.strokeStyle = '#fff'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, -18); g.lineTo(11, 13); g.lineTo(0, 7); g.lineTo(-11, 13); g.closePath(); g.stroke(); g.fill(); g.restore();
      // limite do mar conhecido
      g.strokeStyle = 'rgba(120,40,20,.5)'; g.setLineDash([12, 10]); g.lineWidth = 3;
      g.beginPath(); g.arc(-b.min[0] * sc, -b.min[1] * sc, this.world.bounds.limit * sc, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    },
  };
  M3D.Hud = Hud;
})(window.M3D);
