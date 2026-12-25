import { star, sprite } from './art.js';
import { safeTile } from './search.js';

export const tile = 32;
const middle = i => Math.round((i + 0.5) * tile);
const colors = { I: '#54edff', A: '#ffe15a', F: '#afa3ff' };

export class Renderer {
  constructor(canvas, map, art) {
    this.canvas = canvas;
    this.art = art;
    this.ctx = canvas.getContext('2d');
    this.base = document.createElement('canvas');
    canvas.width = this.base.width = map[0].length * tile;
    canvas.height = this.base.height = map.length * tile;
    this.ctx.imageSmoothingEnabled = false;
    this.background(map);
  }

  background(map) {
    const c = this.base.getContext('2d');
    map.forEach((row, j) => [...row].forEach((ch,i) => {
      const x=i*tile, y=j*tile;
      const box = (a,b,w,h,color) => {
        c.fillStyle = color;
        c.fillRect(x+a,y+b,w,h);
      };
      box(0,0,32,32,'#11102f');
      box(1,1,31,31,(i+j)%2?'#1c1c40':'#1a1a3d');
      if (ch === '#') {
        box(0,0,32,32,'#171445');
        box(1,1,30,30,'#443f8f');
        box(1,1,30,24,'#6561b2');
        box(2,2,28,2,'#928de4');
        box(3,5,26,18,'#54559b');
        box(4,6,24,15,'#494c92');
        box(5,7,4,2,'#6868b3');
        box(23,18,4,2,'#39387a');
        if ((i+3*j)%5===0) {
          for (let k=0;k<4;k++) box(8+5*k,11,2,6,'#323374');
        }
        if (map[j+1]?.[i] && map[j+1][i] !== '#') {
          box(8,27,16,2,'#4bb0d9');
          box(10,27,12,1,'#9bfcff');
        }
      }
      if (safeTile(ch)) {
        box(0,1,32,30,'#123c58');
        box(0,1,32,2,'#40c4d5');
        box(0,29,32,2,'#40c4d5');
        if(ch==='D'){
          for(let k=0;k<5;k++) box(13,5+5*k,6,2,'#72faff');
          box(10,0,12,4,'#85ffff'); box(10,28,12,4,'#85ffff');
        }
      }
      if(ch==='E') this.exit={x:middle(i),y:middle(j)};
    }));
  }

  render(world) {
    const c=this.ctx;
    c.drawImage(this.base,0,0);
    const {x,y}=this.exit;
    const open=world.unlocked;
    c.fillStyle=open?'#2cc190':'#585477';
    c.fillRect(x-12,y-13,24,26);
    c.fillStyle=open?'#123943':'#151832';
    c.fillRect(x-10,y-11,20,24);
    c.fillStyle=open?'#9affcb':'#b8add1';
    if(open){
      c.fillRect(x-7,y-1,13,3);
      for(let k=0;k<5;k++) c.fillRect(x+5-k,y-k,3,k*2+3);
    } else {
      c.fillRect(x-5,y-1,10,8);
      c.strokeStyle='#c9c2ef';c.lineWidth=2;c.strokeRect(x-3,y-6,6,6);
    }
    c.shadowColor='#ffaa23';
    c.shadowBlur=6;
    for(const id of world.balls){
      const [i,j]=id.split(',').map(Number);
      const px=middle(i),py=middle(j);
      c.fillStyle='#ffa444';c.fillRect(px-3,py-2,6,5);
      c.fillStyle='#ffdf66';c.fillRect(px-2,py-3,4,7);
      c.fillStyle='#fff8ca';c.fillRect(px-2,py-2,3,3);
    }
    c.shadowBlur=0;
    for (let b of world.burst) {
      const v=Math.round((world.time-b.start)*37);
      for (let sign of [-1,1]) {
        star(c,middle(b.x)+sign*v,middle(b.y)-v,1,'#ffdf77');
      }
    }
    for(const s of world.stations.values()){
      const px=middle(s.x),py=middle(s.y);
      c.textAlign='center';
      if(s.stock){
        c.fillStyle=colors[s.stock]; c.fillRect(px-8,py-9,16,18);
        c.fillRect(px-10,py-7,20,14);
        c.font='bold 14px Microsoft YaHei, sans-serif';
        c.fillStyle='#161531'; c.fillText(({I:'隐',F:'冻',A:'速'})[s.stock],px,py+5);
      } else {
        c.font='bold 11px monospace';c.fillStyle='#83dae8';
        c.fillText(Math.ceil(s.ready-world.time),px,py+4);
      }
    }
    const h=world.hunter,p=world.player;
    if(world.until.F>world.time) {
      c.fillStyle='#76eeff88';c.fillRect(middle(h.x)-14,middle(h.y)-14,28,28);
    }
    sprite(c,'bot',middle(h.x),middle(h.y),26,h.face<0,this.art.bot);
    if(world.protected) {
      c.strokeStyle='#68fcff';c.lineWidth=1.5;
      c.beginPath();c.arc(middle(p.x),middle(p.y),14,0,Math.PI*2);c.stroke();
      c.globalAlpha=0.7;
    }
    sprite(c,'pilot',middle(p.x),middle(p.y),26,p.face<0,this.art.pilot);
    c.globalAlpha=1;
  }
}
