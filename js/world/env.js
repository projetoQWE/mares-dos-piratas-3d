// Ambiente: luz de fim de tarde (sol baixo e quente), céu, névoa e vento.
(function (M3D) {
  'use strict';
  const { V } = M3D;
  const Env = {
    create() {
      const sunDir = V.norm([-0.62, 0.30, -0.72]);
      return {
        sunDir,
        sunCol: [1.25, 0.92, 0.66],
        skyAmb: [0.42, 0.52, 0.66],
        gndAmb: [0.22, 0.2, 0.2],
        zenith: [0.16, 0.30, 0.52],
        horizon: [0.62, 0.66, 0.72],
        horizonSun: [1.0, 0.72, 0.5],
        fogNear: 260, fogFar: 1150,
        time: 0, noiseTex: null,
        shadowFocus: [0, 0, 0], shadowSize: 70,
      };
    },
  };
  M3D.Env = Env;
})(window.M3D);
