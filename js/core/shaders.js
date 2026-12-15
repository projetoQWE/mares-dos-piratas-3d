// Shaders GLSL (WebGL2). Os trechos comuns (céu, névoa, sombra, luzes) ficam em COMMON.
(function (M3D) {
  'use strict';

  const COMMON = `
uniform vec3 uCam;
uniform vec3 uSunDir, uSunCol, uSkyAmb, uGndAmb, uZenith, uHorizon, uHorizonSun;
uniform float uFogNear, uFogFar, uTime;
uniform highp sampler2DShadow uShadow;
uniform mat4 uShadowMat;
uniform float uShadowOn, uShadowTexel;
uniform vec4 uPL[8];
uniform vec3 uPLc[8];
uniform int uPLn;

vec3 skyColor(vec3 d){
  float y=max(d.y,0.);
  vec3 sd=normalize(vec3(uSunDir.x,0.,uSunDir.z));
  float s=max(dot(normalize(vec3(d.x,0.,d.z)+vec3(1e-5)),sd),0.);
  vec3 hor=mix(uHorizon,uHorizonSun,pow(s,3.));
  vec3 c=mix(hor,uZenith,pow(y,.5));
  float sun=max(dot(normalize(d),uSunDir),0.);
  c+=uSunCol*(pow(sun,6.)*.18+pow(sun,48.)*.35);
  return c;
}
vec3 applyFog(vec3 c,vec3 wp){
  vec3 d=wp-uCam;float dist=length(d);
  float f=smoothstep(uFogNear,uFogFar,dist);
  return mix(c,skyColor(normalize(vec3(d.x,max(d.y,0.)*.25+.01,d.z))),f);
}
float shadowAt(vec3 wp,vec3 N){
  if(uShadowOn<.5)return 1.;
  vec4 sp=uShadowMat*vec4(wp+N*.12,1.);
  vec3 c=sp.xyz/sp.w*.5+.5;
  if(c.x<.001||c.x>.999||c.y<.001||c.y>.999||c.z>1.)return 1.;
  float t=uShadowTexel,z=c.z-.0012,s=0.;
  s+=texture(uShadow,vec3(c.xy+vec2(-t,-t),z));
  s+=texture(uShadow,vec3(c.xy+vec2(t,-t),z));
  s+=texture(uShadow,vec3(c.xy+vec2(-t,t),z));
  s+=texture(uShadow,vec3(c.xy+vec2(t,t),z));
  return s*.25;
}
vec3 pointLights(vec3 base,vec3 wp,vec3 N){
  vec3 c=vec3(0.);
  for(int i=0;i<8;i++){
    if(i>=uPLn)break;
    vec3 d=uPL[i].xyz-wp;float dl=length(d)+1e-4;
    float a=max(0.,1.-dl/uPL[i].w);a*=a;
    c+=base*uPLc[i]*a*(max(dot(N,d/dl),0.)*.75+.25);
  }
  return c;
}
`;

  // ------------------------------------------------------------ padrão (madeira, pedra, velas, bandeiras, terreno)
  const STD_VS = `#version 300 es
precision highp float;
in vec3 aPos;in vec3 aNrm;in vec2 aUv;in vec3 aCol;
uniform mat4 uModel,uVP;uniform mat3 uNormalM;uniform float uTime;
#ifdef SAIL
uniform vec4 uSail;   // x enchimento (sinal = lado), y recolhida 0..1, z largura, w altura (negativa = não remapear y)
uniform vec2 uSailFl; // x tremulação, y fase
#endif
#ifdef FLAG
uniform vec3 uFlag;   // x largura, y altura, z força do vento
#endif
out vec3 vWP;out vec3 vN;out vec2 vUv;out vec3 vCol;
void main(){
  vec3 p=aPos,n=aNrm;
#ifdef SAIL
  float u=aUv.x,v=aUv.y,W=uSail.z,H=abs(uSail.w),furl=uSail.y;
  float A=uSail.x*(1.-furl)*H*.15;
  float cu=1.-(2.*u-1.)*(2.*u-1.);
  float sv=.35+.65*sin(v*2.67+.25);
  float fl=uSailFl.x*sin(uTime*6.5+v*5.+u*3.+uSailFl.y)*(.3+.7*v)*cu;
  float d=A*cu*sv+fl*.35;
  if(uSail.w>0.)p.y=-v*H*(1.-furl*.9);
  p.z+=d;
  float ddu=A*(-4.*(2.*u-1.))*sv,ddv=A*cu*(.65*cos(v*2.67+.25)*2.67);
  n=normalize(vec3(-ddu/W,ddv/H,1.));
#endif
#ifdef FLAG
  float u=aUv.x;
  float ph=u*8.-uTime*7.5;
  float amp=.22*uFlag.y*uFlag.z;
  p.z+=sin(ph)*u*amp;
  p.y-=u*u*.12*uFlag.y*(1.-uFlag.z);
  n=normalize(vec3(-(cos(ph)*8.*u+sin(ph))*amp/uFlag.x,0.,1.));
#endif
  vec4 w=uModel*vec4(p,1.);
  vWP=w.xyz;vN=normalize(uNormalM*n);vUv=aUv;vCol=aCol;
  gl_Position=uVP*w;
}`;

  const STD_FS = `#version 300 es
precision highp float;
${COMMON}
in vec3 vWP;in vec3 vN;in vec2 vUv;in vec3 vCol;
uniform sampler2D uTex;uniform float uHasTex;uniform vec2 uUvScale;
uniform vec3 uColor,uEmis;uniform float uEmisTex,uSpec,uShin,uAlphaTest,uTransl,uOpacity;
#ifdef TERRAIN
uniform sampler2D uTexSand,uTexGrass,uTexRock;
#endif
out vec4 o;
void main(){
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
  vec4 tx=uHasTex>.5?texture(uTex,vUv*uUvScale):vec4(1.);
#ifdef TERRAIN
  vec2 wuv=vWP.xz*.11;
  vec3 sand=texture(uTexSand,wuv).rgb,grass=texture(uTexGrass,wuv*.7).rgb;
  vec3 rock=texture(uTexRock,vec2(vWP.x+vWP.z,vWP.y*1.4)*.07).rgb;
  float jitter=(texture(uTexRock,wuv*.31).r-.5)*1.8;
  float g=smoothstep(1.5,2.7,vWP.y+jitter);
  float r=smoothstep(.80,.62,N.y);
  vec3 col=mix(sand,grass,g);col=mix(col,rock,r);
  col*=mix(.6,1.,smoothstep(-.4,.9,vWP.y));
  tx=vec4(col,1.);
#endif
  if(tx.a<uAlphaTest)discard;
  vec3 base=tx.rgb*uColor*vCol;
  vec3 L=uSunDir;float sh=shadowAt(vWP,N);
  float nd=dot(N,L);
  vec3 c=base*(mix(uGndAmb,uSkyAmb,N.y*.5+.5)+uSunCol*max(nd,0.)*sh);
  c+=base*uSunCol*max(-nd,0.)*uTransl*sh;
  vec3 V=normalize(uCam-vWP),Hh=normalize(L+V);
  c+=uSunCol*pow(max(dot(N,Hh),0.),uShin)*uSpec*sh;
  c+=pointLights(base,vWP,N);
  c+=uEmis*(uEmisTex>.5?tx.rgb:vec3(1.));
  c=applyFog(c,vWP);
  o=vec4(c,uOpacity*(uAlphaTest>0.?1.:tx.a));
}`;

  // ------------------------------------------------------------ oceano (ondas de Gerstner + rasos + espuma)
  const OCEAN_VS = `#version 300 es
precision highp float;
in vec3 aPos;
uniform mat4 uModel,uVP;uniform float uTime,uAmp;uniform vec4 uW[4];
uniform vec3 uCam;
uniform sampler2D uDepth;uniform vec4 uWorldRect;
out vec3 vWP;out vec3 vN;out float vH;out float vDepth;
vec3 gw(vec4 w,vec2 p,inout vec3 Ta,inout vec3 Bi){
  float st=w.z,k=6.28318/w.w,c=sqrt(9.8/k);vec2 d=normalize(w.xy);
  float f=k*(dot(d,p)-c*uTime),a=st/k,s=sin(f),co=cos(f);
  Ta+=vec3(-d.x*d.x*st*s,d.x*st*co,-d.x*d.y*st*s);
  Bi+=vec3(-d.x*d.y*st*s,d.y*st*co,-d.y*d.y*st*s);
  return vec3(d.x*a*co,a*s,d.y*a*co);
}
float terrainH(vec2 p){return texture(uDepth,(p-uWorldRect.xy)*uWorldRect.w).r*40.-30.;}
void main(){
  vec4 wp=uModel*vec4(aPos,1.);vec2 p=wp.xz;
  vec3 Ta=vec3(1,0,0),Bi=vec3(0,0,1),d=vec3(0);
  for(int i=0;i<4;i++)d+=gw(uW[i],p,Ta,Bi);
  float depth=-terrainH(p);
  float att=mix(.18,1.,smoothstep(0.,14.,depth))*(1.-smoothstep(420.,950.,length(p-uCam.xz))*.85);
  d*=att;Ta=vec3(1,0,0)+(Ta-vec3(1,0,0))*att;Bi=vec3(0,0,1)+(Bi-vec3(0,0,1))*att;
  wp.xyz+=d;vH=d.y/max(uAmp,.001);vN=normalize(cross(Bi,Ta));vWP=wp.xyz;vDepth=depth;
  gl_Position=uVP*wp;
}`;

  const OCEAN_FS = `#version 300 es
precision highp float;
${COMMON}
in vec3 vWP;in vec3 vN;in float vH;in float vDepth;
uniform sampler2D uNoise;uniform float uFoam;uniform int uQ;
uniform vec3 uShip;uniform float uShipGlow;
out vec4 o;
void main(){
  vec3 V=normalize(uCam-vWP);
  vec4 t1=texture(uNoise,vWP.xz*.02+uTime*vec2(.010,.006));
  vec3 N=vN+vec3(t1.r-.5,0.,t1.g-.5)*.7;
  if(uQ>0){vec4 t2=texture(uNoise,vWP.xz*.07-uTime*vec2(.018,.022));N+=vec3(t2.r-.5,0.,t2.g-.5)*.4;}
  N=normalize(N);
  float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);
  vec3 R=reflect(-V,N);R.y=abs(R.y);
  float sh=shadowAt(vWP,vec3(0.,1.,0.));
  float dep=max(vDepth,0.);
  vec3 deep=vec3(.015,.075,.11),mid=vec3(.02,.20,.24),shal=vec3(.10,.45,.44);
  vec3 body=mix(shal,mix(mid,deep,smoothstep(6.,30.,dep)),smoothstep(.5,6.,dep));
  body+=vec3(.02,.12,.10)*clamp(vH*.5+.5,0.,1.)*smoothstep(2.,10.,dep);
  vec3 sandTint=vec3(.62,.58,.42);
  body=mix(body,sandTint,smoothstep(2.2,0.,dep)*.55);
  float sunDiff=max(dot(N,uSunDir),0.)*.25+.75;
  body*=sunDiff*(.75+.25*sh);
  body+=vec3(.05,.35,.2)*uShipGlow*exp(-pow(length(vWP.xz-uShip.xz),2.)/240.);
  vec3 col=mix(body,skyColor(R),fr*(.6+.4*sh));
  float rs=max(dot(R,uSunDir),0.);
  col+=uSunCol*(pow(rs,600.)*7.+pow(rs,60.)*.35)*sh;
  col+=pointLights(body*1.2,vWP,N);
  float fn=texture(uNoise,vWP.xz*.011+uTime*vec2(.006,.004)).b;
  float fd=texture(uNoise,vWP.xz*.045-uTime*vec2(.01,.008)).a;
  float crest=smoothstep(.5,.92,vH)*uFoam;
  float foam=crest*smoothstep(.5,.78,fd*.6+fn*.4+crest*.2)*.8;
  if(uQ>0)foam+=smoothstep(.6,.72,texture(uNoise,vWP.xz*.0275+vec2(uTime*.01,0.)).a)*uFoam*.3*smoothstep(-.2,.6,vH)*smoothstep(3.,12.,dep);
  float band=smoothstep(.55,1.,sin(dep*1.6-uTime*1.7)*.5+.5)*smoothstep(4.5,0.,dep);
  float edge=smoothstep(.9,0.,dep);
  foam+=max(edge,band*.85)*smoothstep(.2,.6,fn+edge*.35);
  foam=clamp(foam,0.,1.);
  vec3 fc=vec3(.86,.9,.88)*(mix(uGndAmb,uSkyAmb,.8)+uSunCol*max(uSunDir.y,0.)*sh*.9);
  col=mix(col,fc,foam);
  col=applyFog(col,vWP);
  o=vec4(col,1.);
}`;

  // ------------------------------------------------------------ céu (triângulo de tela cheia)
  const SKY_VS = `#version 300 es
precision highp float;
uniform mat4 uInvVP;
out vec3 vDir;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
  vec4 w=uInvVP*vec4(p,1.,1.);
  vDir=w.xyz/w.w;
  gl_Position=vec4(p,.9999,1.);
}`;
  const SKY_FS = `#version 300 es
precision highp float;
${COMMON}
in vec3 vDir;uniform sampler2D uNoise;
out vec4 o;
void main(){
  vec3 d=normalize(vDir-uCam);
  vec3 c=skyColor(d);
  float sun=dot(d,uSunDir);
  c=mix(c,vec3(1.,.93,.78),smoothstep(.9990,.9995,sun));
  if(d.y>.01){
    vec2 cuv=d.xz/(d.y+.08)*.06+uTime*vec2(.0025,.001);
    float n=texture(uNoise,cuv).b*.65+texture(uNoise,cuv*2.3+.4).a*.35;
    float cl=smoothstep(.42,.72,n)*smoothstep(.01,.25,d.y);
    float lit=pow(max(sun,0.),3.)*.6+.4;
    vec3 cc=mix(uHorizon*1.05,uSunCol*1.1,lit*.6)+vec3(.05);
    c=mix(c,cc,cl*.75);
  }
  o=vec4(c,1.);
}`;

  // ------------------------------------------------------------ partículas (pontos com textura)
  const PART_VS = `#version 300 es
precision highp float;
in vec3 aPos;in vec4 aCol;in float aSize;
uniform mat4 uVP;uniform vec3 uCam;uniform float uScale;
out vec4 vCol;out vec3 vWP;
void main(){
  vCol=aCol;vWP=aPos;
  gl_Position=uVP*vec4(aPos,1.);
  gl_PointSize=clamp(aSize*uScale/max(gl_Position.w,1.),1.,256.);
}`;
  const PART_FS = `#version 300 es
precision highp float;
${COMMON}
in vec4 vCol;in vec3 vWP;uniform sampler2D uTex;uniform float uFogOn;
out vec4 o;
void main(){
  vec4 t=texture(uTex,gl_PointCoord);
  vec3 c=vCol.rgb*t.rgb;
  if(uFogOn>.5)c=applyFog(c,vWP);
  o=vec4(c,t.a*vCol.a);
}`;

  // ------------------------------------------------------------ esteira (fita de espuma atrás do navio)
  const WAKE_VS = `#version 300 es
precision highp float;
in vec3 aPos;in vec2 aUv;
uniform mat4 uVP;
out float vA;out float vU;out vec2 vP;
void main(){vA=aUv.y;vU=aUv.x;vP=aPos.xz;gl_Position=uVP*vec4(aPos,1.);}`;
  const WAKE_FS = `#version 300 es
precision highp float;
${COMMON}
in float vA;in float vU;in vec2 vP;uniform sampler2D uNoise;
out vec4 o;
void main(){
  float e=1.-abs(vU*2.-1.);
  float n=texture(uNoise,vP*.13+vec2(uTime*.03,0.)).a*.65+texture(uNoise,vP*.05).b*.35;
  float a=vA*smoothstep(0.,.45,e)*smoothstep(.36,.62,n+e*.22);
  vec3 c=vec3(.86,.92,.9)*(mix(uGndAmb,uSkyAmb,.8)+uSunCol*max(uSunDir.y,0.)*.9);
  o=vec4(applyFog(c,vec3(vP.x,0.,vP.y)),a*.85);
}`;

  // ------------------------------------------------------------ linhas (cordame)
  const LINE_VS = `#version 300 es
precision highp float;
in vec3 aPos;uniform mat4 uModel,uVP;out vec3 vWP;
void main(){vec4 w=uModel*vec4(aPos,1.);vWP=w.xyz;gl_Position=uVP*w;}`;
  const LINE_FS = `#version 300 es
precision highp float;
${COMMON}
in vec3 vWP;uniform vec3 uColor;out vec4 o;
void main(){o=vec4(applyFog(uColor*(uSkyAmb*.6+uSunCol*.35),vWP),1.);}`;

  // ------------------------------------------------------------ sombra (só profundidade)
  const DEPTH_VS = `#version 300 es
precision highp float;
in vec3 aPos;in vec2 aUv;uniform mat4 uModel,uVP;out vec2 vUv;
void main(){vUv=aUv;gl_Position=uVP*uModel*vec4(aPos,1.);}`;
  const DEPTH_FS = `#version 300 es
precision highp float;
in vec2 vUv;uniform sampler2D uTex;uniform float uAlphaTest;uniform vec2 uUvScale;
out vec4 o;
void main(){if(uAlphaTest>0.&&texture(uTex,vUv*uUvScale).a<uAlphaTest)discard;o=vec4(1.);}`;

  M3D.Shaders = {
    std: [STD_VS, STD_FS], ocean: [OCEAN_VS, OCEAN_FS], sky: [SKY_VS, SKY_FS],
    part: [PART_VS, PART_FS], wake: [WAKE_VS, WAKE_FS], line: [LINE_VS, LINE_FS], depth: [DEPTH_VS, DEPTH_FS],
  };
})(window.M3D);
