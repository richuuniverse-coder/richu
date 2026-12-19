/**
 * CREATIONS.JS — Single Local Source of Truth for All Dashboard Content
 * Every animation executes safely inside a sandboxed iframe via buildPreviewSrcDoc().
 * No external CDN dependencies inside previews — pure self-contained HTML/CSS/JS.
 */

export const CATEGORIES = Object.freeze([
  {
    id: 'animations',
    title: 'ANIMATIONS',
    status: 'available',
    badge: 'Available',
    description: 'Explore mesmerizing HTML, CSS and JavaScript animations.',
    cta: 'EXPLORE ANIMATIONS',
    route: '/animations/',
  },
  {
    id: 'websites',
    title: 'WEBSITES',
    status: 'coming-soon',
    badge: 'Coming Soon',
    description: 'Discover creative websites, interfaces and digital experiences.',
    cta: 'COMING SOON',
    route: null,
  },
  {
    id: 'models',
    title: '3D MODELS',
    status: 'coming-soon',
    badge: 'Coming Soon',
    description: 'Explore characters, objects and immersive 3D creations.',
    cta: 'COMING SOON',
    route: null,
  },
  {
    id: 'games',
    title: 'WEB GAMES',
    status: 'coming-soon',
    badge: 'Coming Soon',
    description: 'Discover interactive browser games and experimental experiences.',
    cta: 'COMING SOON',
    route: null,
  },
]);

export const CREATIONS = Object.freeze([
  {
    id: 'cosmic-aurora-ribbons',
    slug: 'cosmic-aurora-ribbons',
    title: 'Cosmic Aurora Ribbons',
    description: 'Layered undulating northern-light ribbons blending electric violet and deep navy shadows.',
    longDescription: 'A silky zero-JavaScript atmospheric shader study built exclusively with layered CSS radial gradients, blurred ribbon spans, and staggered harmonic transforms.',
    category: 'Animations',
    tags: ['CSS', 'HTML', 'Experimental'],
    createdAt: '2026-12-18',
    updatedAt: '2026-12-18',
    featured: true,
    trending: true,
    published: true,
    accent: '#967CFF',
    baseLikes: 128,
    demoMeta: { author: 'RICHU UNIVERSE', fpsTarget: '60fps', runtime: 'Pure CSS' },
    preview: {
      html: `<div class="aurora">
  <span class="ribbon r1"></span>
  <span class="ribbon r2"></span>
  <span class="ribbon r3"></span>
  <div class="horizon"></div>
</div>`,
      css: `*{box-sizing:border-box;margin:0;padding:0}
body{height:100vh;overflow:hidden;background:radial-gradient(circle at 50% 10%,#103824,#050e0a 72%);display:grid;place-items:center}
.aurora{position:relative;width:100%;height:100%;overflow:hidden}
.ribbon{position:absolute;left:-25%;width:150%;height:58%;border-radius:46%;filter:blur(28px);opacity:.72;mix-blend-mode:screen}
.r1{top:10%;background:linear-gradient(90deg,transparent,#3985FF 30%,#967CFF 55%,transparent 88%);animation:drift1 7s ease-in-out infinite alternate}
.r2{top:26%;background:linear-gradient(90deg,transparent,#7657E8 25%,#F4F5FF 52%,#171D35 80%,transparent);animation:drift2 9.5s ease-in-out infinite alternate}
.r3{top:42%;background:linear-gradient(90deg,transparent,#171D35 20%,#967CFF 62%,transparent);opacity:.48;animation:drift1 11s ease-in-out infinite alternate-reverse}
.horizon{position:absolute;inset:auto 0 0 0;height:28%;background:linear-gradient(180deg,transparent,#0B1020 85%)}
@keyframes drift1{from{transform:translateX(-8%) rotate(-6deg) scaleY(.88)}to{transform:translateX(8%) rotate(5deg) scaleY(1.16)}}
@keyframes drift2{from{transform:translateX(7%) rotate(8deg) scaleY(1.12)}to{transform:translateX(-7%) rotate(-7deg) scaleY(.84)}}`,
      js: '',
    },
  },
  {
    id: 'constellation-pulse',
    slug: 'constellation-pulse',
    title: 'Constellation Pulse',
    description: 'Interactive glowing starfield connecting nearby violet nodes with gentle gravitational drift.',
    longDescription: 'A crisp HTML5 Canvas particle network that dynamically links nodes within proximity and softly pulls nearby filaments toward your cursor.',
    category: 'Animations',
    tags: ['JavaScript', 'Experimental'],
    createdAt: '2026-12-16',
    updatedAt: '2026-12-17',
    featured: false,
    trending: true,
    published: true,
    accent: '#9EF8C3',
    baseLikes: 112,
    demoMeta: { author: 'RICHU UNIVERSE', fpsTarget: '60fps', runtime: 'Canvas 2D' },
    preview: {
      html: `<canvas id="c"></canvas>`,
      css: `*{margin:0;padding:0}body{overflow:hidden;background:#0B1020}canvas{display:block;width:100vw;height:100vh}`,
      js: `const c=document.getElementById('c'),x=c.getContext('2d');
let w,h,m={x:-999,y:-999};
function rs(){w=c.width=innerWidth;h=c.height=innerHeight}
rs();addEventListener('resize',rs);
addEventListener('pointermove',e=>{m.x=e.clientX;m.y=e.clientY});
addEventListener('pointerleave',()=>{m.x=-999;m.y=-999});
const pts=Array.from({length:42},()=>({x:Math.random()*w,y:Math.random()*h,vx:(Math.random()-.5)*.55,vy:(Math.random()-.5)*.55,r:1.5+Math.random()*2}));
function loop(){
  x.fillStyle='rgba(7,19,13,0.34)';x.fillRect(0,0,w,h);
  for(const p of pts){
    const dx=m.x-p.x,dy=m.y-p.y,d=Math.hypot(dx,dy);
    if(d<110&&d>1){p.vx+=dx/d*.012;p.vy+=dy/d*.012}
    p.vx*=.99;p.vy*=.99;p.x+=p.vx;p.y+=p.vy;
    if(p.x<0||p.x>w)p.vx*=-1;if(p.y<0||p.y>h)p.vy*=-1;
  }
  for(let i=0;i<pts.length;i++){
    for(let j=i+1;j<pts.length;j++){
      const d=Math.hypot(pts[i].x-pts[j].x,pts[i].y-pts[j].y);
      if(d<92){
        x.strokeStyle='rgba(150,124,255,'+((1-d/92)*.42)+')';
        x.lineWidth=1;x.beginPath();x.moveTo(pts[i].x,pts[i].y);x.lineTo(pts[j].x,pts[j].y);x.stroke();
      }
    }
    x.fillStyle='#F4F5FF';x.beginPath();x.arc(pts[i].x,pts[i].y,pts[i].r,0,Math.PI*2);x.fill();
  }
  requestAnimationFrame(loop);
}
loop();`,
    },
  },
  {
    id: 'kinetic-glass-prism',
    slug: 'kinetic-glass-prism',
    title: 'Kinetic Glass Prism',
    description: 'Translucent rotating 3D holographic wireframe cube illuminated by a floating luminous core.',
    longDescription: 'Demonstrates pure CSS perspective, preserve-3d layering, inner specular shadows, and a pulsing core orb with zero WebGL overhead.',
    category: 'Animations',
    tags: ['3D', 'CSS', 'Experimental'],
    createdAt: '2026-12-15',
    updatedAt: '2026-12-15',
    featured: false,
    trending: true,
    published: true,
    accent: '#7657E8',
    baseLikes: 96,
    demoMeta: { author: 'RICHU UNIVERSE', fpsTarget: '60fps', runtime: 'CSS 3D' },
    preview: {
      html: `<div class="stage"><div class="cube"><div class="core"></div><i class="f f1"></i><i class="f f2"></i><i class="f f3"></i><i class="f f4"></i><i class="f f5"></i><i class="f f6"></i></div></div>`,
      css: `*{margin:0;padding:0;box-sizing:border-box}
body{height:100vh;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle,#143d29,#0B1020 72%)}
.stage{perspective:620px}
.cube{position:relative;width:86px;height:86px;transform-style:preserve-3d;animation:spin 9.5s linear infinite}
.f{position:absolute;inset:0;border:1.5px solid rgba(150,124,255,.62);background:rgba(118,87,232,.1);box-shadow:inset 0 0 22px rgba(150,124,255,.2)}
.f1{transform:translateZ(43px)}.f2{transform:rotateY(180deg) translateZ(43px)}.f3{transform:rotateY(90deg) translateZ(43px)}.f4{transform:rotateY(-90deg) translateZ(43px)}.f5{transform:rotateX(90deg) translateZ(43px)}.f6{transform:rotateX(-90deg) translateZ(43px)}
.core{position:absolute;inset:27px;border-radius:50%;background:radial-gradient(circle,#fff,#967CFF 55%,#171D35);box-shadow:0 0 34px #967CFF;animation:pulse 2.6s ease-in-out infinite}
@keyframes spin{from{transform:rotateX(24deg) rotateY(0)}to{transform:rotateX(384deg) rotateY(360deg)}}
@keyframes pulse{0%,100%{transform:scale(.9)}50%{transform:scale(1.18)}}`,
      js: '',
    },
  },
  {
    id: 'liquid-orbit-spheres',
    slug: 'liquid-orbit-spheres',
    title: 'Liquid Orbit Spheres',
    description: 'Morphing organic violet core suspended within delicate counter-rotating orbital halos.',
    longDescription: 'Smooth border-radius keyframe morphing paired with tilted elliptical orbits produces a hypnotic centerpiece suitable for creative loaders and hero cards.',
    category: 'Animations',
    tags: ['CSS', 'HTML'],
    createdAt: '2026-12-14',
    updatedAt: '2026-12-14',
    featured: false,
    trending: true,
    published: true,
    accent: '#F4F5FF',
    baseLikes: 84,
    demoMeta: { author: 'RICHU UNIVERSE', fpsTarget: '60fps', runtime: 'Pure CSS' },
    preview: {
      html: `<div class="wrap"><div class="ring r1"></div><div class="ring r2"></div><div class="blob"></div></div>`,
      css: `*{margin:0;padding:0;box-sizing:border-box}
body{height:100vh;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 50% 48%,#123724,#0B1020 74%)}
.wrap{position:relative;width:150px;height:150px;display:grid;place-items:center}
.blob{width:68px;height:68px;background:radial-gradient(circle at 32% 30%,#e2ffec,#7657E8 56%,#0d301e);box-shadow:0 0 42px rgba(150,124,255,.55);animation:morph 5.2s ease-in-out infinite}
.ring{position:absolute;inset:4px;border-radius:50%;border:1.2px solid rgba(150,124,255,.42);animation:orb 7s linear infinite}
.r2{inset:18px;border-color:rgba(84,214,232,.35);animation:orb2 5.4s linear infinite reverse}
@keyframes morph{0%,100%{border-radius:42% 58% 55% 45%/48% 40% 60% 52%;transform:scale(1)}50%{border-radius:60% 40% 42% 58%/38% 58% 42% 62%;transform:scale(1.08)}}
@keyframes orb{from{transform:rotateX(65deg) rotateZ(0)}to{transform:rotateX(65deg) rotateZ(360deg)}}
@keyframes orb2{from{transform:rotateX(68deg) rotateY(32deg) rotateZ(0)}to{transform:rotateX(68deg) rotateY(32deg) rotateZ(360deg)}}`,
      js: '',
    },
  },
  {
    id: 'harmonic-wave-field',
    slug: 'harmonic-wave-field',
    title: 'Harmonic Wave Field',
    description: 'Mathematical dual-sine equalizer pulsing across translucent luminous cyan-violet bars.',
    longDescription: 'Uses a lightweight requestAnimationFrame sine interference loop to modulate height and opacity cleanly via GPU scaleY transforms.',
    category: 'Animations',
    tags: ['JavaScript', 'CSS'],
    createdAt: '2026-12-12',
    updatedAt: '2026-12-12',
    featured: false,
    trending: false,
    published: true,
    accent: '#967CFF',
    baseLikes: 71,
    demoMeta: { author: 'RICHU UNIVERSE', fpsTarget: '60fps', runtime: 'JS + CSS' },
    preview: {
      html: `<div class="bars" id="bars"></div>`,
      css: `*{margin:0;padding:0;box-sizing:border-box}
body{height:100vh;display:grid;place-items:center;overflow:hidden;background:linear-gradient(180deg,#08150f,#0f2a1d 55%,#0B1020)}
.bars{display:flex;align-items:center;gap:6px;height:110px}
.b{width:7px;height:100%;border-radius:99px;background:linear-gradient(180deg,#F4F5FF,#7657E8 60%,#171D35);box-shadow:0 0 12px rgba(150,124,255,.28);transform-origin:center;transform:scaleY(.25)}`,
      js: `const wrap=document.getElementById('bars'),count=22,els=[];
for(let i=0;i<count;i++){const d=document.createElement('div');d.className='b';wrap.appendChild(d);els.push(d)}
function tick(t){
  const s=t*0.0028;
  for(let i=0;i<count;i++){
    const v=0.22+0.38*(Math.sin(s+i*.42)*.5+.5)+0.32*(Math.cos(s*.7-i*.28)*.5+.5);
    els[i].style.transform='scaleY('+v.toFixed(3)+')';
    els[i].style.opacity=(0.45+v*0.55).toFixed(2);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);`,
    },
  },
  {
    id: 'solar-iris-portal',
    slug: 'solar-iris-portal',
    title: 'Solar Iris Aperture',
    description: 'Counter-rotating concentric dashed rings surrounding a serene breathing sanctuary core.',
    longDescription: 'Inspired by celestial navigation instruments and our Stage 02 portal, combining crisp vector dash rings with warm mint luminosity.',
    category: 'Animations',
    tags: ['CSS', 'HTML', 'Experimental'],
    createdAt: '2026-12-10',
    updatedAt: '2026-12-10',
    featured: false,
    trending: false,
    published: true,
    accent: '#F5C76B',
    baseLikes: 67,
    demoMeta: { author: 'RICHU UNIVERSE', fpsTarget: '60fps', runtime: 'Pure CSS' },
    preview: {
      html: `<div class="iris"><i class="c1"></i><i class="c2"></i><i class="c3"></i><span class="core"></span></div>`,
      css: `*{margin:0;padding:0;box-sizing:border-box}
body{height:100vh;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle,#143a27,#0B1020 75%)}
.iris{position:relative;width:146px;height:146px;display:grid;place-items:center}
i{position:absolute;border-radius:50%;display:block}
.c1{inset:0;border:2px dashed rgba(150,124,255,.5);animation:spin 16s linear infinite}
.c2{inset:18px;border:1.5px solid rgba(84,214,232,.36);border-top-color:#967CFF;border-bottom-color:#F5C76B;animation:spin 8s linear infinite reverse}
.c3{inset:36px;border:1px dotted rgba(245,199,107,.55);animation:spin 12s linear infinite}
.core{width:34px;height:34px;border-radius:50%;background:radial-gradient(circle,#fff5d6,#967CFF 62%,transparent);box-shadow:0 0 28px rgba(150,124,255,.7);animation:br 3.4s ease-in-out infinite}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes br{0%,100%{transform:scale(.84);opacity:.72}50%{transform:scale(1.22);opacity:1}}`,
      js: '',
    },
  },
  {
    id: 'gravity-dot-matrix',
    slug: 'gravity-dot-matrix',
    title: 'Gravity Dot Matrix',
    description: 'Reactive cosmic matrix grid that swells and illuminates gently near cursor proximity.',
    longDescription: 'A crisp spatial field experiment demonstrating smooth distance attenuation on HTML5 Canvas for interactive backgrounds and micro-sections.',
    category: 'Animations',
    tags: ['JavaScript', '3D'],
    createdAt: '2026-12-08',
    updatedAt: '2026-12-08',
    featured: false,
    trending: false,
    published: true,
    accent: '#7657E8',
    baseLikes: 59,
    demoMeta: { author: 'RICHU UNIVERSE', fpsTarget: '60fps', runtime: 'Canvas 2D' },
    preview: {
      html: `<canvas id="m"></canvas>`,
      css: `*{margin:0;padding:0}body{overflow:hidden;background:#0B1020}canvas{display:block;width:100vw;height:100vh}`,
      js: `const c=document.getElementById('m'),ctx=c.getContext('2d');
let w,h,mx=null,my=null;
function rs(){w=c.width=innerWidth;h=c.height=innerHeight}
rs();addEventListener('resize',rs);
addEventListener('pointermove',e=>{mx=e.clientX;my=e.clientY});
addEventListener('pointerleave',()=>{mx=null;my=null});
function draw(t){
  ctx.clearRect(0,0,w,h);
  const gap=24,s=t*.0022;
  const ax=mx===null?w*.5+Math.cos(s*.7)*w*.26:mx;
  const ay=my===null?h*.5+Math.sin(s*.9)*h*.22:my;
  for(let y=gap/2;y<h;y+=gap){
    for(let x=gap/2;x<w;x+=gap){
      const d=Math.hypot(x-ax,y-ay);
      const k=Math.max(0,1-d/110);
      const r=1.8+k*5.2;
      ctx.fillStyle='rgba(150,124,255,'+(0.22+k*0.76)+')';
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);`,
    },
  },
  {
    id: 'monolith-cascade',
    slug: 'monolith-cascade',
    title: 'Monolith Cascade',
    description: 'Layered isometric glass planes floating upward in rhythmic cosmic depth.',
    longDescription: 'A calm architectural composition pairing CSS 3D rotateX/rotateZ isometric planes with soft translucent borders and gentle staggered vertical levitation.',
    category: 'Animations',
    tags: ['CSS', '3D', 'HTML'],
    createdAt: '2026-12-06',
    updatedAt: '2026-12-06',
    featured: false,
    trending: false,
    published: true,
    accent: '#967CFF',
    baseLikes: 53,
    demoMeta: { author: 'RICHU UNIVERSE', fpsTarget: '60fps', runtime: 'CSS 3D' },
    preview: {
      html: `<div class="stack"><i class="p p1"></i><i class="p p2"></i><i class="p p3"></i><i class="p p4"></i></div>`,
      css: `*{margin:0;padding:0;box-sizing:border-box}
body{height:100vh;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle,#113624,#0B1020 75%)}
.stack{position:relative;width:120px;height:120px;transform:rotateX(58deg) rotateZ(-42deg);transform-style:preserve-3d}
.p{position:absolute;inset:12px;border-radius:16px;border:1px solid rgba(150,124,255,.45);background:linear-gradient(135deg,rgba(150,124,255,.22),rgba(23,29,53,.65));box-shadow:0 12px 24px rgba(0,0,0,.35);animation:lev 4.4s ease-in-out infinite}
.p1{--z:0px;animation-delay:0s}
.p2{--z:22px;animation-delay:-.7s}
.p3{--z:44px;animation-delay:-1.4s}
.p4{--z:66px;animation-delay:-2.1s;border-color:#F4F5FF}
@keyframes lev{0%,100%{transform:translateZ(var(--z))}50%{transform:translateZ(calc(var(--z) + 14px))}}`,
      js: '',
    },
  },
]);

export const QUICK_FILTERS = Object.freeze(['All', 'CSS', 'HTML', 'JavaScript', '3D', 'Experimental']);

export function getAllCreations() {
  return CREATIONS.filter((c) => c.published);
}

export function getCreationById(idOrSlug) {
  return CREATIONS.find((c) => c.id === idOrSlug || c.slug === idOrSlug) || null;
}

export function getFeaturedCreation() {
  return CREATIONS.find((c) => c.featured && c.published) || CREATIONS[0];
}

export function getTrendingCreations() {
  return CREATIONS.filter((c) => c.trending && c.published);
}

export function getLatestCreations() {
  return [...getAllCreations()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function searchCreations(query, filterTag = 'All') {
  const q = (query || '').trim().toLowerCase();
  return getAllCreations().filter((item) => {
    const matchesTag = filterTag === 'All' || item.tags.includes(filterTag);
    if (!matchesTag) return false;
    if (!q) return true;
    const haystack = [item.title, item.description, item.category, ...item.tags]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function isNewCreation(item, daysThreshold = 7) {
  const created = new Date(item.createdAt).getTime();
  const ref = new Date('2026-12-19').getTime();
  return (ref - created) / (1000 * 60 * 60 * 24) <= daysThreshold;
}

/**
 * Generates an isolated self-contained HTML document for sandboxed iframe previews.
 */
export function buildPreviewSrcDoc(creation) {
  const { html = '', css = '', js = '' } = creation.preview || {};
  const safeJs = js.replace(/<\/script>/gi, '<\\/script>');
  return `<!DOCTYPE html>
<html lang="en" style="background:#0B1020;color-scheme:dark;">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>html,body{background:#0B1020;margin:0;padding:0;height:100%;overflow:hidden}${css}</style>
</head>
<body>${html}${safeJs ? `<script>${safeJs}<\/script>` : ''}</body>
</html>`;
}
