// Service worker do Mares dos Piratas 3D (gerado por tools/build_sw.py — não editar à mão).
// Guarda todos os arquivos do jogo para ele abrir sem internet depois de instalado.
const VERSAO = 'mares3d-a5a2dbb350';
const ARQUIVOS = [
 "./",
 "index.html",
 "manifest.json",
 "css/ui.css",
 "js/world/env.js",
 "js/world/ocean.js",
 "js/world/port.js",
 "js/world/terrain.js",
 "js/game/camera.js",
 "js/game/hud.js",
 "js/game/main.js",
 "js/game/save.js",
 "js/fx/particles.js",
 "js/core/assets.js",
 "js/core/audio.js",
 "js/core/geom.js",
 "js/core/input.js",
 "js/core/math.js",
 "js/core/renderer.js",
 "js/core/shaders.js",
 "js/ships/builder.js",
 "js/ships/ship.js",
 "data/ships.json",
 "data/world.json",
 "assets/audio/ancora.wav",
 "assets/audio/descoberta.wav",
 "assets/audio/fantasma_loop.wav",
 "assets/audio/mar_loop.wav",
 "assets/audio/porto_loop.wav",
 "assets/audio/rangido_1.wav",
 "assets/audio/rangido_2.wav",
 "assets/audio/rangido_3.wav",
 "assets/audio/sino.wav",
 "assets/audio/ui_abrir.wav",
 "assets/audio/ui_clique.wav",
 "assets/audio/velas.wav",
 "assets/audio/vento_loop.wav",
 "assets/icons/apple-touch-icon.png",
 "assets/icons/icone-144.png",
 "assets/icons/icone-192.png",
 "assets/icons/icone-48.png",
 "assets/icons/icone-512.png",
 "assets/icons/icone-72.png",
 "assets/icons/icone-96.png",
 "assets/icons/icone-maskable-192.png",
 "assets/icons/icone-maskable-512.png",
 "assets/icons/icone.ico",
 "assets/models/bote.json",
 "assets/models/navio_fantasma.json",
 "assets/textures/crate.png",
 "assets/textures/deck_ghost.png",
 "assets/textures/flag_ghost.png",
 "assets/textures/flag_port.png",
 "assets/textures/grass.png",
 "assets/textures/hull_ghost.png",
 "assets/textures/iron.png",
 "assets/textures/ocean_noise.png",
 "assets/textures/palm_bark.png",
 "assets/textures/palm_frond.png",
 "assets/textures/particle_soft.png",
 "assets/textures/plaster.png",
 "assets/textures/rock.png",
 "assets/textures/roof_tiles.png",
 "assets/textures/sail_canvas.png",
 "assets/textures/sail_ghost.png",
 "assets/textures/sand.png",
 "assets/textures/smoke.png",
 "assets/textures/stone_wall.png",
 "assets/textures/wood_warm.png"
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mares3d-') && k !== VERSAO && k !== 'mares3d-fontes').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // fontes do Google: guarda na primeira vez que abrir com internet
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('mares3d-fontes').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; } catch (err) { return new Response('', { status: 504 }); }
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // arquivos do jogo: primeiro do cache (funciona offline), senão da rede
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).catch(() => caches.match('index.html'))));
});
