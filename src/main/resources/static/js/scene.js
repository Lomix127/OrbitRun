import { sprite, star } from './art.js';

const sky = document.querySelector('#sky');
const ctx = sky.getContext('2d');
const backdrop = document.createElement('canvas');
const art = backdrop.getContext('2d');
const home = document.body.classList.contains('home');
let W, H, seed, lights;
const rnd = n => {
  seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
  return Math.floor(seed / 4294967296 * n);
};
function rect(x, y, w, h, color) {
  art.fillStyle = color;
  art.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// 按扫描线画分层星球。环带拆成前后两面，让轨道穿过球体。
function planet(cx,cy,r) {
  const ring = front => {
    for (let x = -r*1.74; x <= r*1.74; x += 0.4) {
      const j = Math.sqrt(Math.max(0, 1 - (x/(r*1.74))**2));
      const y = -x * .33 + (front ? 1 : -1)*j*r*.24;
      const thick = Math.ceil(j*r*.095);
      rect(cx+x,cy+y,1,thick,'#d56e9d');
      rect(cx+x,cy+y-1,1,Math.max(1,thick-2),'#ffbc85');
      if (j > .48) rect(cx+x,cy+y-3,1,1,'#fff1ac');
    }
  };
  ring(false);
  for (let y=-r;y<=r;y++) {
    const width = Math.round(Math.sqrt(r*r-y*y));
    const lane = (y+r)/r;
    const color = lane<.24?'#ffeba4':lane<.45?'#ffd38c':lane<.97?'#ffa47b':lane<1.24?'#f37c80':lane<1.52?'#da608a':'#9c4c91';
    rect(cx-width,cy+y,width*2,1,color);
    const shade = Math.floor(width * (.16+lane*.12));
    rect(cx+width-shade,cy+y,shade,1,'#a344894f');
    if (rnd(3)===0) rect(cx-width+rnd(width),cy+y,rnd(width),1,'#ffe69d75');
    rect(cx-width,cy+y,1,1,'#ffdb86');
  }
  ring(true);
}

function skyline(base, scale, wall, top, lit) {
  for(let x=-10; x<W;) {
    const w = rnd(17)*scale+8;
    const y = Math.floor(H*base - (1+Math.abs(x/W-.5))*rnd(46)*scale);
    rect(x,y,w,H-y,wall);
    rect(x,y,w,1,top);
    rect(x+2,y-4,w*.5,4,wall);
    rect(x+2,y-4,w*.5,1,top);
    if (rnd(3)!==0) {
      const tall = 6+rnd(25);
      rect(x+4,y-tall,1,tall,wall);
      rect(x+4,y-tall,1,2,'#ff839a');
    }
    for(let j=y+5;j<H;j+=4) {
      for(let i=x+2;i<x+w-3;i+=4) if(rnd(4)===0) rect(i,j,2,1,rnd(3)?lit:'#fdac7988');
    }
    x += w + rnd(4);
  }
}

function platform(x,y,w) {
  rect(x,y,w,H-y,'#0d0d2c');
  rect(x,y,w,2,'#a1b3ff');
  rect(x,y+2,w,5,'#46438b');
  rect(x,y+3,w,1,'#6766ba');
  for(let i=x+2;i<x+w-4;i+=15) {
    rect(i,y+2,1,6,'#151436');
    rect(i+2,y+9,9,2,'#224e80');
    rect(i+3,y+9,6,1,'#5beeff');
    rect(i,y+16,10,rnd(18)+10,'#181940');
    rect(i+2,y+19,2,5,'#393467');
  }
}

function setup() {
  seed=7301;
  H=324;
  W=Math.round(H*innerWidth/innerHeight);
  sky.width=backdrop.width=W;
  sky.height=backdrop.height=H;
  const skyColor = art.createLinearGradient(0,0,0,H);
  ['#0b0c2f','#1c1b54','#47357d','#955199','#fb838e','#3d3076'].forEach((c,i)=>skyColor.addColorStop([0,.22,.45,.61,.76,1][i],c));
  rect(0,0,W,H,skyColor);
  lights=[];
  for(let i=0;i<W*.66;i++) {
    const x=rnd(W),y=rnd(211);
    rect(x,y,1,1,['#977ad6','#acbfff','#ffffff','#6f66be'][rnd(4)]);
    if(i%11===0) lights.push({x,y});
  }
  for(let i=0;i<7;i++) {
    const x=rnd(W),y=22+rnd(118);
    for(let j=0;j<26;j++) rect(x+j,y-Math.floor(j/3),1,1,'rgba(156,178,255,'+(.7-j/36)+')');
  }
  planet(Math.floor(W*(W > 350 ? .82 : .84)),W>350?77:57,Math.min(42,Math.floor(W*.076)));
  for(let i=0;i<50;i++) {
    const x=rnd(W),y=152+rnd(86);
    for(let j=0;j<6;j++) rect(x+rnd(44)-28,y-rnd(10),10+rnd(48),1+rnd(4),'#f499ae21');
  }
  skyline(.91,1.45,'#503774','#b062a0','#ac69ad');
  skyline(.98,1.65,'#292257','#764987','#6e71b9');
  skyline(1.07,1.45,'#16163e','#463980','#5784c6');
  // 远处的起降塔和近处的停机坪
  for(const side of [0,1]) {
    const x=side?W-24:18;
    rect(x,157,5,115,'#1b1a48');rect(x+1,146,1,14,'#262253');
    rect(x+1,144,1,2,'#ff9297');
    for(let j=0;j<5;j++) {
      rect(x-4,168+j*7,14,5,'#352d6e');
      rect(x-4,168+j*7,14,1,'#8b76c2');
      rect(x-3,170+j*7,12,1,'#80d4fa');
    }
  }
  const w=Math.floor(W*.292);
  platform(-4,255,w);
  platform(W-w+4,265,w);
  platform(0,302,W);
  if(W>390){
    for(let k=0;k<3;k++){
      const x=Math.round(W*.27)+12*k;
      const y=228-k*6;
      star(art,x,y,3,'#f49c4e');star(art,x,y,2,'#ffef89');
    }
  }
}
function draw(now) {
  ctx.drawImage(backdrop,0,0);
  for (let p of lights) {
    const glow = Math.sin(now/500+p.x);
    if(glow>.04) star(ctx,p.x,p.y,glow>.9?2:1,'#fff3e2');
  }
  if (home && W>390) {
    sprite(ctx,'pilot',W*.194,230+Math.sin(now/430)*1.5,48);
    sprite(ctx,'bot',W*.802,222+Math.cos(now/380)*4,42);
    ctx.fillStyle='#03042488';ctx.fillRect(W*.802-18,262,36,3);
  }
}
setup();draw(0);
window.addEventListener('resize',()=>{setup();draw(0)});
if(home && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let last=0;
  function animate(t) {
    if(t-last>50) { draw(t);last=t; }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
