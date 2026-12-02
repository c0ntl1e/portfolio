const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => t * t * (3 - 2 * t);
const clockText = (m) => `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

// ---------- The evening: one minute value drives every colour on the page ----------
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const EVENING = [
  { m: 1080, sky: ['#ffe2bb', '#f9bd8c', '#f09a8c'], liquid: '#f29a26', glow: '#ffe0a0', metal: '#e9b877', accent: '#8f1c3c' },
  { m: 1120, sky: ['#fbd09c', '#f3a272', '#e8827c'], liquid: '#e8700c', glow: '#ffd079', metal: '#e7a968', accent: '#861436' },
  { m: 1165, sky: ['#ffa273', '#f4705c', '#d04468'], liquid: '#ff4a1c', glow: '#ffd07a', metal: '#ffb27a', accent: '#4f0730' },
  { m: 1215, sky: ['#96193f', '#5c1039', '#2a0b33'], liquid: '#ff2a5c', glow: '#ffae86', metal: '#f3a184', accent: '#ffb48f' },
  { m: 1320, sky: ['#41206e', '#1f164d', '#0c0f30'], liquid: '#8d5cff', glow: '#ffb5e8', metal: '#c5b2f5', accent: '#d8b8ff' },
  { m: 1430, sky: ['#12544b', '#0a2d38', '#06141b'], liquid: '#1c9468', glow: '#b4ea74', metal: '#eadcae', accent: '#dcf76b' }
].map((k) => ({ ...k, sky: k.sky.map(hex), liquid: hex(k.liquid), glow: hex(k.glow), metal: hex(k.metal), accent: hex(k.accent) }));
const mix = (a, b, t) => a.map((v, i) => Math.sqrt(v * v * (1 - t) + b[i] * b[i] * t)); // in squared space, so mid-tones do not go muddy
function paletteAt(m) {
  let i = 0;
  while (i < EVENING.length - 2 && m > EVENING[i + 1].m) i++;
  const a = EVENING[i], b = EVENING[i + 1], t = clamp((m - a.m) / (b.m - a.m));
  return { sky: a.sky.map((c, n) => mix(c, b.sky[n], t)), liquid: mix(a.liquid, b.liquid, t), glow: mix(a.glow, b.glow, t), metal: mix(a.metal, b.metal, t), accent: mix(a.accent, b.accent, t) };
}
const lum = (c) => c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
const DARK = hex('#2b0d1e'), LIGHT = hex('#fff1e6');
const root = document.documentElement.style;
const painted = {};
const put = (n, v) => { if (painted[n] !== v) root.setProperty(n, painted[n] = v); };
let paintedAt = -1e9, paintedM = -1;
function paintCss(p) {
  const bg = p.sky[1];
  const ink = contrast(DARK, bg) > contrast(LIGHT, bg) ? DARK : LIGHT;
  const accent = contrast(p.accent, bg) >= 4.5 ? p.accent : ink;
  put('--bg', css(bg));
  put('--ink', css(ink));
  put('--accent', css(accent));
  put('--on-accent', css(contrast(DARK, accent) > contrast(LIGHT, accent) ? DARK : LIGHT));
}

// ---------- Where the hour and the bottle are in each section ----------
// x, y: share of half the viewport from the centre; s: size; r: turn. `sm` overrides on narrow screens.
const KEYS = {
  hero: { m: 1090, x: 0, y: 0.05, s: 0.98, r: 0.3, sm: { s: 0.62 } },
  manifest: { m: 1105, x: 0.72, y: 0, s: 0.6, r: 5.1, sm: { x: 0, y: 1.8, s: 0.4 } },
  c1: { m: 1120, x: 0.4, y: 0.05, s: 1, r: 5.95, sm: { x: 0, y: 0.45, s: 0.56 } },
  c2: { m: 1215, x: -0.4, y: 0.05, s: 1, r: 12.9, sm: { x: 0, y: 0.45, s: 0.56 } },
  c3: { m: 1430, x: 0.4, y: 0.05, s: 1, r: 18.5, sm: { x: 0, y: 0.45, s: 0.56 } },
  plates: { m: 1320, x: 0.8, y: 2.4, s: 0.6, r: 20, sm: {} },
  dial: { m: 1160, x: 0, y: 2.4, s: 0.6, r: 22, sm: {} },
  order: { m: 1120, x: 0.62, y: 0, s: 0.8, r: 24.8, sm: { x: 0, y: 0.66, s: 0.27 } },
  footer: { m: 1436, x: 0, y: 0.12, s: 0.62, r: 25.35, sm: { y: 0.3, s: 0.45 } }
};
let stops = [];
const blocks = $$('[data-key]');
const pin = { plates: $('.plates'), track: $('.track') };
let narrow = false;
function measure() {
  narrow = innerWidth <= 820;
  stops = [];
  for (const el of blocks) {
    const top = el.getBoundingClientRect().top + scrollY, h = el.offsetHeight, half = innerHeight / 2;
    const k = { ...KEYS[el.dataset.key], ...(narrow ? KEYS[el.dataset.key].sm : {}), key: el.dataset.key };
    const a = top + Math.min(half, h / 2), b = top + Math.max(h / 2, h - half);
    stops.push({ at: a, k }, { at: b, k });
  }
}
const dial = $('#dial');
function target() {
  const mid = scrollY + innerHeight / 2;
  let i = 0;
  while (i < stops.length - 2 && mid > stops[i + 1].at) i++;
  const A = stops[i], B = stops[i + 1];
  const t = smooth(clamp((mid - A.at) / Math.max(1, B.at - A.at)));
  const val = (n) => {
    const of = (k) => (n === 'm' && k.key === 'dial' ? Number(dial.value) : k[n]);
    return of(A.k) + (of(B.k) - of(A.k)) * t;
  };
  return { m: val('m'), x: val('x'), y: val('y'), s: val('s'), r: val('r') };
}

// ---------- WebGL ----------
const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const SKY = `precision highp float;
uniform vec2 res;uniform float time;uniform vec3 a,b,c;uniform vec2 mouse;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,w=.5;for(int i=0;i<4;i++){v+=w*n(p);p=p*2.03+7.1;w*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/res,q=uv*vec2(res.x/res.y,1.)*1.5;
  vec2 m=(uv-mouse)*vec2(res.x/res.y,1.);
  q+=m*exp(-dot(m,m)*5.)*.5;
  vec2 w=vec2(fbm(q+time*.03),fbm(q+vec2(4.2,1.7)-time*.025));
  float f=fbm(q+2.2*w+time*.02);
  vec3 col=mix(b,a,smoothstep(.25,.75,f+(uv.y-.5)*.45));
  col=mix(col,c,smoothstep(.35,.95,w.x+(.5-uv.y)*.5));
  col+=(h(gl_FragCoord.xy+fract(time))-.5)*.012;
  gl_FragColor=vec4(col,1.);
}`;
const FLACON = `precision highp float;
uniform vec2 res,pos;uniform float time,size,ry,rx;uniform vec3 a,b,c,liquid,glow,metal;uniform sampler2D label;
float arch(vec2 p,float w,float h){p.x=abs(p.x);if(p.y>0.)return length(p)-w;vec2 d=vec2(p.x-w,-h-p.y);return length(max(d,0.))+min(max(d.x,d.y),0.);}
float slab(vec3 p,float w,float h,float z,float e){vec2 d=vec2(arch(p.xy,w-e,h-e),abs(p.z)-z+e);return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float cyl(vec3 p,float r,float hh,float e){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r-e,hh-e);return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float smin(float x,float y,float k){float h=clamp(.5+.5*(y-x)/k,0.,1.);return mix(y,x,h)-k*h*(1.-h);}
float glass(vec3 p){
  float d=slab(p-vec3(0,.1,0),.64,.94,.3-.1*p.x*p.x,.075);
  return smin(d,cyl(p-vec3(0,.8,0),.15,.14,.02),.05);
}
float cavity(vec3 p){return smin(slab(p-vec3(0,.1,0),.53,.68,.19,.07),cyl(p-vec3(0,.78,0),.085,.14,.01),.06);}
float cap(vec3 p){
  float d=cyl(p-vec3(0,1.2,0),.235,.235,.022);
  d=max(d,-(length(vec2(length(p.xz)-.235,p.y-1.035))-.011));
  return min(d,cyl(p-vec3(0,.925,0),.185,.03,.012));
}
vec3 nG(vec3 p){vec2 e=vec2(.0015,-.0015);return normalize(e.xyy*glass(p+e.xyy)+e.yyx*glass(p+e.yyx)+e.yxy*glass(p+e.yxy)+e.xxx*glass(p+e.xxx));}
vec3 nV(vec3 p){vec2 e=vec2(.0015,-.0015);return normalize(e.xyy*cavity(p+e.xyy)+e.yyx*cavity(p+e.yyx)+e.yxy*cavity(p+e.yxy)+e.xxx*cavity(p+e.xxx));}
vec3 nC(vec3 p){vec2 e=vec2(.0015,-.0015);return normalize(e.xyy*cap(p+e.xyy)+e.yyx*cap(p+e.yyx)+e.yxy*cap(p+e.yxy)+e.xxx*cap(p+e.xxx));}
mat2 rot(float t){float s=sin(t),k=cos(t);return mat2(k,-s,s,k);}
vec3 turn(vec3 v){v.yz*=rot(rx);v.xz*=rot(ry);return v;}
vec3 back(vec3 v){v.xz*=rot(-ry);v.yz*=rot(-rx);return v;}
float box(vec2 p,vec2 m,vec2 s,float f){vec2 d=smoothstep(s+f,s-f,abs(p-m));return d.x*d.y;}
// A photo studio: two softboxes and a top light in front, black flags at the sides, the evening sky behind
vec3 studio(vec3 p,vec3 d){
  vec3 dark=c*c*.36,col=mix(dark,mix(c,b,.5),smoothstep(-.9,.5,d.y));
  col=mix(col,a,smoothstep(.1,.95,d.y)*.8);
  if(d.z>.02){
    vec2 h=p.xy+d.xy/d.z*3.;
    float k=box(h,vec2(-2.5,.6),vec2(.75,2.6),.12)*1.25+box(h,vec2(3.1,.3),vec2(.28,2.8),.08)*.95+box(h,vec2(.2,5.),vec2(2.4,.8),.3)*.7;
    col+=vec3(1.,.97,.93)*k;
  }else{
    vec2 h=p.xy+d.xy/(-d.z+.02)*3.;
    col=mix(col,mix(b,a,clamp(h.y*.2+.5,0.,1.))*1.1,box(h,vec2(0),vec2(1.5,2.2),.6));
  }
  col=mix(col,mix(dark,c,.3),smoothstep(-.12,-.6,d.y)*.7);
  float flag=smoothstep(.72,.98,abs(d.x));
  return mix(col,dark,flag*.75);
}
// The low sun stands behind the bottle, to the left
const vec3 SUN=vec3(-.58,.74,-.34);
const float FLOOR=-.842;
// Shadow on the table: soft cast shadow, tight contact shadow, and the light that went through the perfume
vec4 ground(vec3 ro,vec3 rd){
  if(rd.y>-.02)return vec4(0);
  vec3 p=ro+rd*((FLOOR-ro.y)/rd.y);
  float r=length(p.xz);
  if(r>2.1)return vec4(0);
  vec3 L=turn(SUN);
  if(dot(normalize(L.xz),p.xz)>.85)return vec4(0); // nothing falls towards the sun
  float k=1.,wet=0.,t=.03;
  for(int i=0;i<13;i++){
    vec3 w=p+L*t;float d=min(glass(w),cap(w));
    k=min(k,.5+.5*d/(.035+.13*t));
    wet+=smoothstep(.1,-.12,cavity(w))*smoothstep(.44,.24,w.y)*.13;
    t+=.13;
  }
  k=smoothstep(0.,1.,clamp(1.-k,0.,1.));
  float fade=smoothstep(1.9,.25,r);
  float contact=exp(-max(slab(p-vec3(0,.1,0),.64,.94,.3-.1*p.x*p.x,.075),0.)*15.);
  float through=(1.-exp(-wet*4.))*fade;
  float sh=clamp(k*.6*fade+contact*.5,0.,.85);
  vec3 tint=mix(c*c*.45,liquid*liquid*.55,through*.55);
  float spot=through*through;
  return vec4(tint*sh*(1.-spot*.35)+mix(liquid,glow,.45)*spot*.3,sh*(1.-spot*.35));
}
void main(){
  vec2 uv=((gl_FragCoord.xy-.5*res)/(.5*res.y)-pos)/size;
  if(abs(uv.x)>1.5||abs(uv.y)>1.1){gl_FragColor=vec4(0);return;}
  vec3 ro=turn(vec3(0,1.15,5.)),rd=turn(normalize(vec3(uv*1.42-vec2(0,.85),-5.)));
  float hit=0.,near=1.,which=0.;
  vec3 bi=1./rd,b0=(vec3(-.67,-.86,-.33)-ro)*bi,b1=(vec3(.67,1.46,.33)-ro)*bi,lo=min(b0,b1),hg=max(b0,b1);
  float t=max(max(lo.x,lo.y),lo.z),tb=min(min(hg.x,hg.y),hg.z);
  if(t<tb)for(int i=0;i<44;i++){
    vec3 p=ro+rd*t;float dg=glass(p),dc=cap(p),d=min(dg,dc);
    if(d<near){near=d;which=dg<dc?0.:1.;}
    if(d<.0014){hit=dg<dc?1.:2.;break;}
    t+=d*.95;if(t>tb)break;
  }
  if(hit<.5){
    // shadow fades out before the shaded rectangle ends; near misses soften the outline
    vec4 g=ground(ro,rd)*smoothstep(1.08,.8,abs(uv.y))*smoothstep(1.48,1.1,abs(uv.x));
    float px=3.2/(res.y*size),cov=smoothstep(px,0.,near)*.3;
    gl_FragColor=mix(g,vec4(mix(c*.35,metal*.55,which),1.),cov);return;
  }
  vec3 p=ro+rd*t,wp=back(p),L=turn(SUN);
  if(hit>1.5){
    vec3 n=nC(p),r=back(reflect(rd,n));
    float f=pow(1.-max(dot(n,-rd),0.),5.);
    vec3 e=studio(wp,r);
    float lu=clamp(dot(e,vec3(.36)),0.,1.3);
    vec3 col=mix(metal*metal*vec3(.42,.33,.3),metal*1.02,smoothstep(0.,.75,lu))+vec3(1.,.95,.88)*smoothstep(.75,1.3,lu)*.45+f*.3*e;
    float ao=mix(.4,1.,smoothstep(.885,.985,p.y))*mix(.72,1.,smoothstep(.99,1.2,p.y));
    float form=mix(.5,1.08,smoothstep(-.75,.6,dot(n,normalize(L+vec3(0,.2,0)-rd*.7))));
    gl_FragColor=vec4(clamp(col*ao*form,0.,1.),1.);return;
  }
  vec3 n=nG(p);
  float nv=max(dot(n,-rd),0.),f=.04+.96*pow(1.-nv,5.);
  vec3 refl=studio(wp,back(reflect(rd,n)));
  vec3 q=refract(rd,n,1./1.45);
  // glass -> cavity -> glass: how far the ray travels through perfume, and where it leaves
  float s=.02,inC=0.,wet=0.,rimC=0.,surf=0.;
  float tilt=sin(time*.9)*.035;
  for(int i=0;i<38;i++){
    vec3 w=p+q*s;float dv=cavity(w),dg=glass(w);
    if(dg>.0006&&s>.06)break;
    if(dv<.0008){
      if(inC<.5){inC=1.;rimC=pow(1.-abs(dot(nV(w),q)),3.);}
      float lv=.34+tilt*w.x+.006*sin(w.x*11.+time*1.7)-w.y;
      float st=.034;
      wet+=st*smoothstep(-.006,.006,lv);
      surf=max(surf,smoothstep(.016,.0,abs(lv)));
      s+=st;
    }else s+=max(min(dv,max(-dg,.006)),.009);
  }
  vec3 ex=p+q*s,ne=nG(ex),o=refract(q,-ne,1.45);
  float tir=step(dot(o,o),.1);
  if(tir>.5)o=reflect(q,-ne);
  float bend=smoothstep(.04,.75,length(o-rd)+tir*.5);
  vec3 thru=studio(back(ex),back(o));
  float al=.1+.8*bend;
  vec3 col=mix(mix(a,b,.4)*1.04,thru,bend);
  // perfume: thin parts bright and saturated, deep parts darker, light pooling low
  float dens=1.-exp(-wet*8.);
  float deep=clamp(wet*2.1,0.,1.),low=smoothstep(.4,-.6,p.y);
  vec3 juice=mix(glow,liquid,smoothstep(0.,.55,deep));
  juice=mix(juice,liquid*liquid*.8,smoothstep(.45,1.,deep)*(.15+.55*smoothstep(.2,.52,abs(p.x))));
  juice+=glow*.2*exp(-dot((p.xy-vec2(.16,-.3))*vec2(1.5,1.9),(p.xy-vec2(.16,-.3))*vec2(1.5,1.9))*3.);
  juice=mix(juice,juice*thru*1.35,.25*bend);
  juice+=glow*surf*.28;
  // the side away from the sun and the edges of the liquid fall into shade; a dark line lies under the meniscus
  float shade=mix(.5,1.1,smoothstep(.75,-.5,wp.x))*mix(.72,1.,smoothstep(.55,.3,abs(p.x)))*mix(.8,1.,smoothstep(.34,.12,p.y));
  juice*=mix(vec3(1.),vec3(shade)+liquid*(1.-shade)*.25,.9);
  col=mix(col,juice,dens*.95);al=max(al,dens*.95);
  // inner wall line, warm light caught by the thick base
  col+=mix(vec3(1.),glow,.5)*rimC*.22*inC;
  float base=smoothstep(-.56,-.66,p.y)*smoothstep(.62,.4,abs(p.x));
  vec3 foot=mix(liquid*liquid*.6+c*.12,mix(liquid,glow,.4),smoothstep(-.82,-.6,p.y)*.75);
  col=mix(col,foot,base*.7);al=max(al,base*.8);
  // printed label on the front face
  if(p.z>.1&&n.z>.8){
    vec2 l=(p.xy-vec2(0,-.06))/vec2(.8,.8)+.5;
    if(l.x>0.&&l.x<1.&&l.y>0.&&l.y<1.){float k=texture2D(label,l).r;float night=smoothstep(.5,.25,dot(b,vec3(.33)));vec3 foil=mix(vec3(.2,.04,.07),vec3(1.,.96,.9),night);col=mix(col,foil,k*.96);al=max(al,k*.96);}
  }
  // shade: the cap on the neck and shoulders, the foot on the table
  float occ=smoothstep(.5,.9,p.y)*.5*smoothstep(.45,.1,abs(p.x))+smoothstep(-.66,-.85,p.y)*.5+smoothstep(.1,.72,wp.x)*.22;
  occ=clamp(occ,0.,.7);
  col*=1.-occ*.75;al=max(al,occ*.75);
  float rl=clamp(f,0.,1.);
  float hi=clamp(dot(refl,vec3(.33))-.8,0.,1.)*mix(.05,1.,smoothstep(.9,.6,nv));
  col=mix(col,refl,rl);al=max(al,rl);
  col+=vec3(1.,.98,.95)*hi;al=max(al,clamp(hi*1.15,0.,1.));
  // the sun catches the left edge and the shoulder
  vec3 wn=back(n);
  float rim=smoothstep(.55,.95,dot(wn,normalize(vec3(-.8,.45,.35))))*smoothstep(-.8,-.3,p.y);
  col+=mix(vec3(1.),a,.4)*rim*.6;al=max(al,rim*.7);
  // dark contour that real glass has at grazing angles
  float line=smoothstep(.34,.05,nv);
  col=mix(col,c*.3,line*.5*(1.-rim));al=max(al,line*.75);
  gl_FragColor=vec4(clamp(col,0.,1.)*al,al);
}`;
function program(canvas, frag, opts) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, ...opts });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const at = {};
  return {
    canvas, gl,
    draw(scale, u) {
      const w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      u.res = [w, h];
      if (u.clip) {
        const [cx, cy, s] = u.clip, px = h / 2; // only the rectangle with the bottle and its shadow is shaded
        gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
        const x0 = Math.floor(w / 2 + (cx - 1.5 * s) * px), y0 = Math.floor(h / 2 + (cy - 1.1 * s) * px);
        gl.scissor(x0, y0, Math.ceil(3 * s * px), Math.ceil(2.2 * s * px));
      }
      for (const n in u) {
        if (n === 'clip') continue;
        at[n] ??= gl.getUniformLocation(pr, n);
        const v = u[n];
        if (typeof v === 'number') gl.uniform1f(at[n], v); else gl[`uniform${v.length}fv`](at[n], v);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}
let sky = null, flacon = null;
try {
  sky = program($('#sky'), SKY, { alpha: false });
  flacon = program($('#flacon'), FLACON, { alpha: true, premultipliedAlpha: true });
} catch (err) {
  console.error('[vesperyna] WebGL unavailable:', err.message);
}
if (!sky || !flacon) { sky = flacon = null; document.documentElement.classList.add('no-gl'); }

// The print on the glass: white on black, red channel is the mask
const labelTex = flacon?.gl.createTexture();
function printLabel() {
  if (!flacon) return;
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024);
  x.fillStyle = x.strokeStyle = '#fff'; x.textAlign = 'center';
  x.font = "500 168px 'Bodoni Moda', Didot, serif"; x.fillText('Vesperyna', 512, 520); x.lineWidth = 3.5; x.strokeText('Vesperyna', 512, 520);
  x.lineWidth = 5; x.beginPath(); x.moveTo(402, 596); x.lineTo(622, 596); x.stroke();
  x.font = "italic 500 66px 'Bodoni Moda', Didot, serif"; x.fillText('woda wieczorna', 512, 694);
  x.beginPath(); x.arc(512, 250, 62, Math.PI, 0); x.moveTo(410, 250); x.lineTo(614, 250); x.stroke();
  const gl = flacon.gl;
  gl.bindTexture(gl.TEXTURE_2D, labelTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}
printLabel();

// ---------- Text ----------
const word = $('.hero .word');
word.innerHTML = [...word.textContent].map((l, i) => `<span><i style="--i:${i}">${l}</i></span>`).join('');
const letters = $$('span', word);
const manifest = $('.manifest p');
manifest.innerHTML = manifest.textContent.split(' ').map((w) => `<span>${w}</span>`).join(' ');
const words = $$('span', manifest);
const chapters = $$('.chapter').map((el) => ({ el, hour: $('.hour', el), steps: [...$$('.copy>:not(.notes)', el), ...$$('.notes div', el)] }));

// ---------- Ingredient plates: each drawing is a curve family, not a picture ----------
const TAU = Math.PI * 2;
const curve = (fn, n = 160) => Array.from({ length: n + 1 }, (_, i) => fn(i / n)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
const polar = (r, a) => [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
const family = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n));
const PLATES = [
  ['Szafran', 'nitki z ręcznego zbioru', family(26, (i, k) => curve((t) => polar(6 + 40 * t, k * TAU + Math.sin(t * 3 + i) * 0.5 * t)))],
  ['Granat', 'pestki pod cienką skórą', family(44, (i) => { const [x, y] = polar(6.1 * Math.sqrt(i), i * 2.39996); return curve((t) => [x + 2.6 * Math.cos(t * TAU), y + 3.4 * Math.sin(t * TAU)], 30); })],
  ['Irys', 'korzeń, sześć lat suszenia', family(18, (i, k) => curve((t) => polar((14 + 30 * k) * Math.abs(Math.cos(1.5 * t * TAU)) ** (0.6 + k), t * TAU + k * 0.5)))],
  ['Mech dębowy', 'zbierany po deszczu', family(30, (i, k) => curve((t) => polar(10 + 34 * k + 3.5 * Math.sin(t * TAU * (5 + (i % 4)) + i), t * TAU)))],
  ['Kadzidło', 'dym, który nie opada', family(22, (i, k) => curve((t) => [50 + (k - 0.5) * 18 + Math.sin(t * 5 + k * 3) * 30 * t * t, 97 - 92 * t]))]
];
pin.track.innerHTML = PLATES.map(([name, text, paths]) => `<article class="plate"><svg viewBox="0 0 100 100" aria-hidden="true">${paths.map((d, i) => `<path pathLength="1" style="--i:${i}" d="${d}"/>`).join('')}</svg><h3>${name}</h3><p>${text}</p></article>`).join('');
const seen = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('on')), { threshold: 0.2 });
$$('.plate').forEach((p) => seen.observe(p));

// ---------- Dial and form ----------
const SCENTS = [[1120, 'Szafran', 'jeszcze jest ciepło, a światło leży nisko'], [1215, 'Granat', 'stół jest nakryty i nikomu się nie spieszy'], [1430, 'Mech', 'miasto cichnie, zostaje chłód i zieleń']];
function showDial() {
  const m = Number(dial.value);
  const [, name, why] = SCENTS.reduce((b, s) => (Math.abs(s[0] - m) < Math.abs(b[0] - m) ? s : b));
  $('.dial-time').textContent = clockText(m);
  dial.setAttribute('aria-valuetext', clockText(m));
  $('.dial-pick').textContent = `${name}: ${why}.`;
  wake();
}
dial.addEventListener('input', showDial);

const form = $('form'), msg = $('#msg');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const picked = $$('input[name=s]:checked', form).map((i) => i.value);
  const email = $('#email');
  email.removeAttribute('aria-invalid');
  if (!picked.length) { msg.textContent = 'Zaznacz przynajmniej jeden zapach.'; return; }
  if (!email.checkValidity()) { msg.textContent = 'Wpisz poprawny adres e-mail.'; email.setAttribute('aria-invalid', 'true'); email.focus(); return; }
  msg.textContent = `Zapisane: ${picked.join(', ')}. To demo, więc nic nie zostało wysłane.`;
  form.reset();
});

// ---------- Frame ----------
const now = { m: 1090, x: 0, y: 0, s: 1, r: 0.35 };
const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
addEventListener('pointermove', (e) => { mouse.tx = e.clientX / innerWidth; mouse.ty = 1 - e.clientY / innerHeight; }, { passive: true });
let quality = clamp((devicePixelRatio || 1) * 0.85, 1, 1.5), slow = 0, ticks = 0, scrolledAt = -1, last = 0, asked = false, shownClock = '';

function scrollText() {
  const vh = innerHeight;
  if (!still) {
    const y = clamp(scrollY / vh, 0, 1.2);
    letters.forEach((l, i) => { l.style.transform = `translate(${(i - 4) * y * 5}vw, ${-Math.abs(i - 4) * y * 9 - y * 10}vh) rotate(${(i - 4) * y * 9}deg)`; });
    const r = manifest.getBoundingClientRect();
    const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35));
    words.forEach((w, i) => w.style.setProperty('--o', (0.14 + 0.86 * clamp(p * words.length - i)).toFixed(3)));
    const pr = pin.plates.getBoundingClientRect();
    const pp = clamp(-pr.top / Math.max(1, pr.height - vh));
    pin.track.style.transform = `translateX(${-pp * Math.max(0, pin.track.scrollWidth - innerWidth)}px)`;
  }
  for (const c of chapters) {
    const r = c.el.getBoundingClientRect();
    const p = still ? 1 : (vh * 0.45 - r.top) / Math.max(1, r.height - vh * 0.3);
    c.steps.forEach((s, i) => s.classList.toggle('on', p > 0.04 + i * 0.07));
    if (!still) c.hour.style.setProperty('--drift', `${((0.5 - clamp(p)) * 40).toFixed(2)}vw`);
  }
}
function frame(ms) {
  asked = false;
  // About 60 frames a second is enough; a 165 Hz screen would nearly triple the GPU work
  if (!still && ms - last < 14) { wake(); return; }
  ticks++;
  const dt = Math.min(0.1, (ms - last) / 1000 || 0.016);
  last = ms;
  const goal = target();
  const ease = still ? 1 : 1 - Math.exp(-dt * 5);
  for (const n in now) { const d = goal[n] - now[n]; now[n] = Math.abs(d) < 5e-4 ? goal[n] : now[n] + d * ease; }
  mouse.x += (mouse.tx - mouse.x) * ease; mouse.y += (mouse.ty - mouse.y) * ease;
  const p = paletteAt(now.m);
  // Restyling the page is the costly part, so the text colours follow in steps; the canvases stay smooth
  if (now.m !== paintedM && (ms - paintedAt > 100 || still)) { paintCss(p); paintedAt = ms; paintedM = now.m; }
  const text = clockText(now.m);
  if (text !== shownClock) $('.clock').textContent = shownClock = text;
  if (scrollY !== scrolledAt) { scrolledAt = scrollY; scrollText(); }
  if (sky) {
    const time = still ? 8 : ms / 1000;
    if (ticks % 2 || still) sky.draw(0.3, { time, a: p.sky[0], b: p.sky[1], c: p.sky[2], mouse: [mouse.x, mouse.y] });
    const visible = Math.abs(now.y) < 1.9;
    flacon.canvas.style.visibility = visible ? 'visible' : 'hidden';
    if (visible) {
      flacon.draw(quality, { clip: [now.x * innerWidth / innerHeight, now.y, now.s * 0.9], time, pos: [now.x * innerWidth / innerHeight, now.y], size: now.s * 0.9, ry: now.r + (still ? 0 : Math.sin(time * 0.5) * 0.25 + (mouse.x - 0.5) * 0.9), rx: still ? 0.05 : (mouse.y - 0.5) * 0.3, a: p.sky[0], b: p.sky[1], c: p.sky[2], liquid: p.liquid, glow: p.glow, metal: p.metal });
    }
    // Weak GPU: drop the bottle resolution step by step instead of dropping frames
    if (ms > 4000 && dt > 0.03 && dt < 0.2) { if (++slow > 25 && quality > 0.8) { quality *= 0.88; slow = 0; } } else slow = Math.max(0, slow - 0.5);
  }
  if (!still) wake();
}
function wake() { if (!asked) { asked = true; requestAnimationFrame(frame); } }
addEventListener('scroll', wake, { passive: true });
addEventListener('resize', () => { scrolledAt = -1; measure(); wake(); });
Promise.all([document.fonts?.load("500 40px 'Bodoni Moda'"), document.fonts?.load("italic 500 40px 'Bodoni Moda'"), document.fonts?.ready]).then(() => { printLabel(); measure(); wake(); });
addEventListener('load', () => { measure(); wake(); });
measure();
showDial();
wake();
