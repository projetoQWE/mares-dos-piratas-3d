// Carregador de assets com progresso real (bytes e arquivos).
(function (M3D) {
  'use strict';
  const Assets = {
    base: '', tex: {}, img: {}, json: {}, audio: {},
    async loadAll(manifest, onProgress) {
      const jobs = [];
      let done = 0; const total = manifest.textures.length + manifest.json.length + manifest.audio.length;
      const tick = (name) => { done++; onProgress && onProgress(done / total, name); };
      for (const name of manifest.textures) jobs.push(new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => { Assets.img[name] = im; tick(name); res(); };
        im.onerror = () => rej(new Error('Textura não carregou: ' + name));
        im.src = Assets.base + 'assets/textures/' + name + '.png';
      }));
      for (const path of manifest.json) jobs.push(fetch(path).then(r => {
        if (!r.ok) throw new Error('Arquivo não carregou: ' + path);
        return r.json();
      }).then(j => { Assets.json[path.split('/').pop().replace('.json', '')] = j; tick(path); }));
      for (const name of manifest.audio) jobs.push(fetch(Assets.base + 'assets/audio/' + name + '.wav').then(r => {
        if (!r.ok) throw new Error('Som não carregou: ' + name);
        return r.arrayBuffer();
      }).then(b => { Assets.audio[name] = b; tick(name); }));
      await Promise.all(jobs);
    },
    uploadTextures(R, opts) {
      for (const k in Assets.img) Assets.tex[k] = R.texture(Assets.img[k], (opts && opts[k]) || {});
    },
  };
  M3D.Assets = Assets;
})(window.M3D);
