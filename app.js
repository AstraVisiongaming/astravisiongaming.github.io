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
/* links inside the page scroll smoothly to their section, without any effect */
const jump = target => target.scrollIntoView({ behavior: calm ? 'instant' : 'smooth' });
$('skip').onclick = endIntro;
addEventListener('keydown', e => { if (!intro.hidden && !$('skip').hidden && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); endIntro(); } });
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || calm || introId || a.classList.contains('skip')) return;
  if (a.classList.contains('brand')) { e.preventDefault(); playIntro(); return; }          // the opening plays on the first visit and when someone clicks our logo, never else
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
  { n: 'Water Rider', w: 'Design, Verse code, world, boats, interface, sound and testing', k: 'Endless runner and races', a: '#5fe3ff', i: 'wr', c: '7886-3244-4546', d: 'A relaxing endless jet-ski ride across tropical water. Dodge obstacles, grab power-ups, upgrade your boat and race your friends.', f: ['Three power-ups: Magnet, Turbo and 2x Coins', 'A garage of animal boats with their own abilities', 'Race mode on a fair, shared course'] },
  { n: 'Cool the Sun', w: 'Design, Verse code, environment, the Sun, interface and testing', k: 'Incremental sim, co-op, up to 6 players', a: '#ffb05c', i: 'cts', c: '2646-2046-8855', d: 'Fly in zero gravity and spray water at one giant Sun that the whole server shares. Freeze it together, then rebirth for bigger rewards.', f: ['A Sun that cools cell by cell: 2,562 cells', 'One goal shared by the whole server', 'Daily rewards, tutorial and saved progress'] },
  { n: 'Mega Ramp Skate Obby', w: 'Level design, track kits, Verse code, boards, animation and testing', k: 'Skate obby, up to 9 riders', a: '#d48bff', i: 'mr', c: '8101-8308-9181', d: 'Ride down huge themed courses floating above the ocean, clear the gaps and land your tricks on the way to the finish gate.', f: ['130 levels, 65 of them fully themed, with moving hazards', 'Seven tricks to unlock', 'Speed upgrades, checkpoints and a garage of rides'] },
  { n: 'Tile Dash', w: 'Design, island, toy-brick kit, Verse code, interface and testing', k: 'Party survival, up to 8 players', a: '#ffd84f', i: 'td', c: '8419-1956-6507', d: 'A colour is called and every other tile drops into the water. Be the last player standing, then spend your Bits in the Gadget Shop.', f: ['Six round modifiers and six gadgets', 'Twelve achievements, saved levels and ranks', 'A toy-brick island built from our own pieces'] },
  { n: 'Clean The Popcorn!', w: 'Most of the development: design, economy, Verse code, cinema rooms, tools and cinematics', k: 'Cleaning sim, co-op, 1 to 4 players', a: '#ffc9a3', i: 'cp', c: '5286-9316-0262', r: "Published on a partner's Fortnite account.", d: 'Clean a cinema buried in popcorn, sell it for cash and upgrade your tools, room by room.', f: ['Seven cinema rooms over two chapters', 'Four tools with five upgrade levels each', 'Quests, daily rewards and leaderboards'] },
  { n: 'Chicken Farm', w: 'Most of the development: design, economy, egg physics, Verse code and hen models', k: 'Farm tycoon, up to 6 players', a: '#9be86a', i: 'cf', c: '3858-4918-9459', r: "Published on a partner's Fortnite account.", d: 'Hens lay eggs that bounce and roll down ramps to your farm. Merge your hens, then rebirth for bigger multipliers.', f: ['A 20-tier ladder of hens to merge', 'Our own bouncing, rolling egg physics', 'Collection index, quests and saved progress'] },
  { n: "Don't Turn Back", w: 'Most of the development: story, puzzles, Verse code, props, cinematics and voice', k: 'First-person horror, single player', a: '#ff7d8c', i: 'dtb', c: '6021-5362-3232', r: "Published on a partner's Fortnite account.", d: 'Search a haunted mansion for your missing brother. Every clue opens the next door, and looking back has a price.', f: ['A UV light that reveals hidden writing', 'A sanity meter that drains when you look back', 'Puzzles, code locks and a five-minute finale'] },
  { n: 'Brainrot Road Trip', w: 'Design, city, characters, vehicles, Verse code, sound and testing', k: 'Driving and delivery, up to 8 players', a: '#ff9fe0', i: 'br', c: '0444-4102-9428', d: 'Drive around Brainrot City carrying silly creatures to their stops. Rough driving shakes your cargo and lowers your pay.', f: ['An open city with snow, jungle, beach and desert districts', 'Three vehicles, 56 delivery jobs and eight disasters', '26 animated characters and a sticker album'] }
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
$('rail').innerHTML = GAMES.map((g, i) => `<button type="button" role="tab" class="card" id="w${i}" aria-label="${g.n}" aria-controls="info"><img src="img/mini_${g.i}.jpg" alt="" width="1344" height="756" draggable="false"><img class="refl" src="img/mini_${g.i}.jpg" alt="" draggable="false"></button>`).join('');
$('dots').innerHTML = GAMES.map(() => '<i></i>').join('');
const cards = [...$('rail').children];
/* a 3D row: the chosen game faces you, its neighbours turn away on both sides, the far ones fade out */
function pick(i, focus) {
  const N = GAMES.length; cur = (i + N) % N; const g = GAMES[cur];
  document.querySelector('.games').style.setProperty('--acc', g.a);
  cards.forEach((b, k) => {
    const d = (k - cur + N + N / 2) % N - N / 2, n = Math.abs(d), s = Math.sign(d);
    b.style.transform = n ? `translateX(${s * (34 + 33 * n)}%) translateZ(${-150 - 130 * n}px) rotateY(${-s * (24 + 8 * n)}deg)` : '';
    b.style.zIndex = 9 - n; b.style.opacity = n > 2 ? 0 : 1; b.style.visibility = n > 3 ? 'hidden' : ''; b.style.pointerEvents = n > 2 ? 'none' : ''; b.style.setProperty('--dim', n ? .72 - .2 * n : 1);
    b.setAttribute('aria-selected', !n); b.tabIndex = n ? -1 : 0; $('dots').children[k].className = n ? '' : 'on';
  });
  $('info').innerHTML = `<div><h3>${g.n}</h3><p class="kind">${g.k}</p><div class="code">${g.c ? `<b>${g.c}</b><button class="btn small" type="button" data-copy="${g.c}">Copy code</button>` : '<b>Coming soon</b>'}</div></div>` +
    `<div><h4>The game</h4><p>${g.d}</p><ul>${g.f.map(x => `<li>${x}</li>`).join('')}</ul></div><div class="by"><h4><img src="img/mark.webp" alt="">Made by AstraVision</h4><p>${g.w}.${g.r ? ' ' + g.r : ''}</p></div>`;
  $('info').classList.remove('in'); void $('info').offsetWidth; $('info').classList.add('in');
  $('glow').style.backgroundImage = `url(img/mini_${g.i}.jpg)`;
  vel = calm ? 0 : 13; pop = calm ? 1 : 0; if (calm) showType = cur;
  if (focus) cards[cur].focus({ preventScroll: true });
  redraw && redraw();
}
let redraw = null;
/* the showcase moves to the next game by itself until someone takes over; it waits while the pointer is on it */
let tour = !calm, tourT = 0, inView = false; const LAP = 6.5;
new IntersectionObserver(([x]) => { inView = x.isIntersecting; }, { threshold: .45 }).observe(document.querySelector('.stage'));
const area = document.querySelector('.games'), wide = matchMedia('(min-width:1001px)'), stopTour = () => { tour = false; $('dots').style.setProperty('--lap', 1); };
area.addEventListener('pointerdown', stopTour); area.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) stopTour(); });
/* click a side picture, use the arrows or the keyboard, or swipe the row */
let grab = null, swiped = false;
$('rail').onpointerdown = e => { grab = e.clientX; swiped = false; };
addEventListener('pointermove', e => { if (grab !== null && Math.abs(e.clientX - grab) > 50) { pick(cur + (e.clientX < grab ? 1 : -1)); grab = null; swiped = true; } });
['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { grab = null; }));
$('rail').onclick = e => { const b = e.target.closest('button'); if (b && !swiped && +b.id.slice(1) !== cur) pick(+b.id.slice(1)); swiped = false; };
$('g-prev').onclick = () => pick(cur - 1); $('g-next').onclick = () => pick(cur + 1);
document.querySelectorAll('[data-world]').forEach(b => b.onclick = () => { stopTour(); pick(+b.dataset.world); const g = $('games'); jump(g); });
$('rail').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(cur + d, true); } };
/* small pictures first, the sharp ones once the section is near */
const early = new IntersectionObserver(([x]) => { if (x.isIntersecting) { early.disconnect(); GAMES.forEach((g, i) => { const m = new Image(); m.onload = () => { cards[i].firstChild.src = m.src; }; m.src = `img/thumb_${g.i}.jpg`; }); } }, { rootMargin: '600px' }); early.observe(area);
const spinEl = $('spin');
spinEl.onpointerdown = e => { drag = [e.clientX, e.clientY]; spinEl.setPointerCapture(e.pointerId); };
spinEl.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; spin += dx * .009; vel = dx * .5; tilt = clamp(tilt - dy * .006, -1.2, 1.2); };
spinEl.onpointerup = spinEl.onpointercancel = () => { drag = null; };
if (planet) redraw = loop($('planet'), (dt, t) => {
  const c = $('planet'), d = fit(c, 1.25), a = c.getBoundingClientRect(), b = spinEl.getBoundingClientRect();
  if (tour && inView && wide.matches && !area.querySelector('.stage:hover,#info:hover')) { tourT += dt; if (tourT > LAP) { tourT = 0; pick(cur + 1); } $('dots').style.setProperty('--lap', tourT / LAP); }
  if (!drag) { vel += (.22 - vel) * Math.min(1, dt * 2.6); spin += vel * dt; }
  pop = Math.min(1, pop + dt * 2.1); if (pop > .4) showType = cur;
  const s = pop < .4 ? 1 - ease(pop / .4) * .75 : mix(.25, 1, ease((pop - .4) / .6)), g = GAMES[showType];
  const R = b.width * .4 * s;
  planet.u('res', c.width, c.height); planet.u('ctr', (b.left - a.left + b.width / 2) * d, (a.bottom - b.top - b.height / 2) * d);
  planet.u('rad', R * d); planet.u('rot', -spin, tilt); planet.u('ty', showType); planet.u('t', t % 3600); planet.u('dim', 1); planet.u('acc', ...hex(g.a)); planet.draw();
});
pick(0); vel = .22; pop = 1; $('info').classList.remove('in');

/* ---------- about: the marks on the island and the four parts light up together ---------- */
{
  const isle = $('isle'), parts = [...$('parts').children], pins = [...isle.querySelectorAll('.pin')], pair = parts.map(p => pins.find(q => q.textContent === p.firstChild.textContent));
  let at = 0, held = false, seen = false;
  const light = i => { at = i; parts.forEach((p, k) => { p.classList.toggle('on', k === i); pair[k].classList.toggle('on', k === i); }); };
  parts.forEach((p, i) => [p, pair[i]].forEach(e => { e.addEventListener('pointerenter', () => { held = true; light(i); }); e.addEventListener('pointerleave', () => { held = false; }); }));
  light(0); new IntersectionObserver(([x]) => { seen = x.isIntersecting; }).observe(isle);
  if (!calm) {
    setInterval(() => { if (seen && !held && !document.hidden) light((at + 1) % parts.length); }, 2800);
    $('about').addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; isle.style.setProperty('--px', (e.clientX / innerWidth * 2 - 1).toFixed(3)); isle.style.setProperty('--py', (e.clientY / innerHeight * 2 - 1).toFixed(3)); });
  }
}

/* ---------- the logo builds itself out of small metal cubes, from the floor up ---------- */
{
  const box = $('forge'), cv = box.querySelector('canvas'), pic = new Image(), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (gl) { pic.onload = () => {
    const COLS = 78, W = COLS, H = Math.round(COLS * pic.height / pic.width), S = 2 / COLS, asp = pic.height / pic.width;
    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const x2 = c2.getContext('2d', { willReadFrequently: true }); x2.drawImage(pic, 0, 0, W, H); const px = x2.getImageData(0, 0, W, H).data;
    const data = [], R = Math.random;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 40) for (let z = 0; z < 2; z++) data.push((x + .5) * S - 1, asp - (y + .5) * S, (z ? -.5 : .5) * S, 1, R(), R(), R(), R());
    for (let i = 0; i < 420; i++) data.push(0, 0, 0, 0, R(), R(), R(), R());          // loose cubes that stay on the floor
    const n = data.length / 8, V = `#version 300 es
precision highp float;in vec3 p,nr;in vec4 home,sd;uniform float T,t,asp,S;uniform vec2 view,look;uniform vec3 hand;out vec3 N;out vec2 uv;out float K,L,F,fl;
vec3 turn(vec3 v,vec3 a,float g){return v*cos(g)+cross(a,v)*sin(g)+a*dot(a,v)*(1.-cos(g));}
void main(){
 float fly=home.w,up=(home.y/asp+1.)*.5,d=up*.56+sd.x*.16,k=clamp((T-d)/.26,0.,1.)*fly,e=k*k*(3.-2.*k);
 float ang=sd.y*6.2832,rad=.06+.98*pow(sd.z,.62);vec3 fl0=vec3(cos(ang)*rad*.96,-asp-.14,sin(ang)*rad*.62);
 float stir=smoothstep(-.12,.1,T-d+.1)*fly*(1.-k);fl0.y+=stir*(.04+.07*abs(sin(t*5.+sd.w*30.)));
 vec3 q=mix(fl0,home.xyz,vec3(e,1.-pow(1.-k,2.2),e));float arc=sin(3.1416*k);
 q+=arc*vec3(sin(k*5.+sd.w*6.28)*.24*(1.-.75*abs(home.x)),.10*sd.y,cos(k*4.+sd.z*6.28)*.55);
 vec3 h=q-hand;float near=exp(-dot(h.xy,h.xy)*16.)*k*step(-5.,hand.x);q+=vec3(normalize(h.xy+.001)*.16,.30+.25*sd.w)*near;
 vec3 ax=normalize(sd.yzw-.5+.001);float g=(1.-e)*(2.+sd.w*9.)+arc*4.+near*2.6;
 float sz=S*mix(.55+.75*sd.x,1.,e);vec3 v=turn(p*sz,ax,g);N=turn(nr,ax,g);vec3 w=q+v;
 float cy=cos(look.x),sy=sin(look.x),cx=cos(look.y),sx=sin(look.y);
 w=vec3(w.x*cy+w.z*sy,w.y,-w.x*sy+w.z*cy);N=vec3(N.x*cy+N.z*sy,N.y,-N.x*sy+N.z*cy);
 w=vec3(w.x,w.y*cx-w.z*sx,w.y*sx+w.z*cx);N=vec3(N.x,N.y*cx-N.z*sx,N.y*sx+N.z*cx);
 uv=vec2((home.x+p.x*S+1.)*.5,(1.-(home.y+p.y*S)/asp)*.5);K=e*(1.-near);L=sd.w;fl=smoothstep(.82,1.,k)*(1.-smoothstep(0.,.10,T-d-.26))*fly;
 F=fly>.5?1.:1.-smoothstep(.62,1.02,rad);
 float z=4.2-w.z;gl_Position=vec4(w.x*view.x,(w.y+.04)*view.y,(z-4.2)*.4*z/3.,z/3.7);}`,
      P = `#version 300 es
precision highp float;in vec3 N;in vec2 uv;in float K,L,F,fl;uniform sampler2D im;out vec4 o;
void main(){vec4 m=texture(im,uv);if(K>.985&&m.a<.45)discard;vec3 n=normalize(N);
 float key=max(0.,dot(n,normalize(vec3(.45,.75,.6)))),rim=max(0.,dot(n,normalize(vec3(-.85,.1,.15)))),sp=pow(max(0.,dot(n,normalize(vec3(.25,.45,1.)))),18.);
 vec3 steel=vec3(.17,.14,.27)*(.35+1.1*key)+vec3(.36,.17,.62)*rim*.7+vec3(.75,.7,.95)*sp*.45;
 if(L>.72)steel+=vec3(.52,.2,.86)*(.25+.45*key);                                   // some faces glow violet, as the red ones do in the film
 vec3 mark=m.rgb/max(m.a,.3)*(.62+.42*max(0.,n.z)+.12*key);vec3 c=mix(steel,mark,smoothstep(.7,1.,K));c+=vec3(.62,.42,.95)*fl*.55;
 o=vec4(c*F,F);}`;
    const mk = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, V)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, P)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr);
    const cube = []; for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0], m = [0, 0, 0]; q[a] = s / 2; q[b] = u * s / 2; q[c] = v / 2; m[a] = s; cube.push(...q, ...m); }
    const buf = (arr, list, step, div) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); list.forEach(([nm, sz, off]) => { const l = gl.getAttribLocation(pr, nm); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, step * 4, off * 4); gl.vertexAttribDivisor(l, div); }); };
    buf(cube, [['p', 3, 0], ['nr', 3, 3]], 6, 0); buf(data, [['home', 4, 0], ['sd', 4, 4]], 8, 1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const U = {}; ['T', 't', 'asp', 'S', 'view', 'look', 'hand'].forEach(k => { U[k] = gl.getUniformLocation(pr, k); }); gl.uniform1f(U.asp, asp); gl.uniform1f(U.S, S); gl.enable(gl.DEPTH_TEST);
    let T = calm ? 3 : -.15, go = 0, hand = null, hx = 0, hy = 0, lx = 0, ly = 0;          // go: 1 builds, -1 takes apart, 0 waits
    box.classList.add('live');
    const again = loop(cv, (dt, t) => {
      fit(cv, 1.75); const ar = cv.width / cv.height;
      if (go > 0) T += dt * .23; else if (go < 0 && (T = Math.min(T, 1.1) - dt * .95) < -.1) go = 1;
      const sway = calm ? 0 : Math.sin(t * .5) * .16; lx += ((hand ? hx * .3 : sway) - lx) * Math.min(1, dt * 3); ly += (.10 - (hand ? hy * .12 : 0) - ly) * Math.min(1, dt * 3);
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(U.T, T); gl.uniform1f(U.t, t % 1000); gl.uniform2f(U.view, .87, .87 * ar); gl.uniform2f(U.look, lx, ly); gl.uniform3f(U.hand, hand && T > 1.05 ? hx * 1.15 : -9, hand ? hy * 1.15 / ar - .04 : 0, 0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, n);
    });
    if (calm) { again && again(); return; }
    /* starts when it is well in view; after it has left the screen it is ready to build again */
    new IntersectionObserver(([x]) => { if (x.intersectionRatio > .5 && !go) go = 1; else if (!x.isIntersecting) { go = 0; T = -.15; } }, { threshold: [0, .5, .6] }).observe(box);
    box.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = box.getBoundingClientRect(); hx = (e.clientX - r.left) / r.width * 2 - 1; hy = 1 - (e.clientY - r.top) / r.height * 2; hand = 1; });
    box.addEventListener('pointerleave', () => { hand = null; }); box.addEventListener('click', () => { if (T > .9) go = -1; });
  }; pic.src = 'img/mark_l.webp'; }
}

/* ---------- one team: the cinema screen follows the three columns ---------- */
{
  const film = $('film'), pics = [...film.querySelectorAll('img')], cols = [...$('crafts').children]; let at = 0, held = false, seen = false, t = 0;
  const HOLD = 7, play = i => { at = i; t = 0; cols.forEach((c, k) => { c.classList.toggle('on', k === i); pics[k].classList.toggle('on', k === i); }); };
  cols.forEach((c, i) => { c.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { held = true; $('crafts').style.setProperty('--hold', '.4s'); play(i); } }); c.addEventListener('pointerleave', () => { held = false; t = 0; }); });
  play(0); new IntersectionObserver(([x]) => { seen = x.isIntersecting; }).observe($('skills'));
  if (!calm) setInterval(() => { if (seen && !held && !document.hidden && ++t >= HOLD) { $('crafts').style.setProperty('--hold', HOLD + 's'); play((at + 1) % cols.length); } }, 1000);
}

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
/* the confirmation after an idea has really been sent */
const thanks = $('thanks'), thank = d => {
  $('th-text').textContent = `Thank you, ${d.name}. We read every idea ourselves and reply within 24 hours to ${d.email}.`;
  if (thanks.showModal) { thanks.showModal(); $('th-ok').focus(); }
};
$('th-ok').onclick = () => thanks.close(); thanks.onclick = e => { if (e.target === thanks) thanks.close(); };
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
    enq.reset(); planned = ''; $('f-msg').style.height = ''; say('Sent. Your idea has been emailed to AstraVision.'); thank(d);
  } catch { /* keep what they wrote, and offer it as a ready email */
    say("Sorry, it didn't send. Nothing you wrote is lost: try again, or ", true); const a = document.createElement('a');
    a.href = `mailto:astravisionx@gmail.com?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(`${d.message}\n\nName: ${d.name}\nEmail: ${d.email}\nCompany or channel: ${d.company || '-'}\nProject type: ${d.project_type}\nBudget: ${d.budget}\nTimeline: ${d.timeline}`.slice(0, 1800))}`;
    a.textContent = 'send it from your own email'; $('f-status').append(a, '.');
  }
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

/* a click or tap on a team photo makes it grow; a second one, or a tap elsewhere, sets it back */
addEventListener('click', e => { document.querySelectorAll('.crew img').forEach(i => i.classList.toggle('pop', i === e.target && !i.classList.contains('pop'))); });

/* ---------- process line draws itself as you scroll ---------- */
if (!calm) { const pa = $('path'), f = () => { const r = pa.getBoundingClientRect(); pa.style.setProperty('--p', clamp((innerHeight * .95 - r.top) / (innerHeight * .5 + r.height * .4), 0, 1)); }; addEventListener('scroll', f, { passive: true }); f(); }
}
