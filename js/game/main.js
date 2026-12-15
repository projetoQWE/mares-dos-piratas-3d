// Jogo: carregamento, estados (título, atracado, navegando), missões da Etapa 1, áudio, efeitos e salvamento.
(async function (M3D) {
  'use strict';
  const { Renderer, Assets, Node, Env, Terrain, Ocean, Port, Ship, Particles, Wake, ChaseCam, Hud, Input, Save, U, V, Mat } = M3D;
  const $ = id => document.getElementById(id);
  const show = (id, on) => { $(id).hidden = !on; };

  const MANIFEST = {
    textures: ['hull_ghost', 'deck_ghost', 'wood_warm', 'crate', 'iron', 'sail_ghost', 'sail_canvas', 'flag_ghost', 'flag_port', 'sand', 'grass', 'rock',
      'roof_tiles', 'stone_wall', 'plaster', 'palm_bark', 'palm_frond', 'particle_soft', 'smoke', 'ocean_noise'],
    json: ['data/world.json', 'data/ships.json', 'assets/models/navio_fantasma.json', 'assets/models/bote.json'],
    audio: ['mar_loop', 'vento_loop', 'fantasma_loop', 'porto_loop', 'rangido_1', 'rangido_2', 'rangido_3', 'velas', 'sino', 'descoberta', 'ui_clique', 'ui_abrir', 'ancora'],
  };

  // ------------------------------------------------------------------ carregamento
  let R;
  const fail = msg => { const e = $('loadErr'); e.hidden = false; e.textContent = msg; $('loadTxt').textContent = 'Não foi possível abrir o jogo.'; };
  try { R = new Renderer($('c')); M3D.__R = R; } catch (e) {
    fail('Este navegador não tem WebGL2 ligado. No Edge ou no Chrome, verifique em Configurações › Sistema se a "aceleração de hardware" está ativada e reabra a página.');
    return;
  }
  try {
    await Assets.loadAll(MANIFEST, (f, name) => { $('loadBar').style.width = (f * 85).toFixed(0) + '%'; $('loadTxt').textContent = 'Carregando ' + name; });
  } catch (e) { fail(e.message + '. Se abriu o arquivo direto do computador, use o link do jogo ou um servidor local (veja o LEIAME).'); return; }
  const step = (txt, pct) => new Promise(r => { $('loadTxt').textContent = txt; $('loadBar').style.width = pct + '%'; setTimeout(r, 16); });

  await step('Preparando texturas', 87);
  Assets.uploadTextures(R, { particle_soft: { clamp: true }, smoke: { clamp: true }, flag_ghost: { clamp: true }, flag_port: { clamp: true } });
  const T = Assets.tex, J = Assets.json, world = J.world;
  const env = Env.create(); env.noiseTex = T.ocean_noise;
  const wind = { dir: [Math.sin(world.wind.dir), Math.cos(world.wind.dir)], speed: world.wind.speed, base: world.wind.dir };

  await step('Esculpindo as ilhas', 90);
  Terrain.init(world);
  const depthTex = Terrain.depthTexture(R, 512);
  Ocean.init(R, depthTex, world.bounds);
  const scene = new Node('cena');
  scene.add(Terrain.build(R, T));
  await step('Montando o Porto Bruma', 94);
  scene.add(Port.build(R, T, world.port, Terrain));
  for (const l of Port.lights) R.lights.push(l);
  // destroço de bote na praia da Ilha das Palmeiras (ponto de interesse)
  for (const isl of world.islands) if (isl._wreck) {
    const w = M3D.ShipBuilder.build(R, J.bote), [x, y, z, rot] = isl._wreck;
    w.root.pos = [x, y + .1, z]; w.root.rot = [.18, rot, 2.5]; scene.add(w.root);
  }
  await step('Erguendo o Navio Fantasma', 97);
  const ship = new Ship(R, J.navio_fantasma, J.ships.navio_fantasma);
  scene.add(ship.root);
  const berth = world.berths[0];
  const spray = new Particles(R, T.particle_soft, 500, 'alpha');
  const smoke = new Particles(R, T.smoke, 260, 'alpha');
  const wisps = new Particles(R, T.particle_soft, 220, 'add');
  const glows = new Particles(R, T.particle_soft, 64, 'add');
  const wake = new Wake(R, 80);
  const cam = new ChaseCam();
  Hud.init(world);
  Input.init($('c'), $('joy'), $('joy').firstElementChild);

  // ------------------------------------------------------------------ configurações
  let cfg = Save.settings();
  let quality = -1;
  function applyQuality(q) {
    if (q === quality) return; quality = q;
    R.pixelRatio = Math.min(devicePixelRatio || 1, [1, 1.5, 2][q]);
    R.setShadowSize([0, 1024, 2048][q]);
    Ocean.setQuality(q);
    spray.scale = wisps.scale = 1;
  }
  function applySettings() {
    applyQuality(cfg.quality === 'auto' ? cfg.autoLevel : cfg.quality);
    M3D.Audio.vol = { master: cfg.master, sfx: cfg.sfx, amb: cfg.amb }; M3D.Audio.applyVolumes();
    Input.sens = cfg.sens; Input.invertY = cfg.invertY; show('fps', cfg.fps);
    for (const b of $('qSeg').children) b.classList.toggle('on', String(cfg.quality) === b.dataset.q);
    $('vMaster').value = cfg.master * 100; $('vSfx').value = cfg.sfx * 100; $('vAmb').value = cfg.amb * 100;
    $('cSens').value = cfg.sens * 100; $('cInv').checked = cfg.invertY; $('cFps').checked = cfg.fps;
  }
  applySettings();

  // ------------------------------------------------------------------ estado do jogo
  const G = { state: 'title', found: ['porto'], sailedOnce: false, returned: false, trail: [], anim: null, region: null, paused: false, saveT: 0, creakT: 5, lastTrail: null };
  const OBJ = [
    'Zarpe do Porto Bruma: toque em Zarpar.',
    'Navegue até a Ilha das Palmeiras, a sudoeste do porto.',
    'Encontre o Rochedo do Corvo, a leste.',
    'Volte ao Porto Bruma e atraque no píer (chegue devagar e toque em Atracar).',
    'Etapa 1 concluída! Explore à vontade. O combate chega na Etapa 2.',
  ];
  const objIndex = () => !G.sailedOnce ? 0 : !G.found.includes('palmeiras') ? 1 : !G.found.includes('corvo') ? 2 : !G.returned ? 3 : 4;
  const refreshObj = () => Hud.objective(OBJ[objIndex()]);

  function placeAtBerth() { ship.x = berth.pos[0]; ship.z = berth.pos[1]; ship.h = berth.heading; ship.v = 0; ship.w = 0; ship.setSail(0); ship.deploy = 0; }
  placeAtBerth();
  ship.pose(0, Ocean, wind, .016);
  cam.tgt = [ship.x, ship.y + 9, ship.z];

  function snapshot() {
    return { x: ship.x, z: ship.z, h: ship.h, sail: ship.sailLevel, docked: G.state === 'docked' || G.state === 'docking', found: G.found, sailedOnce: G.sailedOnce, returned: G.returned, trail: G.trail.slice(-400) };
  }
  function saveGame(manual) {
    const ok = Save.store(snapshot());
    if (manual) Hud.toast(ok ? 'Jogo salvo' : 'Não foi possível salvar neste navegador', 2.4);
    refreshContinue();
  }
  function refreshContinue() { const s = Save.load(); $('bCont').disabled = !s.state; G.saveInfo = s; }
  refreshContinue();

  // ------------------------------------------------------------------ áudio (liga no primeiro toque)
  let audioOn = false;
  async function startAudio() {
    if (audioOn) { M3D.Audio.resume(); return; }
    audioOn = true;
    await M3D.Audio.init(Assets.audio); M3D.Audio.resume();
    for (const k of ['mar_loop', 'vento_loop', 'fantasma_loop', 'porto_loop']) M3D.Audio.loop(k);
  }
  const sfx = (n, v, r) => M3D.Audio.play(n, v, r);
  document.addEventListener('pointerdown', () => { if (audioOn) M3D.Audio.resume(); });

  // ------------------------------------------------------------------ telas
  const modals = ['pause', 'settings', 'keysModal', 'credits', 'mapModal', 'portPanel'];
  let modalStack = [];
  function openModal(id) { sfx('ui_abrir', .5); modalStack.push(id); for (const m of modals) show(m, m === id); G.paused = G.state !== 'title' && id !== 'portPanel'; }
  function closeModal() {
    sfx('ui_clique', .5); modalStack.pop();
    const prev = modalStack[modalStack.length - 1];
    for (const m of modals) show(m, m === prev);
    G.paused = !!prev && prev !== 'portPanel';
    if (!prev && G.state === 'docked') openModal('portPanel');
  }
  function closeAll() { modalStack = []; for (const m of modals) show(m, false); G.paused = false; }

  function toTitle() {
    closeAll(); G.state = 'title'; show('title', true); show('hud', false); cam.mode = 'orbit';
    if (G.state !== 'sailing') { /* navio volta ao píer só no novo jogo */ }
  }
  function startGame(fromSave) {
    closeAll(); show('title', false); show('hud', true); startAudio();
    show('touchHint', matchMedia('(pointer: coarse)').matches); clearTimeout(G.hintT); G.hintT = setTimeout(() => show('touchHint', false), 15000);
    if (fromSave) {
      const s = fromSave;
      G.found = s.found.slice(); if (!G.found.includes('porto')) G.found.push('porto');
      G.sailedOnce = !!s.sailedOnce; G.returned = !!s.returned; G.trail = (s.trail || []).slice();
      if (s.docked) { placeAtBerth(); dock(true); }
      else { ship.x = s.x; ship.z = s.z; ship.h = s.h; ship.v = 0; ship.setSail(s.sail || 0); ship.deploy = ship.stats.sailLevels[ship.sailLevel]; G.state = 'sailing'; cam.mode = 'follow'; cam.yaw = ship.h + Math.PI; }
    } else {
      G.found = ['porto']; G.sailedOnce = false; G.returned = false; G.trail = [];
      placeAtBerth(); dock(true);
    }
    wake.clear(); refreshObj();
    Hud.banner('Etapa 1', 'Porto Bruma', 3.5);
  }
  function dock(instant) {
    G.state = 'docked'; ship.v = 0; ship.setSail(0); cam.mode = 'orbit';
    show('actBtn', false);
    if (!instant) {
      sfx('ancora', .8); sfx('sino', .55);
      if (G.sailedOnce && G.found.includes('palmeiras') && G.found.includes('corvo') && !G.returned) {
        G.returned = true; Hud.banner('Missão cumprida', 'Etapa 1 concluída!', 5); sfx('descoberta', .8);
      }
      saveGame(false);
    }
    refreshObj();
    $('portInfo').textContent = G.returned ? 'Bem-vindo de volta, capitão. O mar está aberto para explorar.' : 'O Navio Fantasma está atracado no píer de madeira.';
    modalStack = []; openModal('portPanel');
  }
  function undock() {
    closeAll(); G.state = 'undocking'; cam.mode = 'follow'; cam.yaw = ship.h + Math.PI; cam.yawOff = 0;
    G.anim = { t: 0, x0: ship.x, z0: ship.z };
    ship.setSail(1); sfx('velas', .8); sfx('sino', .4);
    if (!G.sailedOnce) { G.sailedOnce = true; refreshObj(); }
  }
  function startDocking() {
    G.state = 'docking'; ship.setSail(0); sfx('velas', .7);
    G.anim = { t: 0, x0: ship.x, z0: ship.z, h0: ship.h, v0: ship.v };
    show('actBtn', false);
  }

  // ------------------------------------------------------------------ botões
  const click = (id, fn) => $(id).addEventListener('click', e => { e.stopPropagation(); sfx('ui_clique', .6); fn(); });
  click('bNew', () => {
    if (G.saveInfo && G.saveInfo.invalid) Save.backupInvalid();
    startGame(null); saveGame(false);
  });
  click('bCont', () => { const s = Save.load(); if (s.state) startGame(s.state); });
  click('bCfg1', () => openModal('settings'));
  click('bKeys1', () => openModal('keysModal'));
  click('bCred', () => openModal('credits'));
  click('menuBtn', () => openModal('pause'));
  click('pCont', () => closeModal());
  click('pSave', () => saveGame(true));
  click('pMap', () => openMap());
  click('pCfg', () => openModal('settings'));
  click('pKeys', () => openModal('keysModal'));
  click('pMenu', () => { saveGame(false); toTitle(); });
  click('portSail', () => undock());
  click('portSave', () => saveGame(true));
  click('portMap', () => openMap());
  click('portMenu', () => openModal('pause'));
  click('sClose', () => closeModal());
  click('kClose', () => closeModal());
  click('cClose', () => closeModal());
  click('mClose', () => closeModal());
  click('mini', () => openMap());
  click('actBtn', () => interact());
  click('sailUpBtn', () => changeSail(1));
  click('sailDownBtn', () => changeSail(-1));
  for (const b of $('qSeg').children) b.addEventListener('click', () => {
    sfx('ui_clique', .6); cfg.quality = b.dataset.q === 'auto' ? 'auto' : +b.dataset.q; Save.saveSettings(cfg); applySettings();
  });
  const slider = (id, key, div) => $(id).addEventListener('input', e => { cfg[key] = e.target.value / div; Save.saveSettings(cfg); applySettings(); });
  slider('vMaster', 'master', 100); slider('vSfx', 'sfx', 100); slider('vAmb', 'amb', 100); slider('cSens', 'sens', 100);
  $('cInv').addEventListener('change', e => { cfg.invertY = e.target.checked; Save.saveSettings(cfg); applySettings(); });
  $('cFps').addEventListener('change', e => { cfg.fps = e.target.checked; Save.saveSettings(cfg); applySettings(); });
  if (Save.load().invalid) $('bCont').title = 'O jogo salvo está danificado. Uma cópia será guardada ao começar um novo jogo.';

  function openMap() { Hud.drawBig({ x: ship.x, z: ship.z, heading: ship.h, found: G.found, trail: G.trail }); openModal('mapModal'); }
  function changeSail(d) {
    if (G.state !== 'sailing') return;
    const before = ship.sailLevel; ship.setSail(ship.sailLevel + d);
    if (ship.sailLevel !== before) sfx('velas', .7, d > 0 ? 1 : .85);
  }
  function nearBerth() { return Math.hypot(ship.x - berth.pos[0], ship.z - berth.pos[1]) < berth.radius; }
  function interact() {
    if (G.state === 'sailing' && nearBerth()) {
      if (Math.abs(ship.v) > 3.5) Hud.toast('Reduza a velocidade para atracar (recolha as velas)', 2.6); else startDocking();
    } else if (G.state === 'docked') undock();
  }

  // ------------------------------------------------------------------ mundo do navio (colisão)
  let limitT = 0;
  const shipWorld = {
    colliders: Port.colliders, limit: world.bounds.limit,
    onBump: imp => { sfx(['rangido_1', 'rangido_2', 'rangido_3'][Math.floor(Math.random() * 3)], Math.min(1, .4 + imp * .1), .8); Hud.toast('O casco raspou!', 1.6); burst(imp); },
    onLimit: () => { if (limitT <= 0) { Hud.toast('Além daqui é mar desconhecido. Volte!', 2.6); limitT = 4; } },
  };
  function burst(imp) {
    const b = ship.worldPoint([0, 0, 13]);
    for (let k = 0; k < 30; k++) spray.emit({ pos: [b[0] + (Math.random() - .5) * 4, b[1], b[2] + (Math.random() - .5) * 4], vel: [(Math.random() - .5) * 8, 4 + Math.random() * 5, (Math.random() - .5) * 8], life: 1.1, size: 1.2, size1: 2.4, color: [.9, .96, .95], alpha: .8, gravity: 9.8 });
  }

  // ------------------------------------------------------------------ laço principal
  let last = performance.now(), fpsAcc = 0, fpsN = 0, fpsShow = 0, autoCool = 6, autoFail = 3, autoGood = 0;
  const sailNames = 3;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!G.paused) env.time += dt;
    const t = env.time;
    // entradas
    for (const e of Input.take()) {
      if (e === 'pause') { if (G.state === 'title') continue; if (modalStack.length && modalStack[modalStack.length - 1] !== 'portPanel') closeModal(); else openModal('pause'); }
      else if (G.paused) continue;
      else if (e === 'sailUp') changeSail(1);
      else if (e === 'sailDown') changeSail(-1);
      else if (e === 'interact') interact();
      else if (e === 'map' && G.state !== 'title') openMap();
    }
    const camIn = Input.takeCam(); camIn[0] += Input.camKeys() * dt * 220;
    // vento muda devagar
    const wa = wind.base + Math.sin(t * .013) * world.wind.drift + Math.sin(t * .041) * world.wind.drift * .4;
    wind.dir = [Math.sin(wa), Math.cos(wa)]; wind.speed = world.wind.speed * (.9 + .1 * Math.sin(t * .07));

    if (!G.paused) {
      if (G.state === 'sailing') {
        ship.step(dt, t, Input.rudder(), wind, shipWorld);
      } else if (G.state === 'undocking') {
        const a = G.anim; a.t += dt; const k = U.smooth(0, 3, a.t);
        ship.x = a.x0 + Math.sin(ship.h) * 16 * k; ship.z = a.z0 + Math.cos(ship.h) * 16 * k; ship.v = 5 * k;
        ship.deploy = U.damp(ship.deploy, .55, .9, dt); ship.rudder = U.damp(ship.rudder, 0, 3, dt);
        ship.rb = U.wrapAngle(Math.atan2(wind.dir[0], wind.dir[1]) - ship.h); ship.eff = ship.windEff(Math.abs(ship.rb) * 57.3);
        if (a.t >= 3) { G.state = 'sailing'; Hud.toast('Use A/D ou o joystick para o leme · W/S para as velas', 4); }
      } else if (G.state === 'docking') {
        const a = G.anim; a.t += dt; const k = U.smooth(0, 3.2, a.t);
        ship.x = U.lerp(a.x0, berth.pos[0], k); ship.z = U.lerp(a.z0, berth.pos[1], k); ship.h = a.h0 + U.wrapAngle(berth.heading - a.h0) * k;
        ship.v = a.v0 * (1 - k); ship.deploy = U.damp(ship.deploy, 0, 1.2, dt); ship.rudder = U.damp(ship.rudder, 0, 3, dt);
        if (a.t >= 3.2) dock(false);
      } else if (G.state === 'docked' || G.state === 'title') {
        ship.v = 0; ship.deploy = U.damp(ship.deploy, 0, 1, dt);
        ship.rb = U.wrapAngle(Math.atan2(wind.dir[0], wind.dir[1]) - ship.h);
      }
    }
    ship.pose(t, Ocean, wind, dt);
    Port.update(t, dt, Ocean, wind.dir);
    cam.update(dt, ship, G.paused ? [0, 0, 0] : camIn, Ocean, t, innerWidth / Math.max(1, innerHeight));

    // regiões e descobertas
    if (G.state === 'sailing' || G.state === 'docked') {
      let reg = null;
      for (const r of world.regions) if (Math.hypot(ship.x - r.pos[0], ship.z - r.pos[1]) < r.radius) reg = r;
      if (reg && !G.found.includes(reg.id)) {
        G.found.push(reg.id); Hud.banner('Descoberto', reg.name, 4.5); sfx('descoberta', .8); refreshObj(); saveGame(false);
      }
      if (reg && reg !== G.region && reg.id === 'porto' && G.state === 'sailing') sfx('sino', .35);
      G.region = reg;
      if (!G.lastTrail || Math.hypot(ship.x - G.lastTrail[0], ship.z - G.lastTrail[1]) > 35) { G.lastTrail = [ship.x, ship.z]; G.trail.push([Math.round(ship.x), Math.round(ship.z)]); if (G.trail.length > 600) G.trail.shift(); }
    }
    if (G.state === 'sailing') {
      const can = nearBerth();
      show('actBtn', can); if (can) $('actBtn').textContent = 'Atracar (F)';
      G.saveT += dt; if (G.saveT > 45) { G.saveT = 0; saveGame(false); }
    }
    limitT -= dt;

    // efeitos
    const fx = Math.sin(ship.h), fz = Math.cos(ship.h), rx = Math.cos(ship.h), rz = -Math.sin(ship.h);
    wake.update(dt, t, ship.x, ship.z, ship.h, ship.v, 12.5, 1.8, Ocean);
    if (!G.paused) {
      const sp = Math.abs(ship.v);
      if (sp > 1.5) {
        const n = Math.random() < sp * .09 * (quality + 1) ? 2 : 0;
        for (let k = 0; k < n; k++) {
          const s = Math.random() < .5 ? -1 : 1, bx = ship.x + fx * 12.8 + rx * s * 1.6, bz = ship.z + fz * 12.8 + rz * s * 1.6;
          spray.emit({ pos: [bx, Ocean.heightAt(bx, bz, t) + .3, bz], vel: [rx * s * (2 + Math.random() * 3) + fx * sp * .5, 2.5 + Math.random() * 3 * (sp / 9), rz * s * (2 + Math.random() * 3) + fz * sp * .5], life: .9 + Math.random() * .4, size: .9, size1: 2.2, color: [.92, .97, .96], alpha: .75, gravity: 9.8 });
        }
      }
      if (Math.random() < dt * (6 + quality * 5)) {
        const p = ship.worldPoint([(Math.random() - .5) * 8, 2 + Math.random() * 18, (Math.random() - .5) * 24]);
        wisps.emit({ pos: p, vel: [(Math.random() - .5) * .6 + wind.dir[0] * .8, .5 + Math.random() * .6, (Math.random() - .5) * .6 + wind.dir[1] * .8], life: 2.4, size: .5, size1: 1.7, color: [.35, 1, .62], alpha: .5, fadeIn: .3 });
      }
      for (const s of Port.smoke) if (Math.random() < dt * 2.2) smoke.emit({ pos: [s[0] + (Math.random() - .5) * .4, s[1], s[2] + (Math.random() - .5) * .4], vel: [wind.dir[0] * 1.6, 1.6 + Math.random() * .6, wind.dir[1] * 1.6], life: 6, size: 1.6, size1: 6.5, color: [.62, .6, .6], alpha: .32, drag: .1, fadeIn: .15 });
      spray.update(dt); smoke.update(dt); wisps.update(dt);
    }
    const gl = [];
    for (const l of Port.lights) gl.push({ pos: l.pos, color: [1, .75, .45], alpha: .55, size: l.radius > 40 ? 9 : 2.4 });
    for (const l of ship.lights) gl.push({ pos: l.pos, color: [.4, 1, .65], alpha: .6, size: 2.2 });
    glows.setStatic(gl);

    // áudio
    if (audioOn && M3D.Audio.ready) {
      const A = M3D.Audio, sea = G.state === 'title' ? .45 : .6;
      A.setLoop('mar_loop', sea);
      A.setLoop('vento_loop', .12 + ship.deploy * ship.eff * .5 + Math.abs(ship.v) * .02);
      A.setLoop('fantasma_loop', .22);
      A.setLoop('porto_loop', U.clamp(1 - Math.hypot(ship.x, ship.z + 60) / 260, 0, 1) * .55);
      G.creakT -= dt;
      if (G.creakT <= 0 && G.state !== 'title') { G.creakT = 3 + Math.random() * 6 - Math.min(3, Math.abs(ship.w) * 8); sfx(['rangido_1', 'rangido_2', 'rangido_3'][Math.floor(Math.random() * 3)], .18 + Math.abs(ship.w) * .8, .9 + Math.random() * .2); }
    }

    // render
    env.shadowFocus = [cam.tgt[0], 0, cam.tgt[2]]; env.shadowSize = Math.max(55, cam.dist * 1.1);
    const H = R.canvas.height;
    R.render(scene, cam, env, {
      opaque: [F => {
        Ocean.draw(F, cam, env, [ship.x, ship.y, ship.z], .35);
        if (ship.parts.rigging) {
          const p = R.program('line'); R.gl.useProgram(p.p); R.globals(p, F);
          R.set(p, 'uModel', ship.root.world); R.set(p, 'uColor', [.16, .13, .1]); R.draw(ship.parts.rigging);
        }
      }],
      transparent: [F => { wake.draw(F, env); smoke.draw(F, H, cam.proj); spray.draw(F, H, cam.proj); wisps.draw(F, H, cam.proj); glows.draw(F, H, cam.proj); }],
    });

    // HUD
    if (G.state !== 'title') Hud.update({ dt, speed: ship.v, sailLevel: ship.sailLevel, windRel: ship.rb, heading: ship.h, region: G.region && G.region.name, x: ship.x, z: ship.z, found: G.found });
    // quadros por segundo e qualidade automática
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 2.5) {
      const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
      $('fps').textContent = fps.toFixed(0) + ' qps · ' + ['Baixa', 'Média', 'Alta'][quality] + ' · ' + R.stats.draws + ' desenhos';
      if (cfg.quality === 'auto' && G.state === 'sailing' && !G.paused) {
        autoCool -= 2.5;
        if (autoCool <= 0) {
          if (fps < 38 && quality > 0) { autoFail = quality; cfg.autoLevel = quality - 1; autoCool = 5; autoGood = 0; Save.saveSettings(cfg); applySettings(); Hud.toast('Qualidade ajustada para ' + ['Baixa', 'Média', 'Alta'][quality] + ' para rodar melhor', 3); }
          else if (fps > 56 && quality + 1 < autoFail) { if (++autoGood >= 2) { cfg.autoLevel = quality + 1; autoGood = 0; autoCool = 5; Save.saveSettings(cfg); applySettings(); } }
          else autoGood = 0;
        }
      }
    }
    window.__frames = (window.__frames || 0) + 1;
  }

  // ------------------------------------------------------------------ app instalável (PWA)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* sem service worker o jogo funciona, só não fica offline */ });
  }
  let installEvt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; show('bInstall', true); });
  addEventListener('appinstalled', () => { installEvt = null; show('bInstall', false); Hud.toast('Jogo instalado!', 3); });
  click('bInstall', async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { } installEvt = null; show('bInstall', false); });
  // no celular: tela cheia e deitado ao começar (quando aberto pelo navegador, não instalado)
  function goFullscreen() {
    if (!matchMedia('(pointer: coarse)').matches || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) return;
    const el = document.documentElement;
    const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : null;
    if (p && p.then) p.then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { });
  }
  for (const id of ['bNew', 'bCont']) $(id).addEventListener('click', goFullscreen);

  // ------------------------------------------------------------------ pronto
  await step('Pronto', 100);
  show('loading', false);
  toTitle();
  // atalhos para os testes automáticos (não aparecem para o jogador)
  window.__game = { G, ship, cam, wake, startGame, undock, changeSail, interact, Hud, wind, openMap, closeAll, applyQuality: q => { cfg.quality = q; applySettings(); } };
  requestAnimationFrame(frame);
  window.__done = 'ok';
})(window.M3D);
