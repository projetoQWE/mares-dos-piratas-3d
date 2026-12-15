// Renderizador WebGL2: programas, malhas, texturas, cena (nós), sombras e passes de desenho.
(function (M3D) {
  'use strict';
  const { Mat, V, U } = M3D;

  class Node {
    constructor(name) {
      this.name = name || ''; this.pos = [0, 0, 0]; this.rot = [0, 0, 0]; this.scl = [1, 1, 1];
      this.children = []; this.parent = null; this.visible = true;
      this.local = Mat.ident(); this.world = Mat.ident(); this.mesh = null; this.mat = null; this.uni = null;
      this.matrixAuto = true;
    }
    add(c) { c.parent = this; this.children.push(c); return c; }
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parent = null; }
    update(parentWorld) {
      if (this.matrixAuto) Mat.trs(this.pos, this.rot, this.scl, this.local);
      if (parentWorld) Mat.mul(parentWorld, this.local, this.world); else this.world.set(this.local);
      for (const c of this.children) c.update(this.world);
    }
    traverse(fn) { if (!this.visible) return; fn(this); for (const c of this.children) c.traverse(fn); }
  }

  // material = conjunto de valores de uniform + estado de desenho
  function material(o) {
    return Object.assign({
      prog: 'std', defines: '', tex: null, color: [1, 1, 1], emis: [0, 0, 0], emisTex: 0, spec: .15, shin: 24,
      alphaTest: 0, transl: 0, opacity: 1, uvScale: [1, 1], blend: null, cull: true, depthWrite: true,
      castShadow: true, extra: null, order: 0,
    }, o);
  }

  class Renderer {
    constructor(canvas) {
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
      if (!gl) throw new Error('WebGL2 indisponível');
      this.gl = gl; this.canvas = canvas; this.progs = {}; this.lights = []; this.pixelRatio = 1;
      this.stats = { draws: 0, tris: 0 };
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      this.white = this.texFromData(new Uint8Array([255, 255, 255, 255]), 1, 1);
      this.shadow = { size: 0, fbo: null, tex: null, on: false, mat: Mat.ident() };
      this.setShadowSize(0);
      this.emptyVAO = gl.createVertexArray();
    }

    // ---------------------------------------------------------------- programas
    program(name, defines) {
      const key = name + '|' + (defines || '');
      if (this.progs[key]) return this.progs[key];
      const gl = this.gl, [vsS, fsS] = M3D.Shaders[name];
      const defs = (defines || '').split(' ').filter(Boolean).map(d => '#define ' + d + '\n').join('');
      const inject = s => s.replace('#version 300 es\n', '#version 300 es\n' + defs);
      const sh = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(key + ': ' + gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, inject(vsS))); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, inject(fsS)));
      gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aNrm'); gl.bindAttribLocation(p, 2, 'aUv'); gl.bindAttribLocation(p, 3, 'aCol');
      gl.bindAttribLocation(p, 4, 'aSize');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(key + ': ' + gl.getProgramInfoLog(p));
      const uni = {}; let unit = 0;
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i), nm = info.name.replace('[0]', '');
        const u = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size };
        if (info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_SHADOW) u.unit = unit++;
        uni[nm] = u;
      }
      const prog = { p, uni, key };
      this.progs[key] = prog;
      return prog;
    }

    set(prog, name, v) {
      const u = prog.uni[name]; if (!u || v === undefined) return;
      const gl = this.gl, t = u.type;
      if (v === null && t !== gl.SAMPLER_2D) return;
      if (t === gl.FLOAT) u.size > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v);
      else if (t === gl.FLOAT_VEC2) gl.uniform2fv(u.loc, v);
      else if (t === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, v);
      else if (t === gl.FLOAT_VEC4) gl.uniform4fv(u.loc, v);
      else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.loc, false, v);
      else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.loc, false, v);
      else if (t === gl.INT || t === gl.BOOL) gl.uniform1i(u.loc, v);
      else if (t === gl.SAMPLER_2D || t === gl.SAMPLER_2D_SHADOW) {
        gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v || this.white); gl.uniform1i(u.loc, u.unit);
      }
    }

    // ---------------------------------------------------------------- malhas
    mesh(g, opts) {
      const gl = this.gl; opts = opts || {};
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const buf = (loc, data, size, dyn) => {
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); return b;
      };
      const m = { vao, mode: opts.mode === undefined ? gl.TRIANGLES : opts.mode, bufs: {} };
      m.bufs.p = buf(0, g.p, 3, opts.dynamic);
      if (g.n && g.n.length) m.bufs.n = buf(1, g.n, 3, opts.dynamic); else { gl.disableVertexAttribArray(1); gl.vertexAttrib3f(1, 0, 1, 0); }
      if (g.uv && g.uv.length) m.bufs.uv = buf(2, g.uv, 2, opts.dynamic); else { gl.disableVertexAttribArray(2); gl.vertexAttrib2f(2, 0, 0); }
      if (g.c && g.c.length) m.bufs.c = buf(3, g.c, g.c.length / (g.p.length / 3) === 4 ? 4 : 3, opts.dynamic);
      else { gl.disableVertexAttribArray(3); gl.vertexAttrib4f(3, 1, 1, 1, 1); }
      if (g.s && g.s.length) m.bufs.s = buf(4, g.s, 1, opts.dynamic); else { gl.disableVertexAttribArray(4); gl.vertexAttrib1f(4, 1); }
      if (g.i && g.i.length) {
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        const big = g.p.length / 3 > 65535;
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(g.i) : new Uint16Array(g.i), gl.STATIC_DRAW);
        m.count = g.i.length; m.itype = big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; m.ib = ib;
      } else m.count = g.p.length / 3;
      gl.bindVertexArray(null);
      // esfera envolvente para descartar o que está fora da câmera
      let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let k = 0; k < g.p.length; k += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], g.p[k + a]); mx[a] = Math.max(mx[a], g.p[k + a]); }
      m.center = V.mul(V.add(mn, mx), .5); m.radius = V.len(V.sub(mx, mn)) / 2 + (opts.pad || 0);
      if (opts.noCull) m.radius = 1e9;
      return m;
    }
    updateBuffer(m, key, data, count) {
      const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, m.bufs[key]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      if (count !== undefined) m.count = count;
    }

    // ---------------------------------------------------------------- texturas
    texFromData(data, w, h) {
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    }
    texture(img, o) {
      const gl = this.gl, t = gl.createTexture(); o = o || {};
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      const wrap = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an && !o.noAniso) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    }
    // textura de dados de 1 canal (altura do fundo do mar)
    textureR8(data, w, h) {
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    // ---------------------------------------------------------------- sombra
    setShadowSize(size) {
      const gl = this.gl, s = this.shadow;
      if (s.tex) gl.deleteTexture(s.tex); if (s.fbo) gl.deleteFramebuffer(s.fbo);
      const real = size || 1;
      s.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, real, real, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      s.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, s.tex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      s.size = size; s.on = size > 0;
      if (!s.on) {
        // textura de 1 px com profundidade 1 (nada fica na sombra)
        gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo); gl.viewport(0, 0, 1, 1); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
    }

    resize() {
      const c = this.canvas, pr = this.pixelRatio;
      const w = Math.max(1, Math.round(c.clientWidth * pr)), h = Math.max(1, Math.round(c.clientHeight * pr));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      return [w, h];
    }

    // ---------------------------------------------------------------- uniformes globais por programa
    globals(prog, F) {
      for (const k in F.g) this.set(prog, k, F.g[k]);
      this.set(prog, 'uVP', F.vp);
      this.set(prog, 'uShadow', this.shadow.tex);
    }

    // ---------------------------------------------------------------- desenho
    render(scene, cam, env, extras) {
      const gl = this.gl; const [W, H] = this.resize();
      scene.update(null);
      const vp = Mat.mul(cam.proj, cam.view);
      const planes = frustumPlanes(vp);
      const items = [];
      scene.traverse(n => {
        if (!n.mesh || !n.mat) return;
        const m = n.mesh, c = Mat.xfPoint(n.world, m.center);
        const sc = Math.max(Math.hypot(n.world[0], n.world[1], n.world[2]), Math.hypot(n.world[4], n.world[5], n.world[6]), Math.hypot(n.world[8], n.world[9], n.world[10]));
        items.push({ n, c, r: m.radius * sc, vis: sphereIn(planes, c, m.radius * sc) });
      });

      // luzes pontuais: as 8 mais perto da câmera
      const L = this.lights.filter(l => l.on !== false).map(l => ({ l, d: V.dist(l.pos, cam.pos) })).sort((a, b) => a.d - b.d).slice(0, 8);
      const PL = new Float32Array(32), PLc = new Float32Array(24);
      L.forEach((o, i) => { PL.set([o.l.pos[0], o.l.pos[1], o.l.pos[2], o.l.radius], i * 4); PLc.set(o.l.color.map(c => c * o.l.intensity), i * 3); });

      const s = this.shadow;
      // ------------------------------------------------ passe de sombra
      if (s.on) {
        const f = env.shadowFocus, half = env.shadowSize;
        const sd = env.sunDir, eye = [f[0] + sd[0] * 300, f[1] + sd[1] * 300, f[2] + sd[2] * 300];
        const lv = Mat.lookAt(eye, f, [0, 1, 0]);
        const lp = Mat.ortho(-half, half, -half, half, 10, 700);
        const lvp = Mat.mul(lp, lv);
        // estabiliza (evita tremer): arredonda ao tamanho do texel
        const o = Mat.xfPoint(lvp, [0, 0, 0]), tx = 2 / s.size;
        lvp[12] -= o[0] - Math.round(o[0] / tx) * tx; lvp[13] -= o[1] - Math.round(o[1] / tx) * tx;
        s.mat = lvp;
        const lplanes = frustumPlanes(lvp);
        gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo); gl.viewport(0, 0, s.size, s.size);
        gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(true); gl.colorMask(false, false, false, false);
        gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
        const dp = this.program('depth'); gl.useProgram(dp.p); this.set(dp, 'uVP', lvp);
        for (const it of items) {
          const mt = it.n.mat; if (!mt.castShadow || mt.blend || mt.prog !== 'std') continue;
          if (!sphereIn(lplanes, it.c, it.r)) continue;
          mt.cull ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE);
          this.set(dp, 'uModel', it.n.world); this.set(dp, 'uAlphaTest', mt.alphaTest); this.set(dp, 'uTex', mt.tex); this.set(dp, 'uUvScale', mt.uvScale);
          this.draw(it.n.mesh);
        }
        gl.colorMask(true, true, true, true);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      gl.viewport(0, 0, W, H);
      gl.clearColor(env.horizon[0], env.horizon[1], env.horizon[2], 1); gl.clearDepth(1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.stats.draws = 0;

      const F = {
        vp, g: {
          uCam: cam.pos, uSunDir: env.sunDir, uSunCol: env.sunCol, uSkyAmb: env.skyAmb, uGndAmb: env.gndAmb,
          uZenith: env.zenith, uHorizon: env.horizon, uHorizonSun: env.horizonSun, uFogNear: env.fogNear, uFogFar: env.fogFar,
          uTime: env.time, uShadowMat: s.mat, uShadowOn: s.on ? 1 : 0, uShadowTexel: 1 / Math.max(1, s.size) * 1.2,
          uPL: PL, uPLc: PLc, uPLn: L.length,
        },
      };

      // ------------------------------------------------ céu
      gl.depthMask(false); gl.disable(gl.CULL_FACE);
      const sp = this.program('sky'); gl.useProgram(sp.p); this.globals(sp, F);
      this.set(sp, 'uInvVP', Mat.invert(vp)); this.set(sp, 'uNoise', env.noiseTex);
      gl.bindVertexArray(this.emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true);

      // ------------------------------------------------ opacos (agrupados por programa)
      const opaque = items.filter(it => it.vis && !it.n.mat.blend).sort((a, b) => (a.n.mat.order - b.n.mat.order) || (a.n.mat.prog + a.n.mat.defines).localeCompare(b.n.mat.prog + b.n.mat.defines));
      let cur = null;
      for (const it of opaque) {
        const mt = it.n.mat;
        const prog = this.program(mt.prog, mt.defines);
        if (prog !== cur) { gl.useProgram(prog.p); this.globals(prog, F); cur = prog; }
        this.drawItem(prog, it.n, mt);
      }
      // ------------------------------------------------ extras opacos (oceano, linhas)
      if (extras && extras.opaque) for (const fn of extras.opaque) { fn(F); cur = null; }

      // ------------------------------------------------ transparentes (de trás para frente)
      const transp = items.filter(it => it.vis && it.n.mat.blend).sort((a, b) => V.dist(b.c, cam.pos) - V.dist(a.c, cam.pos));
      gl.enable(gl.BLEND); gl.depthMask(false);
      for (const it of transp) {
        const mt = it.n.mat; const prog = this.program(mt.prog, mt.defines);
        if (prog !== cur) { gl.useProgram(prog.p); this.globals(prog, F); cur = prog; }
        mt.blend === 'add' ? gl.blendFunc(gl.SRC_ALPHA, gl.ONE) : gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this.drawItem(prog, it.n, mt);
      }
      if (extras && extras.transparent) for (const fn of extras.transparent) fn(F);
      gl.depthMask(true); gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      return F;
    }

    drawItem(prog, n, mt) {
      const gl = this.gl;
      mt.cull ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE);
      gl.depthMask(mt.blend ? false : mt.depthWrite);
      this.set(prog, 'uModel', n.world);
      this.set(prog, 'uNormalM', Mat.normal3(n.world));
      this.set(prog, 'uTex', mt.tex); this.set(prog, 'uHasTex', mt.tex ? 1 : 0); this.set(prog, 'uUvScale', mt.uvScale);
      this.set(prog, 'uColor', mt.color); this.set(prog, 'uEmis', mt.emis); this.set(prog, 'uEmisTex', mt.emisTex);
      this.set(prog, 'uSpec', mt.spec); this.set(prog, 'uShin', mt.shin); this.set(prog, 'uAlphaTest', mt.alphaTest);
      this.set(prog, 'uTransl', mt.transl); this.set(prog, 'uOpacity', mt.opacity);
      if (mt.extra) for (const k in mt.extra) this.set(prog, k, mt.extra[k]);
      if (n.uni) for (const k in n.uni) this.set(prog, k, n.uni[k]);
      this.draw(n.mesh);
    }

    draw(m) {
      const gl = this.gl; gl.bindVertexArray(m.vao);
      if (m.ib) gl.drawElements(m.mode, m.count, m.itype, 0); else gl.drawArrays(m.mode, 0, m.count);
      this.stats.draws++;
    }
  }

  function frustumPlanes(m) {
    const p = [];
    const r = (a, b, c, d) => { const l = Math.hypot(a, b, c); p.push([a / l, b / l, c / l, d / l]); };
    r(m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]);
    r(m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]);
    r(m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]);
    r(m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]);
    r(m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14]);
    r(m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]);
    return p;
  }
  function sphereIn(planes, c, r) {
    for (const p of planes) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false;
    return true;
  }

  M3D.Node = Node; M3D.material = material; M3D.Renderer = Renderer; M3D.frustumPlanes = frustumPlanes; M3D.sphereIn = sphereIn;
})(window.M3D);
