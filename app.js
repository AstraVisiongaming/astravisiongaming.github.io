{
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => 1 - (1 - t) ** 3;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

/* ---------- small helpers ---------- */
let toastT;
const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 1900); };
const copy = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok); } catch { toast('Copy did not work. Select the text and copy it by hand.'); } };
document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy, b.dataset.copy + ' copied'); });

const fit = (c, max = 1.5) => { const d = Math.min(devicePixelRatio || 1, max), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return d; };
/* run fn(dt, t) only while el is on screen */
function loop(el, fn) {
  let on = false, last = 0, id = 0;
  const step = now => { const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; fn(dt, now / 1000); id = on && !calm ? requestAnimationFrame(step) : 0; };
  const seen = new IntersectionObserver(([x]) => { on = x.isIntersecting; if (on && !id) { last = performance.now(); id = requestAnimationFrame(step); } }, { rootMargin: '80px' });
  seen.observe(el);
  return () => { if (!id) requestAnimationFrame(step); };
}
function shader(canvas, frag) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, 'precision highp float;\n' + frag)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const loc = {}; return { gl, u: (n, ...v) => gl['uniform' + v.length + 'f'](loc[n] ??= gl.getUniformLocation(p, n), ...v), draw() { gl.viewport(0, 0, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}
const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
`;

/* ---------- launch intro ---------- */
let heroZoom = 0;
const warp = (() => {
  const c = $('warp'), x = c.getContext('2d'); let S = [];
  const reset = () => { S = Array.from({ length: 420 }, () => ({ a: rnd(6.283), r: rnd(1, .04), z: rnd(1), c: Math.random() })); };
  /* ring: 0 to 1 sends a violet orbit ring outward; bright: how strong the star streaks are */
  const draw = (speed, ring, dt, bright = 1) => {
    const d = fit(c, 1.5), W = c.width, H = c.height, R = Math.hypot(W, H) * .5;
    x.globalCompositeOperation = 'source-over'; x.fillStyle = `rgba(5,2,15,${speed > .3 ? .35 : 1})`; x.fillRect(0, 0, W, H);
    x.save(); x.translate(W / 2, H / 2); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    for (const s of S) {
      const z0 = s.z; s.z -= dt * (.04 + speed * 1.5);
      if (s.z <= .02) { s.z = 1; s.a = rnd(6.283); s.r = rnd(1, .04); continue; }
      const p = k => s.r * R * .32 / k, a = p(z0 + speed * .1), b = p(s.z), f = Math.min(1, (1 - s.z) * 1.8) * bright, cs = Math.cos(s.a), sn = Math.sin(s.a);
      x.strokeStyle = s.c < .5 ? `rgba(168,85,255,${f})` : s.c < .82 ? `rgba(240,236,255,${f})` : `rgba(110,150,255,${f})`;
      x.lineWidth = d * (1 + 2.2 * (1 - s.z)); x.beginPath(); x.moveTo(cs * a, sn * a); x.lineTo(cs * b + .01, sn * b); x.stroke();
    }
    if (ring > 0 && ring < 1) {
      const q = R * (.12 + 1.25 * ease(ring)), al = Math.sin(Math.PI * ring); x.rotate(-.32);
      for (const [w, c] of [[26, `rgba(110,30,220,${al * .22})`], [9, `rgba(138,31,245,${al * .6})`], [2, `rgba(207,155,255,${al * .8})`]]) { x.strokeStyle = c; x.lineWidth = w * d * (1 - ring * .5); x.beginPath(); x.ellipse(0, 0, q, q * .36, 0, 0, 6.2832); x.stroke(); }
    }
    x.restore();
  };
  return { reset, draw };
})();
const intro = $('intro'), introLogo = intro.querySelector('img'), art = new Image(); let introId = 0, covered = false; art.src = 'img/valley.jpg';

function endIntro() { cancelAnimationFrame(introId); introId = 0; covered = false; intro.hidden = true; intro.style.opacity = 1; document.body.classList.remove('lock'); heroZoom = Math.min(heroZoom, .5); try { localStorage.setItem('av-intro-stars', '1'); } catch { } }
function playIntro() {
  if (calm) return; scrollTo({ top: 0, behavior: 'instant' });
  warp.reset(); intro.hidden = false; introLogo.hidden = false; introLogo.style.opacity = 0; $('skip').hidden = false; document.body.classList.add('lock'); heroZoom = 1; covered = true;
  const t0 = performance.now(); let last = t0;
  const step = now => {
    const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
    const speed = t < 2.1 ? clamp((t - .35) / 1.6, 0, 1) ** 2 : Math.max(0, 1 - (t - 2.1) * 2.2), ring = clamp((t - 1.9) / 1.5, 0, 1);
    warp.draw(speed, ring, dt, .8);
    const k = clamp((t - 2.05) / 1.1, 0, 1);
    introLogo.style.opacity = k * k * (3 - 2 * k); introLogo.style.transform = `scale(${mix(1.35, 1, ease(k))})`;
    if (t > 3.6) { covered = false; intro.style.opacity = clamp(1 - (t - 3.6) / .7, 0, 1); }
    if (t > 4.3) return endIntro();
    introId = requestAnimationFrame(step);
  };
  introId = requestAnimationFrame(step);
}
/* a short jump when someone follows a link inside the page */
function jump(target) {
  warp.reset(); intro.hidden = false; introLogo.hidden = true; $('skip').hidden = true; let last = performance.now(), t0 = last, moved = false;
  const step = now => {
    const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
    warp.draw(.4, 0, dt, .45); intro.style.opacity = t < .25 ? t / .25 : t > .5 ? clamp(1 - (t - .5) / .4, 0, 1) : 1;
    if (t > .3 && !moved) { moved = true; target.scrollIntoView({ behavior: 'instant' }); }
    if (t > .9) { intro.hidden = true; intro.style.opacity = 1; introId = 0; return; }
    introId = requestAnimationFrame(step);
  };
  introId = requestAnimationFrame(step);
}
$('skip').onclick = endIntro; $('replay').onclick = playIntro;
addEventListener('keydown', e => { if (!intro.hidden && !$('skip').hidden && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); endIntro(); } });
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || calm || introId || a.classList.contains('skip')) return;
  const t = document.querySelector(a.getAttribute('href')); if (!t) return; e.preventDefault(); jump(t);
});
let seen = null; try { seen = localStorage.getItem('av-intro-stars'); } catch { }
if (!seen && !location.hash) playIntro();

/* ---------- valley: the hero scene ---------- */
const hero = shader($('scene'), NOISE + `
uniform sampler2D img;uniform vec2 res,m;uniform float t,z,hy;
void main(){
 vec2 s=gl_FragCoord.xy/res;s.y=1.-s.y;float A=res.x/res.y,I=1.7778;vec2 u=s;
 float fx=A<.9?.36:.6;if(A<I){float k=1.;if(hy<.665){k=mix(1.,.335/(1.-hy),.5);u.y=s.y<hy?.665-(hy-s.y)*min(1.15,.665/hy):1.-(1.-s.y)*.335/(1.-hy);}u.x=(s.x-.5)*A/I*k+.5+(1.-A/I)*(fx-.5);}else{u.y=(s.y-.5)*I/A+.5;}
 u=(u-vec2(.5,.56))*(.95-.33*z)+vec2(.5,.56);
 float ground=smoothstep(.6,1.,u.y),side=smoothstep(.2,.0,u.x)*smoothstep(.2,.5,u.y)+smoothstep(.86,1.,u.x)*smoothstep(.3,.6,u.y);
 float d=clamp(.08+ground+side*.7,0.,1.2);
 vec2 p=u+m*vec2(.028,.016)*d;
 float river=smoothstep(.68,.8,u.y);
 p.x+=river*.0022*sin(u.y*190.-t*2.6)*smoothstep(.2,.4,u.x)*smoothstep(.75,.55,u.x);
 vec3 c=texture2D(img,p).rgb;
 float pur=clamp((min(c.r,c.b)-c.g)*2.6,0.,1.),rock=max(smoothstep(.26,.18,u.x)*smoothstep(.25,.4,u.y),max(smoothstep(.8,.86,u.x)*smoothstep(.25,.4,u.y),step(.66,u.y)*.35));
 c+=c*pur*rock*(.9+1.3*sin(t*1.7-u.y*16.+n3(vec3(u*9.,t*.4))*5.));
 float sky=smoothstep(.55,.4,u.y),l=dot(c,vec3(.33));
 float av=(dot(texture2D(img,p+vec2(.0035,0.)).rgb,vec3(.33))+dot(texture2D(img,p-vec2(.0035,0.)).rgb,vec3(.33))+dot(texture2D(img,p+vec2(0.,.006)).rgb,vec3(.33))+dot(texture2D(img,p-vec2(0.,.006)).rgb,vec3(.33)))*.25;
 c+=sky*c*smoothstep(.05,.16,l-av)*smoothstep(.2,.1,av)*.8*sin(t*2.2+n3(vec3(u*38.,t*.25))*22.);
 float fog=fbm(vec3(u.x*3.5-t*.05,u.y*7.,t*.06))*smoothstep(.52,.7,u.y)*smoothstep(1.02,.74,u.y);
 c+=vec3(.34,.27,.62)*fog*.42;
 float k=floor(t/6.),f=fract(t/6.)*6.;vec2 o=vec2(.12+.5*h1(vec2(k,3.)),.04+.16*h1(vec2(k,9.))),v=normalize(vec2(1.,.42)),q=u-o-v*f*.55;q.y/=I;
 float al=dot(q,v),ac=abs(dot(q,vec2(-v.y,v.x)));
 c+=vec3(.9,.8,1.)*smoothstep(.0016,.0,ac)*smoothstep(-.15,0.,al)*step(al,0.)*step(f,1.2)*sky;
 c*=1.-.45*smoothstep(.55,.0,s.x)*smoothstep(.0,.35,s.y)*step(1.,A);
 gl_FragColor=vec4(c,1.);}`);
/* phones: hy is where the heading starts (0 top, 1 bottom). The picture moves up so its sunset, which ends at .665, stays behind the logo and the words below stay readable */
const headline = document.querySelector('.hero h1');
const headTop = () => { if (innerWidth > 720) return 1; const b = $('scene').getBoundingClientRect(); return clamp((headline.getBoundingClientRect().top - b.top) / b.height, .2, 1); };
let mx = 0, my = 0, sx = 0, sy = 0;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
const heroStart = () => {
  if (hero) {
    const { gl } = hero; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, art); } catch { $('scene').hidden = true; }
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  loop($('scene'), (dt, t) => {
    if (covered) return;
    sx += (mx - sx) * Math.min(1, dt * 4); sy += (my - sy) * Math.min(1, dt * 4);
    if (!covered) heroZoom *= Math.exp(-dt * 2.1);
    $('emblem').style.transform = calm ? '' : `perspective(900px) translate3d(${sx * -14}px,${sy * -10 + Math.sin(t * 1.1) * 7}px,0) rotateY(${sx * 9}deg) rotateX(${sy * -7}deg)`;
    if (hero) { fit($('scene'), 1.5); hero.u('res', $('scene').width, $('scene').height); hero.u('m', sx, sy); hero.u('t', t % 3600); hero.u('z', heroZoom); hero.u('hy', headTop()); hero.draw(); }
  });
};
if (art.complete && art.naturalWidth) heroStart(); else art.addEventListener('load', heroStart);
addEventListener('scroll', () => $('nav').classList.toggle('on', scrollY > 60), { passive: true });

/* ---------- games as planets ---------- */
const GAMES = [
  { n: 'Water Rider', k: 'Endless runner and races', a: '#5fe3ff', b: 'radial-gradient(circle at 35% 30%,#bdf6ff,#18b9e6 45%,#0a5fae)', i: 'wr', c: '7886-3244-4546', d: 'A relaxing endless jet-ski ride across tropical water. Dodge obstacles, grab power-ups, upgrade your boat and race your friends.', f: ['Three power-ups: Magnet, Turbo and 2x Coins', 'A garage of animal boats with their own abilities', 'Race mode on a fair, shared course'] },
  { n: 'Cool the Sun', k: 'Incremental sim, co-op, up to 6 players', a: '#ffb05c', b: 'linear-gradient(120deg,#ff7a1c 48%,#8fe3ff 52%)', i: 'cts', c: '2646-2046-8855', d: 'Fly in zero gravity and spray water at one giant Sun that the whole server shares. Freeze it together, then rebirth for bigger rewards.', f: ['A Sun that cools cell by cell: 2,562 cells', 'One goal shared by the whole server', 'Daily rewards, tutorial and saved progress'] },
  { n: 'Mega Ramp Skate Obby', k: 'Skate obby, up to 9 riders', a: '#d48bff', b: 'linear-gradient(170deg,#4f7bff,#d073ff 55%,#ff9c7a)', i: 'mr', c: '8101-8308-9181', d: 'Ride down huge themed courses floating above the ocean, clear the gaps and land your tricks on the way to the finish gate.', f: ['65 themed levels with moving hazards', 'Seven tricks to unlock', 'Speed upgrades, checkpoints and a garage of rides'] },
  { n: 'Tile Dash', k: 'Party survival, up to 16 players', a: '#ffd84f', b: 'conic-gradient(#e63b3b 25%,#2f7bff 0 50%,#ffcf2e 0 75%,#2fbf5a 0)', i: 'td', c: '8419-1956-6507', d: 'A colour is called and every other tile drops into the water. Be the last player standing, then spend your Bits in the Gadget Shop.', f: ['Six round modifiers and six gadgets', 'Twelve achievements, saved levels and ranks', 'A toy-brick island built from our own pieces'] },
  { n: 'Clean The Popcorn!', k: 'Cleaning sim, co-op, 1 to 4 players', a: '#ffc9a3', b: 'radial-gradient(circle at 40% 35%,#fff3d6 18%,#c3213b 20% 60%,#6d0c25)', i: 'cp', c: '5286-9316-0262', r: "Our team did most of the development. Published on a partner's Fortnite account.", d: 'Clean a cinema buried in popcorn, sell it for cash and upgrade your tools, room by room.', f: ['Seven cinema rooms over two chapters', 'Four tools with five upgrade levels each', 'Quests, daily rewards and leaderboards'] },
  { n: 'Chicken Farm', k: 'Farm tycoon, up to 6 players', a: '#9be86a', b: 'radial-gradient(circle at 40% 30%,#ffe45c 22%,#4fb83c 26%,#1f7a2e)', i: 'cf', c: '3858-4918-9459', r: 'Our team did most of the development.', d: 'Hens lay eggs that bounce and roll down ramps to your farm. Merge your hens, then rebirth for bigger multipliers.', f: ['A 20-tier ladder of hens to merge', 'Our own bouncing, rolling egg physics', 'Collection index, quests and saved progress'] },
  { n: "Don't Turn Back", k: 'First-person horror, single player', a: '#ff7d8c', b: 'radial-gradient(circle at 40% 35%,#6b2433,#1c0b16 60%)', i: 'dtb', c: '6021-5362-3232', r: "Our team did most of the development. Published on a partner's Fortnite account.", d: 'Search a haunted mansion for your missing brother. Every clue opens the next door, and looking back has a price.', f: ['A UV light that reveals hidden writing', 'A sanity meter that drains when you look back', 'Puzzles, code locks and a five-minute finale'] },
  { n: 'Brainrot Road Trip', k: 'Driving and delivery, multiplayer', a: '#ff9fe0', b: 'linear-gradient(150deg,#ffa9e6,#7c6cff 60%,#3b2a8f)', i: 'br', c: '', d: 'Drive around Brainrot City carrying silly creatures to their stops. Rough driving shakes your cargo and lowers your pay.', f: ['A full city made for driving', 'Three vehicles and thirteen delivery jobs', 'Ten animated characters'] }
];
const planet = shader($('planet'), NOISE + `
uniform vec2 res,ctr,rot;uniform float rad,ty,t,dim;uniform vec3 acc;
vec3 cube(vec3 n){vec3 a=abs(n);if(a.x>=a.y&&a.x>=a.z)return vec3(n.yz/a.x,sign(n.x));if(a.y>=a.z)return vec3(n.xz/a.y,2.+sign(n.y)*.5);return vec3(n.xy/a.z,4.+sign(n.z)*.5);}
vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
vec3 surf(vec3 n,out vec3 em,out float gl){em=vec3(0.);gl=0.;vec3 q=cube(n);
 if(ty<.5){float h=fbm(n*2.6+3.),w=fbm(n*9.+vec3(t*.12));gl=1.;vec3 c=mix(vec3(.01,.28,.62),vec3(.08,.72,.86),smoothstep(.36,.56,h));c+=smoothstep(.56,.62,w)*.22;
  c=mix(c,vec3(.95,1.,1.),smoothstep(.03,.0,abs(h-.585-.008*sin(t*1.4)))*.8);if(h>.595){gl=0.;c=mix(vec3(.97,.86,.6),vec3(.16,.56,.22),smoothstep(.62,.66,h));c=mix(c,vec3(.52,.4,.33),smoothstep(.7,.74,h));}return c;}
 if(ty<1.5){float N=9.;vec2 g=q.xy*N;vec2 r=vec2(1.,1.732),a=mod(g,r)-r*.5,b=mod(g-r*.5,r)-r*.5;vec2 hx=dot(a,a)<dot(b,b)?a:b;vec2 id=g-hx;float e=max(abs(hx.x),dot(abs(hx),vec2(.5,.866)));
  float fz=step(.5+.13*sin(t*.4),fbm(vec3(id*.2,q.z*3.))*.75+.28*n.x+.13);float lv=fbm(n*5.+vec3(0.,t*.12,0.));
  vec3 hot=mix(vec3(.75,.1,.0),vec3(1.,.72,.15),smoothstep(.35,.62,lv)),ice=mix(vec3(.3,.68,.95),vec3(.88,.98,1.),fbm(n*7.));em=hot*(1.-fz)*.95;gl=fz;
  return mix(hot*.4,ice,fz)*(1.-.35*smoothstep(.44,.5,e)*fz);}
 if(ty<2.5){float h=fbm(n*3.+1.);vec3 c=mix(vec3(.1,.16,.55),vec3(.55,.3,.85),smoothstep(.3,.65,h+n.y*.25));c=mix(c,vec3(1.,.6,.5),smoothstep(.62,.8,h+n.y*.2));
  float y=n.y+.28*sin(atan(n.x,n.z)*2.+.8),tr=smoothstep(.13,.12,abs(y));float pl=step(.12,fract(atan(n.x,n.z)*9.));c=mix(c,mix(vec3(.35,.17,.1),vec3(.78,.46,.26),pl),tr);em=vec3(.75,.25,1.)*smoothstep(.025,.0,abs(abs(y)-.135))*1.2;return c;}
 if(ty<3.5){vec2 g=(q.xy*.5+.5)*7.,i=floor(g),f=fract(g)-.5;float k=h1(i+q.z*13.),bob=step(.5,fract(t*.18+k*7.));vec3 c=k<.25?vec3(.92,.2,.2):k<.5?vec3(.15,.45,1.):k<.75?vec3(1.,.8,.12):vec3(.15,.74,.32);
  float st=0.;for(int a=0;a<4;a++){vec2 o=vec2(a<2?-.22:.22,(a==0||a==2)?-.22:.22);float r=length(f-o);st+=smoothstep(.15,.13,r);c*=1.-.22*smoothstep(.17,.13,length(f-o-vec2(.03)))*(1.-smoothstep(.15,.13,r));}
  c*=1.+.16*st;c*=1.-.55*smoothstep(.46,.49,max(abs(f.x),abs(f.y)));em=c*.12*bob;return c;}
 if(ty<4.5){float m=9.,m2=9.;vec3 p=n*6.5,i=floor(p);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(float(x),float(y),float(z)),c=i+o;vec3 r=vec3(h3(c+.3),h3(c+7.7),h3(c+13.1));float d=length(o+r-fract(p));if(d<m){m2=m;m=d;}else if(d<m2)m2=d;}
  vec3 c=mix(vec3(.62,.07,.16),vec3(.36,.03,.12),fbm(n*4.));float pf=smoothstep(.47,.4,m+.1*n3(n*22.));return mix(c*(.55+.45*smoothstep(.4,.62,m)),mix(vec3(1.,.96,.84),vec3(.98,.76,.36),smoothstep(.12,.45,m)*.8),pf);}
 if(ty<5.5){vec2 g=(q.xy*.5+.5)*6.,i=floor(g),f=fract(g)-.5;float k=h1(i+q.z*5.);vec3 c=mix(vec3(.22,.66,.2),vec3(.32,.78,.26),mod(i.x+i.y,2.));
  if(k<.2){float r=length(f);c=mix(c,vec3(.98,.76,.16),smoothstep(.42,.4,r));c=mix(c,vec3(.6,.36,.1),smoothstep(.05,.0,abs(r-.32)));c=mix(c,vec3(1.,.98,.92),smoothstep(.22,.2,length(f*vec2(1.2,1.))));}
  else if(k<.32){float b=max(abs(f.x),abs(f.y));c=mix(c,vec3(.85,.14,.14),step(b,.36));c=mix(c,vec3(1.),step(b,.36)*step(.3,b)+step(b,.36)*step(abs(abs(f.x)-abs(f.y)),.04));}
  else c*=1.+.1*smoothstep(.12,.1,length(fract(f*3.)-.5));return c;}
 if(ty<6.5){float h=fbm(n*3.6+9.);vec3 c=mix(vec3(.05,.035,.07),vec3(.2,.13,.17),smoothstep(.35,.7,h));vec2 g=(q.xy*.5+.5)*11.,i=floor(g),f=fract(g)-.5;float k=h1(i+q.z*3.);
  float w=step(.86,k)*step(abs(f.x),.17)*step(abs(f.y),.26)*(1.-step(abs(f.x),.02))*(1.-step(abs(f.y),.02));em=vec3(1.,.55,.2)*w*(.55+.45*sin(t*3.*k+k*60.))*1.5;em+=vec3(.6,.03,.1)*smoothstep(.62,.7,fbm(n*4.+vec3(t*.09)))*.35;return c;}
 vec2 g=(q.xy*.5+.5)*6.,i=floor(g),f=fract(g)-.5;float k=h1(i+q.z*9.),b=max(abs(f.x),abs(f.y));vec3 c=k<.3?vec3(.35,.68,.38):k<.55?vec3(1.,.55,.78):k<.78?vec3(.5,.62,1.):vec3(1.,.83,.45);
 vec2 w=fract(f*7.)-.5;if(k>=.3){float on=step(.45,h1(floor(f*7.)+i));em=vec3(1.,.86,.5)*on*step(max(abs(w.x),abs(w.y)),.24)*step(b,.36)*.75;}
 if(b>.4){c=vec3(.17,.14,.27);float l=min(abs(abs(f.x)-.5),abs(abs(f.y)-.5));em=vec3(0.);c=mix(c,vec3(1.,.95,.7),step(l,.012)*step(.4,fract((f.x+f.y)*7.)));float cr=fract(k*9.+t*.35)-.5;em+=vec3(1.,.3,.4)*smoothstep(.05,.02,length(vec2(abs(f.y)-.45,(f.x-cr)*.6)))*1.4;}
 return c;}
void main(){
 vec2 px=gl_FragCoord.xy;vec2 p=(px-ctr)/rad;float r2=dot(p,p),r=sqrt(r2);vec3 col=vec3(0.);float al=0.;
 vec2 sg=(px+rot*vec2(14.,-8.))/7.,si=floor(sg),sf=fract(sg)-.5;float sh=h1(si);float st=step(.991,sh)*smoothstep(.26,.0,length(sf))*(.45+.55*sin(t*(1.+sh*2.)+sh*90.));col+=vec3(.85,.8,1.)*st;al+=st;
 vec3 L=normalize(vec3(-.55,.6,.62));float zs=-9.;
 if(r2<1.){zs=sqrt(1.-r2);vec3 n=vec3(p,zs),o=ry(rx(n,rot.y),rot.x),em;float g;vec3 c=surf(o,em,g);float df=max(dot(n,L),0.),wr=smoothstep(-.25,.9,dot(n,L));
  vec3 lit=c*(.1+1.05*wr)+em;lit+=g*pow(max(dot(reflect(-L,n),vec3(0,0,1)),0.),42.)*.9;lit+=acc*pow(1.-zs,3.)*(.25+1.1*wr);
  float aa=smoothstep(1.,1.-2.5/rad,r);col=mix(col,lit,aa);al=max(al,aa);}
 float gA=exp(-max(r-1.,0.)*7.)*step(1.,r)*(.35+.65*smoothstep(-.8,.9,dot(normalize(p),L.xy)));col+=acc*gA*.55;al=max(al,gA*.55);
 vec3 N=normalize(vec3(.26,.9,.42));float zr=-(N.x*p.x+N.y*p.y)/N.z,rr=length(vec3(p,zr));float vis=r2<1.?step(zs,zr):1.;
 float w=.018,ring=smoothstep(w,w*.4,abs(rr-1.48));if(ty>1.5&&ty<2.5)ring=max(ring,max(smoothstep(.05,.03,abs(rr-1.68)),smoothstep(w,w*.4,abs(rr-1.86))*.7));
 vec3 e1=normalize(cross(N,vec3(0,0,1))),e2=cross(N,e1),P=vec3(p,zr);float an=atan(dot(P,e2),dot(P,e1)),h=mod(an-t*.55,6.2832)/6.2832;
 float lum=ring*vis*(.28+.95*pow(h,5.));col=mix(col,acc*1.15,clamp(lum,0.,1.));al=max(al,clamp(lum,0.,1.));
 float ta=t*.55;vec3 S=(e1*cos(ta)+e2*sin(ta))*1.48;vec2 d=p-S.xy;float sv=(dot(S.xy,S.xy)<1.&&S.z<0.)?0.:1.;float star=(.0035/(abs(d.x*d.y)*40.+dot(d,d)*1.6+.0022))*smoothstep(.34,.0,length(d))*sv;col+=mix(acc,vec3(1.),.7)*star;al=max(al,min(1.,star));
 al=clamp(al,0.,1.);gl_FragColor=vec4(col*dim,al*dim);}`);
let cur = 0, spin = 0, vel = .22, tilt = -.25, pop = 1, showType = 0, drag = null; const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
$('rail').innerHTML = GAMES.map((g, i) => `<button type="button" role="tab" id="w${i}" aria-selected="${!i}"><i style="background:${g.b}"></i>${g.n}</button>`).join('');
function pick(i, focus) {
  cur = (i + GAMES.length) % GAMES.length; const g = GAMES[cur];
  document.querySelector('.games').style.setProperty('--acc', g.a);
  [...$('rail').children].forEach((b, k) => { b.setAttribute('aria-selected', k === cur); b.tabIndex = k === cur ? 0 : -1; });
  $('info').innerHTML = `<p class="kind">${g.k}</p><h3>${g.n}</h3><p>${g.d}</p><ul>${g.f.map(x => `<li>${x}</li>`).join('')}</ul>` + (g.r ? `<p class="credit">${g.r}</p>` : '') +
    `<div class="code">${g.c ? `<b>${g.c}</b><button class="btn small" type="button" data-copy="${g.c}">Copy code</button>` : '<b>Coming soon</b>'}</div>`;
  $('info').classList.remove('in'); void $('info').offsetWidth; $('info').classList.add('in');
  $('shotimg').src = `img/${g.i}.jpg`; $('shotimg').alt = `${g.n} screenshot`; $('shotcap').textContent = g.c ? 'Screenshot from the island' : 'Screenshot from a build in development';
  vel = calm ? 0 : 13; pop = calm ? 1 : 0; if (calm) showType = cur;
  const b = $('w' + cur); if (focus) b.focus({ preventScroll: true }); if ($('rail').scrollWidth > $('rail').clientWidth) $('rail').scrollTo({ left: b.offsetLeft - $('rail').clientWidth / 2 + 52, behavior: 'smooth' });
  redraw && redraw();
}
let redraw = null;
$('rail').onclick = e => { const b = e.target.closest('button'); if (b) pick(+b.id.slice(1)); };
document.querySelectorAll('[data-world]').forEach(b => b.onclick = () => { pick(+b.dataset.world); const g = $('games'); calm || introId ? g.scrollIntoView() : jump(g); });
$('rail').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(cur + d, true); } };
const spinEl = $('spin');
spinEl.onpointerdown = e => { drag = [e.clientX, e.clientY]; spinEl.setPointerCapture(e.pointerId); };
spinEl.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; spin += dx * .009; vel = dx * .5; tilt = clamp(tilt - dy * .006, -1.2, 1.2); };
spinEl.onpointerup = spinEl.onpointercancel = () => { drag = null; };
if (planet) redraw = loop($('planet'), (dt, t) => {
  const c = $('planet'), d = fit(c, 1.25), a = c.getBoundingClientRect(), b = spinEl.getBoundingClientRect();
  if (!drag) { vel += (.22 - vel) * Math.min(1, dt * 2.6); spin += vel * dt; }
  pop = Math.min(1, pop + dt * 2.1); if (pop > .4) showType = cur;
  const s = pop < .4 ? 1 - ease(pop / .4) * .75 : mix(.25, 1, ease((pop - .4) / .6)), g = GAMES[showType];
  const R = Math.min(b.width * .5, b.height * .4, 250) * s;
  planet.u('res', c.width, c.height); planet.u('ctr', (b.left - a.left + b.width / 2) * d, (a.bottom - b.top - b.height / 2) * d);
  planet.u('rad', R * d); planet.u('rot', -spin, tilt); planet.u('ty', showType); planet.u('t', t % 3600); planet.u('dim', 1); planet.u('acc', ...hex(g.a)); planet.draw();
});
pick(0); vel = .22; pop = 1; $('info').classList.remove('in');

/* ---------- prototypes ---------- */
const gc = $('game'), G = gc.getContext('2d'), keys = {}, ptr = { x: 0, y: 0, down: false }; let W = 0, H = 0, live = false, P = null, pi = 0, parts = [];
const burst = (x, y, c, n = 16, s = 220) => { for (let i = 0; i < n; i++) { const a = rnd(6.283), v = rnd(s, s * .3); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: rnd(.8, .4), c, r: rnd(6, 2) }); } };
const drawParts = dt => { parts = parts.filter(p => (p.l -= dt) > 0); for (const p of parts) { p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; G.globalAlpha = clamp(p.l * 2, 0, 1); G.fillStyle = p.c; G.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); } G.globalAlpha = 1; };
const poly = (c, ...p) => { G.fillStyle = c; G.beginPath(); for (let i = 0; i < p.length; i += 2) G.lineTo(p[i], p[i + 1]); G.closePath(); G.fill(); };
const shade = (h, k) => { const c = hex(h).map(v => Math.round(clamp(v * k, 0, 1) * 255)); return `rgb(${c})`; };
const hud = (a = '', b = '', c = '') => { $('h1').textContent = a; $('h2').textContent = b; $('h3').textContent = c; };
const over = (t, s) => { live = false; P.auto = true; showCover(t, s, 'Play again'); };

/* 1: colour call, after Tile Dash */
const COL = [['Red', '#e8403f'], ['Blue', '#2f7bff'], ['Yellow', '#ffcb2b'], ['Green', '#2fbf5a']], GX = 8, GY = 6;
class Call {
  constructor(auto) { this.auto = auto; this.round = 0; this.me = this.guy(3.5, 2.5, '#ffffff', true); this.bots = ['#ff8ad1', '#8affd6', '#b69bff', '#ffb36b'].map((c, i) => this.guy(1.5 + i * 1.6, 1 + (i * 1.7) % 4, c)); this.next(); }
  guy(x, y, c, me) { return { x, y, c, me, tx: x, ty: y, z: 0, vz: 0, out: false, hop: 0 }; }
  next() { this.round++; this.tiles = Array.from({ length: GX * GY }, () => ({ c: Math.floor(rnd(4)), z: 1.2 })); this.call = this.tiles[Math.floor(rnd(GX * GY))].c; this.ph = 'call'; this.T = this.t = Math.max(1.5, 4.4 - this.round * .2); this.bots.forEach(b => { b.wait = rnd(.9, .2); b.goal = false; }); }
  tile(x, y) { return x < 0 || y < 0 || x >= GX || y >= GY ? null : this.tiles[Math.floor(y) * GX + Math.floor(x)]; }
  seek(b) { let best = 99; for (let i = 0; i < GX * GY; i++) if (this.tiles[i].c === this.call) { const x = i % GX + .5, y = Math.floor(i / GX) + .5, d = Math.hypot(x - b.x, y - b.y) + rnd(1.2); if (d < best) { best = d; b.tx = x + rnd(.25, -.25); b.ty = y + rnd(.25, -.25); } } }
  pr(x, y, z) { const s = this.s; return [W / 2 + (x - y - (GX - GY) / 2) * s, H * .56 + (x + y - (GX + GY) / 2) * s * .52 - z * s]; }
  update(dt) {
    this.s = Math.min(W / 15.5, H / 10.5); this.t -= dt;
    const all = [this.me, ...this.bots];
    if (this.ph === 'call') {
      for (const b of this.bots) if (!b.out && !b.goal && (b.wait -= dt) < 0) { b.goal = true; if (Math.random() < .93 - this.round * .012) this.seek(b); }
      if (this.auto && !this.me.goal) { this.me.goal = true; this.seek(this.me); }
      if (this.t < 0) { this.ph = 'drop'; this.t = 1.5; for (const b of all) if (!b.out) { const q = this.tile(b.x, b.y); if (!q || q.c !== this.call) { if (b.me && this.auto) { const [i] = [this.tiles.findIndex(k => k.c === this.call)]; b.x = b.tx = i % GX + .5; b.y = b.ty = Math.floor(i / GX) + .5; continue; } b.out = true; b.vz = 0; } } }
    } else if (this.t < 0) {
      this.me.goal = false; if (this.me.out) return over('Splash!', `You lasted ${this.round} round${this.round > 1 ? 's' : ''}. In the real Tile Dash, up to 16 players share the floor.`);
      if (this.bots.every(b => b.out)) { if (this.auto) { this.bots.forEach((b, i) => { b.out = false; b.z = 0; b.x = b.tx = 1.5 + i; }); this.round = 0; } else return over('Last one standing', `You outlasted every rival in ${this.round} rounds.`); } this.next();
    }
    if (!this.auto && !this.me.out) { let dx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), dy = (keys.d ? 1 : 0) - (keys.u ? 1 : 0); if (dx || dy) { const a = (dx + dy), b = (dy - dx), l = Math.hypot(a, b) || 1; this.me.tx = clamp(this.me.x + a / l * .5, .2, GX - .2); this.me.ty = clamp(this.me.y + b / l * .5, .2, GY - .2); } }
    for (const b of all) { const dx = b.tx - b.x, dy = b.ty - b.y, l = Math.hypot(dx, dy); if (l > .05 && !b.out) { const v = Math.min(l, 4.3 * dt); b.x += dx / l * v; b.y += dy / l * v; b.hop += dt * 13; } else b.hop = 0; if (b.out && b.z > -5) { b.vz -= 14 * dt; const z0 = b.z; b.z += b.vz * dt; if (z0 > -2.2 && b.z <= -2.2) { const [x, y] = this.pr(b.x, b.y, -2.2); burst(x, y, '#9fe8ff', 22); } } }
    for (const q of this.tiles) { const goal = this.ph === 'drop' && q.c !== this.call ? -3.4 : 0; q.z += (goal - q.z) * Math.min(1, dt * (goal ? 5 : 8)); }
  }
  box(x, y, z, w, h, c) { const [ax, ay] = this.pr(x, y, z + h), [bx, by] = this.pr(x + w, y, z + h), [cx, cy] = this.pr(x + w, y + w, z + h), [dx, dy] = this.pr(x, y + w, z + h), k = h * this.s; poly(c, ax, ay, bx, by, cx, cy, dx, dy); poly(shade(c, .74), dx, dy, cx, cy, cx, cy + k, dx, dy + k); poly(shade(c, .56), cx, cy, bx, by, bx, by + k, cx, cy + k); }
  draw(t) {
    const g = G.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b4fd0'); g.addColorStop(1, '#0b9bd6'); G.fillStyle = g; G.fillRect(0, 0, W, H);
    G.strokeStyle = 'rgba(255,255,255,.22)'; G.lineWidth = 3; for (let i = 0; i < 26; i++) { const x = (i * 197 + t * 22) % (W + 80) - 40, y = (i * 83) % H; G.beginPath(); G.moveTo(x, y); G.quadraticCurveTo(x + 14, y - 7 * Math.sin(t * 2 + i), x + 28, y); G.stroke(); }
    const ppl = [this.me, ...this.bots].filter(b => b.z > -3.2);
    for (let d = 0; d < GX + GY - 1; d++) for (let y = Math.max(0, d - GX + 1); y <= Math.min(d, GY - 1); y++) {
      const x = d - y, q = this.tiles[y * GX + x]; G.globalAlpha = clamp(1 + (q.z + 2) * .8, 0, 1);
      if (q.z > -3.2) { const c = COL[q.c][1]; this.box(x + .02, y + .02, q.z - .5, .96, .5, c); for (const [a, b] of [[.28, .28], [.72, .28], [.28, .72], [.72, .72]]) { const [sx, sy] = this.pr(x + a, y + b, q.z + .05); G.fillStyle = shade(c, .8); G.beginPath(); G.ellipse(sx, sy + 2.5, this.s * .15, this.s * .08, 0, 0, 7); G.fill(); G.fillStyle = shade(c, 1.18); G.beginPath(); G.ellipse(sx, sy, this.s * .15, this.s * .08, 0, 0, 7); G.fill(); } } G.globalAlpha = 1;
      for (const b of ppl) if (Math.floor(clamp(b.x, 0, GX - .01)) === x && Math.floor(clamp(b.y, 0, GY - .01)) === y) this.person(b);
    }
    drawParts(this.dt || 0); const c = COL[this.call], w = Math.min(330, W * .56), x = W / 2 - w / 2, y = H * .035;
    if (live || this.auto) { poly('#0a0522', x + 14, y, x + w, y, x + w - 14, y + 56, x, y + 56); poly(c[1], x + 20, y + 6, x + 20 + (w - 40) * (this.ph === 'call' ? clamp(this.t / this.T, 0, 1) : 0), y + 6, x + 12 + (w - 40) * (this.ph === 'call' ? clamp(this.t / this.T, 0, 1) : 0), y + 50, x + 12, y + 50); G.fillStyle = '#fff'; G.font = '700 25px Sora'; G.textAlign = 'center'; G.strokeStyle = '#0a0522'; G.lineWidth = 6; G.lineJoin = 'round'; const s = this.ph === 'call' ? `Find ${c[0].toLowerCase()}` : 'Drop!'; G.strokeText(s, W / 2, y + 38); G.fillText(s, W / 2, y + 38); }
  }
  person(b) { const [x, y] = this.pr(b.x, b.y, b.z + Math.abs(Math.sin(b.hop)) * .16), s = this.s; G.fillStyle = 'rgba(0,0,0,.28)'; if (!b.out) { G.beginPath(); G.ellipse(x, y, s * .26, s * .13, 0, 0, 7); G.fill(); } G.fillStyle = '#29215a'; G.fillRect(x - s * .17, y - s * .36, s * .15, s * .36); G.fillRect(x + s * .02, y - s * .36, s * .15, s * .36); G.fillStyle = b.c; G.beginPath(); G.roundRect(x - s * .25, y - s * .86, s * .5, s * .54, s * .07); G.fill(); G.fillStyle = '#ffd39c'; G.beginPath(); G.roundRect(x - s * .19, y - s * 1.24, s * .38, s * .38, s * .1); G.fill(); G.fillRect(x - s * .1, y - s * 1.31, s * .2, s * .09); G.fillStyle = '#29215a'; G.fillRect(x - s * .09, y - s * 1.09, s * .05, s * .09); G.fillRect(x + s * .05, y - s * 1.09, s * .05, s * .09); if (b.me) poly('#8a1ff5', x - s * .16, y - s * 1.72, x + s * .16, y - s * 1.72, x, y - s * 1.46); }
  hud() { hud('Round ' + this.round, '', `Rivals left: ${this.bots.filter(b => !b.out).length}`); }
  tap() { let best = 9; for (let i = 0; i < GX * GY; i++) { const x = i % GX + .5, y = Math.floor(i / GX) + .5, [a, b] = this.pr(x, y, 0), d = Math.hypot(a - ptr.x, (b - ptr.y) * 1.8) / this.s; if (d < best) { best = d; this.me.tx = x; this.me.ty = y; } } }
}

/* 2: lane ride, after Water Rider */
class Ride {
  constructor(auto) { this.auto = auto; this.lane = 0; this.x = 0; this.d = 0; this.v = 15; this.coins = 0; this.o = []; this.nz = 30; this.tilt = 0; this.hit = 0; this.isl = Array.from({ length: 9 }, (_, i) => ({ s: i % 2 ? 1 : -1, x: rnd(15, 7), z: i * 9 + 5, h: rnd(3, 1.4) })); }
  p(x, y, z) { const k = 1 / (z * .16 + 1), hz = H * .37; return [W / 2 + (x - this.x * .35) * W * .3 * k * Math.min(1, H * 1.7 / W + .15), hz + (H * .56 - y * H * .3) * k, k]; }
  steer(d) { this.lane = clamp(this.lane + d, -1, 1); }
  update(dt) {
    this.v = Math.min(36, this.v + dt * .35); const dz = this.v * dt; this.d += dz; this.nz -= dz; this.hit = Math.max(0, this.hit - dt);
    while (this.nz < 0) { const free = Math.floor(rnd(3)) - 1, type = Math.random(); for (const l of [-1, 0, 1]) if (l !== free && Math.random() < .72) this.o.push({ l, z: 62, k: type < .4 ? 'rock' : type < .75 ? 'buoy' : 'log' }); for (let i = 0; i < 5; i++) this.o.push({ l: free, z: 57 + i * 2.2, k: 'coin' }); this.nz += rnd(19, 14); }
    if (this.auto) { const danger = l => this.o.some(o => o.k !== 'coin' && o.l === l && o.z > 0 && o.z < 13); if (danger(this.lane)) { const s = [this.lane - 1, this.lane + 1].filter(l => Math.abs(l) < 2 && !danger(l)); if (s.length) this.lane = s[0]; } }
    const px = this.x; this.x += (this.lane - this.x) * Math.min(1, dt * 9); this.tilt += ((this.x - px) / Math.max(dt, .001) * .1 - this.tilt) * Math.min(1, dt * 12);
    for (const o of this.o) { o.z -= dz; if (!o.done && o.z < 1.1 && o.z > -.6 && Math.abs(o.l - this.x) < .45) { o.done = true; const [x, y] = this.p(this.x, .1, 0); if (o.k === 'coin') { this.coins++; burst(x, y - 20, '#ffd84f', 6, 160); } else if (!this.auto) { burst(x, y, '#dff8ff', 40, 420); return over('Wipeout!', `${Math.round(this.d)} metres and ${this.coins} coins. In the real Water Rider, coins buy new boats and upgrades.`); } } }
    this.o = this.o.filter(o => o.z > -2 && !(o.done && o.k === 'coin')); for (const s of this.isl) { s.z -= dz * .8; if (s.z < -3) { s.z += 80; s.x = rnd(15, 7); } }
  }
  draw(t) {
    const hz = H * .37; let g = G.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#3a1f9e'); g.addColorStop(.6, '#c65bd6'); g.addColorStop(1, '#ffb58a'); G.fillStyle = g; G.fillRect(0, 0, W, hz + 1);
    G.fillStyle = '#fff1d8'; G.beginPath(); G.arc(W * .5 - this.x * 20, hz, H * .13, Math.PI, 0); G.fill();
    G.fillStyle = '#7b3fbf'; for (let i = 0; i < 7; i++) { const x = W * (i / 6) - this.x * 26; G.beginPath(); G.moveTo(x - W * .13, hz + 1); G.lineTo(x, hz - H * (.06 + .06 * ((i * 37) % 5) / 5)); G.lineTo(x + W * .13, hz + 1); G.fill(); }
    g = G.createLinearGradient(0, hz, 0, H); g.addColorStop(0, '#ff9fb0'); g.addColorStop(.12, '#3fa9d9'); g.addColorStop(1, '#0561ad'); G.fillStyle = g; G.fillRect(0, hz, W, H - hz);
    G.strokeStyle = 'rgba(255,255,255,.34)'; for (let i = 0; i < 46; i++) { const z = ((i * 1.5 - this.d) % 66 + 66) % 66, x = ((i * 73) % 41 - 20) * .42, [a, b, k] = this.p(x, 0, z); G.lineWidth = 5 * k; G.beginPath(); G.moveTo(a - 60 * k, b); G.quadraticCurveTo(a, b - 14 * k, a + 60 * k, b); G.stroke(); }
    G.strokeStyle = 'rgba(255,255,255,.28)'; G.setLineDash([14, 20]); G.lineDashOffset = this.d * 14; G.lineWidth = 2; for (const l of [-.5, .5]) { const a = this.p(l, 0, 0), b = this.p(l, 0, 60); G.beginPath(); G.moveTo(a[0], a[1]); G.lineTo(b[0], b[1]); G.stroke(); } G.setLineDash([]);
    const L = [...this.isl.map(s => ({ ...s, k: 'isl' })), ...this.o].sort((a, b) => b.z - a.z); for (const o of L) if (o.z > -1.6) this.thing(o, t);
    this.ski(t); drawParts(this.dt || 0);
  }
  thing(o, t) {
    const [x, y, k] = this.p(o.k === 'isl' ? o.s * o.x * .55 : o.l, 0, o.z), s = H * .2 * k; G.globalAlpha = clamp((62 - o.z) / 8, 0, 1);
    if (o.k !== 'coin') { G.fillStyle = 'rgba(255,255,255,.55)'; G.beginPath(); G.ellipse(x, y, s * (o.k === 'isl' ? 2.1 : .62), s * (o.k === 'isl' ? .3 : .14), 0, 0, 7); G.fill(); }
    if (o.k === 'isl') { G.fillStyle = '#f6dca0'; G.beginPath(); G.ellipse(x, y, s * 1.8, s * .3, 0, Math.PI, 0); G.fill(); poly('#7b4a2c', x - s * .06, y - s * .2, x + s * .08, y - s * .2, x + s * .34, y - s * o.h, x + s * .24, y - s * o.h); G.fillStyle = '#1f9d57'; for (let i = 0; i < 6; i++) { const a = i * 1.05 + .2; G.beginPath(); G.ellipse(x + s * .3 + Math.cos(a) * s * .5, y - s * o.h + Math.sin(a) * s * .2, s * .55, s * .13, a * .6 - .5, 0, 7); G.fill(); } }
    if (o.k === 'rock') { poly('#5b5470', x - s * .5, y, x - s * .3, y - s * .6, x + s * .05, y - s * .85, x + s * .42, y - s * .42, x + s * .52, y); poly('#8f88a8', x - s * .3, y - s * .6, x + s * .05, y - s * .85, x + s * .02, y - s * .3, x - s * .28, y - s * .1); }
    if (o.k === 'buoy') { const b = Math.sin(t * 3 + o.l) * s * .05; poly('#e8403f', x - s * .34, y + b, x + s * .34, y + b, x + s * .12, y - s * .9 + b, x - s * .12, y - s * .9 + b); poly('#fff', x - s * .245, y - s * .38 + b, x + s * .245, y - s * .38 + b, x + s * .18, y - s * .64 + b, x - s * .18, y - s * .64 + b); G.fillStyle = '#ffd84f'; G.beginPath(); G.arc(x, y - s * .98 + b, s * .11, 0, 7); G.fill(); }
    if (o.k === 'log') { G.fillStyle = '#8a5530'; G.beginPath(); G.roundRect(x - s * .6, y - s * .34, s * 1.2, s * .34, s * .16); G.fill(); G.fillStyle = '#d9a26a'; G.beginPath(); G.ellipse(x + s * .5, y - s * .17, s * .1, s * .17, 0, 0, 7); G.fill(); }
    if (o.k === 'coin') { const w = Math.abs(Math.cos(t * 4 + o.z)) * s * .2 + 1, cy = y - s * .4; G.fillStyle = '#c98a10'; G.beginPath(); G.ellipse(x, cy + s * .02, w + s * .03, s * .25, 0, 0, 7); G.fill(); G.fillStyle = '#ffd84f'; G.beginPath(); G.ellipse(x, cy, w, s * .22, 0, 0, 7); G.fill(); }
    G.globalAlpha = 1;
  }
  ski(t) {
    const [x, y] = this.p(this.x, 0, .5), s = H * .17, b = Math.sin(t * 5) * 3; G.fillStyle = 'rgba(255,255,255,.75)'; for (const d of [-1, 1]) { G.beginPath(); G.moveTo(x + d * s * .15, y); G.quadraticCurveTo(x + d * s * .7, y + s * .3, x + d * s * (1.5 + .1 * Math.sin(t * 20)), H + 10); G.lineTo(x + d * s * .5, H + 10); G.closePath(); G.fill(); }
    G.save(); G.translate(x, y + b); G.rotate(clamp(this.tilt, -.4, .4)); poly('#e9e6f7', -s * .4, 0, -s * .5, -s * .3, -s * .24, -s * .52, s * .24, -s * .52, s * .5, -s * .3, s * .4, 0); poly('#8a1ff5', -s * .46, -s * .2, s * .46, -s * .2, s * .4, 0, -s * .4, 0); poly('#241250', -s * .16, -s * .5, s * .16, -s * .5, s * .2, -s * .24, -s * .2, -s * .24);
    G.fillStyle = '#ff8a3d'; G.beginPath(); G.roundRect(-s * .22, -s * 1.02, s * .44, s * .58, s * .12); G.fill(); G.strokeStyle = '#ffd39c'; G.lineWidth = s * .11; G.lineCap = 'round'; G.beginPath(); G.moveTo(-s * .2, -s * .9); G.lineTo(-s * .4, -s * .58); G.moveTo(s * .2, -s * .9); G.lineTo(s * .4, -s * .58); G.stroke(); G.fillStyle = '#2b1a5c'; G.beginPath(); G.arc(0, -s * 1.18, s * .2, 0, 7); G.fill(); G.restore();
  }
  hud() { hud(Math.round(this.d) + ' m', '', this.coins + ' coins'); }
  tap() { this.steer(ptr.x < W / 2 ? -1 : 1); }
}

/* 3: freeze the sun, after Cool the Sun */
class Freeze {
  constructor(auto) { this.auto = auto; this.t = 40; this.water = 1; this.dry = false; this.cells = []; const N = 9; for (let q = -N; q <= N; q++) for (let r = -N; r <= N; r++) { const x = Math.sqrt(3) * (q + r / 2), y = 1.5 * r; if (Math.hypot(x, y) < N * 1.5 - .4) this.cells.push({ x: x / (N * 1.5), y: y / (N * 1.5), f: 0 }); } this.pct = 0; this.shake = 0; }
  update(dt, t) {
    this.R = Math.min(H * .36, W * .4); this.cx = W / 2 + Math.sin(t * .5) * W * .03; this.cy = H * .46; this.t -= this.auto ? 0 : dt;
    if (this.auto) { ptr.ax = this.cx + Math.cos(t * .9) * this.R * (.3 + .6 * Math.abs(Math.sin(t * .37))); ptr.ay = this.cy + Math.sin(t * 1.1) * this.R * .8; }
    this.px = this.auto ? ptr.ax : ptr.x; this.py = this.auto ? ptr.ay : ptr.y; const want = this.auto ? !this.dry : ptr.down || keys.f; this.on = want && !this.dry;
    if (this.on) { this.water -= dt * .24; if (this.water <= 0) { this.water = 0; this.dry = true; } } else { this.water = Math.min(1, this.water + dt * .62); if (this.water > .3) this.dry = false; }
    let n = 0; const rr = .2; for (const c of this.cells) { const d = Math.hypot(this.cx + c.x * this.R - this.px, this.cy + c.y * this.R - this.py) / this.R; if (this.on && d < rr) c.f = Math.min(1, c.f + dt * 4.2 * (1.2 - d / rr)); else if (c.f < 1) c.f = Math.max(0, c.f - dt * .22); if (c.f >= 1) n++; } this.pct = n / this.cells.length;
    if (this.on && Math.random() < .7) burst(this.px, this.py, '#c9f3ff', 2, 150);
    if (this.pct > .985) { if (this.auto) this.cells.forEach(c => c.f = 0); else { burst(this.cx, this.cy, '#dff8ff', 80, 500); return over('Sun frozen!', `Done with ${Math.ceil(this.t)} seconds left. In the real game, the whole server freezes 2,562 cells together.`); } }
    if (this.t <= 0) over('Too hot!', `You cooled ${Math.round(this.pct * 100)}% of the Sun. Let go sooner to refill, then aim at the orange cells.`);
  }
  draw(t) {
    G.fillStyle = '#0d0630'; G.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { G.globalAlpha = .4 + .5 * Math.sin(t * 2 + i); G.fillStyle = '#fff'; G.fillRect((i * 151) % W, (i * 89) % H, 2, 2); } G.globalAlpha = 1;
    const { R, cx, cy } = this, hot = 1 - this.pct; let g = G.createRadialGradient(cx, cy, R * .8, cx, cy, R * 1.7); g.addColorStop(0, `rgba(255,${120 + 100 * this.pct},${40 + 200 * this.pct},.75)`); g.addColorStop(1, 'rgba(255,90,20,0)'); G.fillStyle = g; G.fillRect(0, 0, W, H);
    G.fillStyle = hot > .5 ? '#ff7a1c' : '#ffb05c'; G.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * 6.2832, k = R * (1.03 + hot * (.09 * Math.sin(a * 9 + t * 3) * Math.sin(a * 4 - t * 2) + .05)); G.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); } G.fill();
    const s = R / 13.5; for (const c of this.cells) { const x = cx + c.x * R, y = cy + c.y * R, h = .5 + .5 * Math.sin(c.x * 9 + t * 1.6) * Math.sin(c.y * 8 - t); G.fillStyle = c.f >= 1 ? `rgb(${130 + 70 * h},${215 + 25 * h},255)` : `rgb(${mix(255, 150, c.f)},${mix(110 + 90 * h, 210, c.f)},${mix(20 + 30 * h, 245, c.f)})`; G.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + .5236; G.lineTo(x + Math.cos(a) * s * .96, y + Math.sin(a) * s * .96); } G.fill(); }
    const e = R * .17, my = this.pct > .6; for (const d of [-1, 1]) { G.fillStyle = '#fff'; G.beginPath(); G.arc(cx + d * R * .33, cy - R * .08, e, 0, 7); G.fill(); const a = Math.atan2(this.py - cy, this.px - cx); G.fillStyle = '#2a0f3e'; G.beginPath(); G.arc(cx + d * R * .33 + Math.cos(a) * e * .4, cy - R * .08 + Math.sin(a) * e * .4, e * .5, 0, 7); G.fill(); G.strokeStyle = '#2a0f3e'; G.lineWidth = R * .06; G.lineCap = 'round'; G.beginPath(); G.moveTo(cx + d * R * .52, cy - R * (my ? .32 : .4)); G.lineTo(cx + d * R * .14, cy - R * (my ? .36 : .24)); G.stroke(); }
    G.beginPath(); if (my) G.arc(cx, cy + R * .24, R * .2, .2, 2.94); else G.arc(cx, cy + R * .48, R * .2, 3.5, 5.92); G.stroke();
    const gx = W / 2 + (this.px - W / 2) * .25, gy = H + 4, a = Math.atan2(this.py - gy, this.px - gx);
    if (this.on) { const L = Math.hypot(this.px - gx, this.py - gy); for (let i = 0; i < 3; i++) { G.strokeStyle = ['rgba(60,150,255,.55)', 'rgba(120,215,255,.8)', '#f2fdff'][i]; G.lineWidth = [22, 13, 5][i]; G.beginPath(); for (let k = 0; k <= 16; k++) { const f = .12 + k / 16 * .88, o = Math.sin(f * 16 - t * 32) * 5 * f; G.lineTo(gx + Math.cos(a) * L * f - Math.sin(a) * o, gy + Math.sin(a) * L * f + Math.cos(a) * o); } G.stroke(); } }
    G.save(); G.translate(gx, gy); G.rotate(a); const u = Math.min(H * .1, 46); G.fillStyle = '#ece8fb'; G.beginPath(); G.roundRect(-u, -u * .42, u * 2.9, u * .84, u * .2); G.fill(); G.fillStyle = '#8a1ff5'; G.fillRect(u * 1.55, -u * .54, u * .4, u * 1.08); G.fillStyle = '#ff8a3d'; G.fillRect(u * 1.95, -u * .3, u * .5, u * .6); G.fillStyle = '#241250'; G.beginPath(); G.arc(u * .7, -u * .62, u * .56, 0, 7); G.fill(); G.fillStyle = '#5ad1ff'; G.beginPath(); const f = Math.PI * this.water; G.arc(u * .7, -u * .62, u * .46, Math.PI / 2 - f, Math.PI / 2 + f); G.fill(); G.restore();
    if (!this.auto) { G.strokeStyle = '#fff'; G.lineWidth = 3; G.beginPath(); G.arc(this.px, this.py, R * .2, 0, 7); G.stroke(); }
    const bw = Math.min(260, W * .5), bx = W / 2 - bw / 2, by = 18; poly('#0a0522', bx + 8, by, bx + bw, by, bx + bw - 8, by + 20, bx, by + 20); poly(this.dry ? '#ff5a4d' : '#5ad1ff', bx + 10, by + 4, bx + 10 + (bw - 16) * this.water, by + 4, bx + 5 + (bw - 16) * this.water, by + 16, bx + 5, by + 16); drawParts(this.dt || 0);
  }
  hud() { hud(Math.round(this.pct * 100) + '% cooled', '', Math.max(0, Math.ceil(this.t)) + ' s'); }
  tap() { }
}
const PROTO = [
  { n: 'Colour Call', C: Call, g: 'Tile Dash', h: 'A colour is called. Get to a matching tile before time runs out, because every other tile drops into the water.', k: 'Move with the arrow keys or WASD, or tap a tile to run to it. You have the purple marker.' },
  { n: 'Lane Ride', C: Ride, g: 'Water Rider', h: 'Your jet ski rides on its own. Switch lanes to dodge rocks, buoys and logs, and collect the coin trails.', k: 'Left and right arrow keys, or tap the left or right side of the screen.' },
  { n: 'Freeze the Sun', C: Freeze, g: 'Cool the Sun', h: 'Spray every cell of the angry Sun until it freezes. Your tank refills when you let go. You have 40 seconds.', k: 'Aim with the mouse or finger and hold to spray.' }
];
function showCover(t, s, b) { $('gover').hidden = false; $('gtitle').textContent = t; $('ghow').textContent = s; $('gstart').textContent = b; hud(); }
function choose(i) { pi = i; live = false; parts = []; P = new PROTO[i].C(true); [...$('ptabs').children].forEach((b, k) => b.setAttribute('aria-selected', k === i)); showCover(PROTO[i].n, PROTO[i].h, 'Play'); $('ghint').textContent = `${PROTO[i].k} Based on our island ${PROTO[i].g}.`; }
$('ptabs').innerHTML = PROTO.map((p, i) => `<button type="button" role="tab" id="pt${i}">${p.n}</button>`).join('');
$('ptabs').onclick = e => { const b = e.target.closest('button'); if (b) choose(+b.id.slice(2)); };
$('gstart').onclick = () => { parts = []; P = new PROTO[pi].C(false); live = true; $('gover').hidden = true; ptr.down = false; ptr.x = W / 2; ptr.y = H * .45; gc.focus({ preventScroll: true }); kick(); };
const KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd', ' ': 'f' };
gc.onkeydown = e => { const k = KEY[e.key]; if (!k || !live) return; e.preventDefault(); if (!e.repeat && P.steer) P.steer({ l: -1, r: 1 }[k] || 0); keys[k] = true; };
gc.onkeyup = e => { const k = KEY[e.key]; if (k) keys[k] = false; }; gc.onblur = () => { for (const k in keys) keys[k] = false; ptr.down = false; };
const at = e => { const r = gc.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; };
gc.onpointerdown = e => { at(e); ptr.down = true; gc.setPointerCapture(e.pointerId); if (live) P.tap(); }; gc.onpointermove = at; gc.onpointerup = gc.onpointercancel = () => { ptr.down = false; };
let kid = 0;
const frame = (dt, t) => { const d = fit(gc, 2); W = gc.clientWidth; H = gc.clientHeight; if (!W) return; G.setTransform(d, 0, 0, d, 0, 0); const q = P; q.dt = dt; q.update(dt || .001, t); q.draw(t); if (live) q.hud(); };
const kickOnce = loop(gc, frame);
/* people who prefer less motion still get to play once they press Play */
function kick() { if (!calm || kid) return; let l = performance.now(); const s = n => { frame(Math.min(.05, (n - l) / 1000), n / 1000); l = n; kid = live ? requestAnimationFrame(s) : 0; }; kid = requestAnimationFrame(s); }
choose(0);

/* ---------- planner ---------- */
const PACK = [
  { n: 'Free design document', p: 0, d: 'Ready in 5 to 7 working days', s: 'Start here if you only have an idea', l: ['Gameplay, progression and economy', 'Map and interface plan', 'Scope and a fixed build quote', 'Two rounds of revisions'] },
  { n: 'Prototype', p: 750, d: 'Built in 3 to 5 days', s: 'Test your core idea in Fortnite', l: ['Your core idea, playable in a private version', 'A playtest session', 'A clear go, change or stop recommendation', 'Becomes the base of the full build'] },
  { n: 'Mini-game', p: 2500, d: 'Built in up to 10 days', s: 'One strong idea on one themed map', l: ['One core loop, one themed map or hub', 'Up to 4 custom Verse systems', 'Menus and on-screen displays in your style', 'Publishing support and 14 days of bug fixes'] },
  { n: 'Simulator', p: 4000, d: 'Built in up to 15 days', s: 'Upgrades, economy and rebirths', l: ['Full design and economy plan', 'Up to 10 custom Verse systems', 'Custom environment and interface kit', '30 days of bug fixes after launch'] },
  { n: 'Multiplayer game', p: 5500, d: 'Built in up to 15 days', s: 'Rounds, races, teams or co-op', l: ['Full design and economy plan', 'Up to 10 custom Verse systems', 'Custom environment and interface kit', '30 days of bug fixes after launch'] },
  { n: 'Flagship game', p: 9000, d: 'Built in up to 20 days', s: 'An original world with a launch trailer', l: ['Concept, game design and technical design', 'Custom 3D assets and original characters', 'A 30 to 45 second launch trailer', 'Update plan for the first three months'] },
  { n: 'Work on my live island', p: 0, d: 'Timing comes with your quote', s: 'Fix, redesign or extend it', work: 1 }
];
const GENRE = ['Racing', 'Obby', 'Party', 'Simulator', 'Tycoon', 'Open world', 'Horror', 'Not sure yet'];
const WORK = [['Optimisation audit', 300], ['Custom Verse system', 300], ['Interface package', 400], ['Environment: one zone', 600], ['Island redesign', 1200], ['Environment: full map', 1500]];
const money = v => '$' + v.toLocaleString('en-US');
$('o-pack').innerHTML = PACK.map((p, i) => `<label><input type="radio" name="pack" id="k${i}" value="${i}" ${i === 3 ? 'checked' : ''}><b>${p.n}</b><small>${p.s}</small></label>`).join('');
$('o-genre').innerHTML = GENRE.map((g, i) => `<label><input type="radio" name="genre" id="ge${i}" value="${g}" ${i === 3 ? 'checked' : ''}>${g}</label>`).join('');
$('o-work').innerHTML = WORK.map(([n, p], i) => `<label><input type="checkbox" name="work" id="wk${i}" value="${i}" ${i ? '' : 'checked'}><b>${n}</b><small>From ${money(p)}</small></label>`).join('');
let shown = 4000, planText = '', planMsg = '', planned = '', priceId = 0;
function plan() {
  const p = PACK[+document.querySelector('[name=pack]:checked').value], ge = document.querySelector('[name=genre]:checked').value, w = [...document.querySelectorAll('[name=work]:checked')].map(x => WORK[+x.value]), on = $('o-live').checked;
  $('f-genre').hidden = !!p.work; $('f-work').hidden = !p.work;
  const total = p.work ? w.reduce((s, x) => s + x[1], 0) : p.p, list = p.work ? (w.length ? w.map(x => `${x[0]}, from ${money(x[1])}`) : ['Choose at least one item to see a price']) : p.l;
  $('t-name').textContent = p.n; $('t-days').textContent = p.d; $('t-list').innerHTML = list.map(x => `<li>${x}</li>`).join(''); $('t-live').textContent = on ? 'plus from $750 a month for live operations' : '';
  const from = shown, t0 = performance.now(); shown = total; cancelAnimationFrame(priceId);
  const label = v => v || p.work ? money(Math.round(v)) : 'Free';
  const s = n => { const k = calm ? 1 : clamp((n - t0) / 450, 0, 1); $('t-price').textContent = k < 1 ? money(Math.round(mix(from, total, ease(k)))) : label(total); if (k < 1) priceId = requestAnimationFrame(s); }; $('t-price').textContent = label(total); if (from !== total) priceId = requestAnimationFrame(s);
  const idea = $('o-idea').value.trim(), facts = [`I would like to plan: ${p.n}`, ...(p.work ? (w.length ? ['Work: ' + w.map(x => x[0]).join(', ')] : []) : [`Kind of game: ${ge}`, `Time: ${p.d.replace(/^(Built|Ready) in /, '')}`]), ...(p.work && !w.length ? [] : [`Starting price: ${label(total)}`]), ...(on ? ['Monthly live operations: yes, from $750 a month'] : [])].join('\n');
  planText = `Hello AstraVision,\n\n${facts}\n\nMy idea: ${idea || '(I will describe it here)'}\n`; planMsg = facts + (idea ? `\n\nMy idea: ${idea}` : '');
}
$('pform').addEventListener('input', plan); $('pform').onsubmit = e => e.preventDefault(); $('t-copy').onclick = () => copy(planText, 'Plan copied. Paste it into an email.');
plan();
const hot = window.claude?.hot, fields = () => [...document.querySelectorAll('#pform input,#pform textarea')];
$('pform').addEventListener('input', () => hot?.snapshot?.(() => fields().map(f => [f.id, f.type === 'textarea' ? f.value : f.checked])));
hot?.ready?.(d => { if (Array.isArray(d)) { for (const [i, v] of d) { const f = $(i); if (f) f.type === 'textarea' ? f.value = v : f.checked = v; } plan(); } });

/* ---------- contact form: Web3Forms emails it to us, so no mail app opens. Without JavaScript the form still posts to the same address ---------- */
const enq = $('enquiry'), sendBtn = enq.querySelector('[type=submit]'); let sending = false;
const say = (m, bad) => { $('f-status').textContent = m; $('f-status').classList.toggle('bad', !!bad); };
/* the idea box grows with its text, so a whole plan can be read without scrolling inside it */
const grow = () => { const m = $('f-msg'); if (m.scrollHeight > m.clientHeight) m.style.height = Math.max(m.offsetHeight, Math.min(m.scrollHeight + 2, 460)) + 'px'; };
enq.noValidate = true;
$('f-type').insertAdjacentHTML('beforeend', [...PACK.map(p => p.n), 'Monthly live operations'].map(n => `<option>${n}</option>`).join(''));
/* "Send this plan": put the plan in the form and keep anything the visitor already wrote there */
$('t-send').addEventListener('click', () => {
  const m = $('f-msg'), old = m.value.trim();
  m.value = !old ? planMsg : planned && old.includes(planned) ? old.replace(planned, () => planMsg) : planMsg + '\n\n' + old;
  planned = planMsg; grow(); $('f-type').value = PACK[+document.querySelector('[name=pack]:checked').value].n; say('');
  if (!matchMedia('(hover:none)').matches) setTimeout(() => $('f-name').focus({ preventScroll: true }), calm ? 0 : 950);
});
enq.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); grow(); });
enq.addEventListener('submit', async e => {
  e.preventDefault(); if (sending) return;
  const d = Object.fromEntries([...new FormData(enq)].map(([k, v]) => [k, v.trim()]));
  const wrong = !d.name ? ['f-name', 'Please add your name.'] : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email) ? ['f-email', 'Please add a working email address, so we can reply.'] : !d.message ? ['f-msg', 'Please add a few lines about your idea.'] : null;
  if (wrong) { say(wrong[1], true); $(wrong[0]).setAttribute('aria-invalid', 'true'); $(wrong[0]).focus(); return; }
  if (d.botcheck) return;
  d.subject = `Project enquiry: ${d.project_type} - ${d.name}${d.company ? ` (${d.company})` : ''}`;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000), text = sendBtn.textContent;
  sending = true; sendBtn.setAttribute('aria-disabled', 'true'); sendBtn.textContent = 'Sending...'; say('');
  try {
    const r = await fetch(enq.action, { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(d) });
    if (String((await r.json()).success) !== 'true') throw new Error('not sent');
    enq.reset(); planned = ''; $('f-msg').style.height = ''; say(`Thanks, ${d.name}! Your message has been sent. We reply within 24 hours.`);
  } catch { say("Sorry, it didn't send. Please email us at astravisionx@gmail.com.", true); }
  clearTimeout(timer); sending = false; sendBtn.removeAttribute('aria-disabled'); sendBtn.textContent = text;
});

/* ---------- menu button on phones and tablets: opens the links of the top bar as a panel ---------- */
const topBar = $('nav'), burger = $('burger');
const openMenu = on => { topBar.classList.toggle('open', on); burger.setAttribute('aria-expanded', on); document.body.classList.toggle('lock', on); };
burger.hidden = false;
burger.onclick = () => openMenu(!topBar.classList.contains('open'));
/* a link, the "Plan your game" button or a tap beside the panel closes it */
topBar.addEventListener('click', e => { if (topBar.classList.contains('open') && (e.target === topBar || e.target.closest('a'))) openMenu(false); });
topBar.addEventListener('focusout', e => { if (topBar.classList.contains('open') && e.relatedTarget && !topBar.contains(e.relatedTarget)) openMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && topBar.classList.contains('open')) { openMenu(false); burger.focus(); } });
matchMedia('(min-width:1001px)').addEventListener('change', () => { if (topBar.classList.contains('open')) openMenu(false); });

/* a direct link, such as /#contact or the /#work link in our PDFs, opens its section at once instead of scrolling down from the top */
if (location.hash.length > 1) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView({ behavior: 'instant' }); }

/* ---------- light that follows the pointer on cards; team photos gain colour in view on touch screens ---------- */
document.querySelectorAll('.svc article,.six>div').forEach(c => c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--x', e.clientX - r.left + 'px'); c.style.setProperty('--y', e.clientY - r.top + 'px'); }));
if (matchMedia('(hover:none)').matches) { const crewSeen = new IntersectionObserver(l => l.forEach(x => x.target.classList.toggle('lit', x.isIntersecting)), { rootMargin: '-38% 0px -38% 0px' }); document.querySelectorAll('.crew img').forEach(i => crewSeen.observe(i)); }

/* ---------- process line draws itself as you scroll ---------- */
if (!calm) { const pa = $('path'), f = () => { const r = pa.getBoundingClientRect(); pa.style.setProperty('--p', clamp((innerHeight * .95 - r.top) / (innerHeight * .5 + r.height * .4), 0, 1)); }; addEventListener('scroll', f, { passive: true }); f(); }
}
