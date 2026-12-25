import { Renderer, tile } from './draw.js';
import { cell } from './search.js';

// 角色居中，镜头随连续坐标平移。只从离屏画布复制当前格及八个邻格。
export function sight(player, width, height) {
  const {x,y} = cell(player);
  const scale = Math.floor(height / 5);
  return {
    sx:(x-1)*tile, sy:(y-1)*tile, size:3*tile,
    dx:Math.round(width/2 + (x-player.x-1.5)*scale),
    dy:Math.round(height/2 + (y-player.y-1.5)*scale),
    span:3*scale
  };
}

export class CoopView {
  constructor(canvas, map, art, assist) {
    this.assist = assist;
    this.full = document.createElement('canvas');
    this.renderer = new Renderer(this.full,map,art);
    const w = canvas.width = this.full.width;
    const h = canvas.height = this.full.height;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.backdrop = document.createElement('canvas');
    this.backdrop.width = w;
    this.backdrop.height = h;
    const g = this.backdrop.getContext('2d');
    const glow = g.createRadialGradient(w/2,h/2,10,w/2,h/2,w*.55);
    glow.addColorStop(0,'#23376a');
    glow.addColorStop(1,'#0d0c2b');
    g.fillStyle = glow;
    g.fillRect(0,0,w,h);
    for (let y=0;y<h;y+=16) for (let x=0;x<w;x+=16) {
      g.fillStyle = '#837ffd13';
      g.fillRect(x,y,15,15);
      g.fillStyle = (x+3*y)%112 ? '#53528a' : '#8caaf2';
      g.fillRect(x,y,1,1);
    }
    for (let side of [-1,1]) {
      const x = w/2 + side*w*.39;
      g.fillStyle = '#2e4679';
      g.fillRect(x, h*.28, 1, h*.44);
      for (let i=-6;i<=6;i++) {
        g.fillStyle = i===0 ? '#91ebfc' : '#5966a6';
        g.fillRect(x, h/2+i*9, -side*(i%3 ? 4 : 9), 2);
      }
    }
  }

  render(world) {
    this.renderer.render(world);
    const g = this.ctx;
    if (world.time < this.assist.revealEnd) {
      g.drawImage(this.full,0,0);
      return;
    }
    const {sx,sy,size,dx,dy,span} = sight(world.player,this.full.width,this.full.height);
    g.drawImage(this.backdrop,0,0);
    g.fillStyle = '#0b0b27';
    g.fillRect(dx-4,dy-4,span+8,span+8);
    g.drawImage(this.full,sx,sy,size,size,dx,dy,span,span);
    g.strokeStyle = '#5088b6';
    g.lineWidth = 1;
    g.strokeRect(dx-1.5,dy-1.5,span+3,span+3);
    g.fillStyle = '#82f5ff';
    for (const i of [-1,1]) for (const j of [-1,1]) {
      const x = dx + (i<0 ? -4 : span+4);
      const y = dy + (j<0 ? -4 : span+4);
      g.fillRect(x,y,-i*14,-j*3);
      g.fillRect(x,y,-i*3,-j*14);
    }
  }
}
