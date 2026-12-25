import { directions, cell, key, safeTile, publicTile, distance, findPath } from './search.js';

export const items = { I: '隐身', A: '加速', F: '冻结' };
export const fee = 5;
const durations = { I: 5, A: 3, F: 3 };
const speed = 4.1;
const sampleInterval = 0.5;

export class World {
  constructor(board, random = Math.random) {
    this.map = board.map;
    this.total = board.total;
    this.threshold = Math.ceil(board.total * 7 / 10);
    this.player = null;
    this.hunter = { ...board.spawn, face: -1 };
    this.hunterSpeed = speed * board.speedPct / 100;
    this.random = random;
    this.balls = new Set();
    this.floor = [];
    this.stations = new Map();
    this.map.forEach((row, y) => [...row].forEach((c, x) => {
      const p = { x, y };
      if (c === 'P') this.player = { ...p, face: 1 };
      if (publicTile(c)) this.floor.push(p);
      if (c === '.') this.balls.add(key(p));
      if (items[c]) this.stations.set(key(p), { x, y, kind: c, stock: c, ready: 0 });
    }));
    this.time = 0;
    this.energy = 0;
    this.pocket = null;
    this.until = { I: 0, F: 0, A: 0 };
    this.mode = 'Idle';
    this.path = [];
    this.nextSense = 3;
    this.notice = '';
    this.noticeUntil = 0;
    this.finished = null;
    this.paused = false;
    this.burst = [];
  }

  tile(p) { return this.map[p.y]?.[p.x]; }
  get collected() { return this.total - this.balls.size; }
  get unlocked() { return this.collected >= this.threshold; }
  get inRoom() { return safeTile(this.tile(cell(this.player))); }
  get protected() { return this.inRoom || this.until.I > this.time; }
  get station() { return this.stations.get(key(cell(this.player))); }
  message(t, duration = 1.5) {
    this.notice = t;
    this.noticeUntil = this.time + duration;
  }

  take(replace = false) {
    const station = this.station;
    if (this.paused || this.finished || !station?.stock || (this.pocket && !replace)) return;
    const old = this.pocket;
    this.pocket = station.stock;
    station.stock = old;
    if (!old) station.ready = this.time + 15;
    this.message('获得' + items[this.pocket] + '，按空格使用');
  }

  use() {
    if (this.paused || this.finished || !this.pocket) return;
    const item = this.pocket;
    this.pocket = null;
    this.until[item] = this.time + durations[item];
    this.message(items[item] + '已启动');
    if (item === 'I') this.forget();
  }

  // 只接受这一帧的方向。用走廊中心线对齐转弯，不预存未来的转向。
  move(keyPressed, dt) {
    if (!directions[keyPressed]) return;
    const p = this.player;
    const [dx, dy] = directions[keyPressed];
    const here = cell(p);
    const axis = dx ? 'x' : 'y';
    const cross = dx ? 'y' : 'x';
    const sign = dx || dy;
    if (Math.abs(p[cross] - here[cross]) > 0.235) return;
    const next = this.tile({ x: here.x + dx, y: here.y + dy });
    const cost = safeTile(next) && !this.inRoom && this.energy < fee;
    const locked = next === 'E' && !this.unlocked;
    const blocked = !next || next === '#' || cost || locked;
    const step = dt * speed * (this.until.A > this.time ? 1.5 : 1);
    const offset = sign * (p[axis] - here[axis]);
    if (blocked && offset >= 0) {
      if (cost) this.message('进入安全屋需要 5 点能量', 0.8);
      if (locked) this.message('出口未开启，还差 ' + (this.threshold - this.collected) + ' 颗', 0.8);
      return;
    }
    const wasInside = this.inRoom;
    p[cross] = here[cross];
    p[axis] = here[axis] + sign * (blocked ? Math.min(0, offset + step) : offset + step);
    if (dx) p.face = dx;
    if (!wasInside && this.inRoom) {
      this.energy -= fee;
      this.message('进入安全屋，能量 −5');
    }
  }

  forget() {
    if (this.mode === 'Chase') {
      this.mode = 'Patrol';
      this.path = [];
    }
  }

  // 已经在两个中心之间时，先回到最近的网格中心，再走新路径。
  plan(target) {
    const start = cell(this.hunter);
    const path = findPath(this.map, start, target);
    if (path === null) return false;
    if (distance(start, this.hunter) > 0.001) {
      const n = path[0];
      if (!n || distance(n, this.hunter) > 1) path.unshift(start);
    }
    this.path = path;
    return true;
  }

  chase(dt) {
    if (this.protected) this.forget();
    if (this.time < 3 || this.until.F > this.time) return;
    if (this.time >= this.nextSense) {
      this.nextSense = this.time + sampleInterval;
      if (!this.protected && this.plan(cell(this.player))) this.mode = 'Chase';
      else this.mode = 'Patrol';
    }
    if (this.mode === 'Patrol' && !this.path.length) {
      const choices = this.floor.filter(p => distance(p, this.hunter) >= 1);
      if (choices.length) this.plan(choices[Math.floor(this.random() * choices.length)]);
    }
    const dest = this.path[0];
    if (!dest) return;
    const h = this.hunter;
    const dist = distance(dest, h);
    if (dest.x !== h.x) h.face = Math.sign(dest.x - h.x);
    if (dist <= this.hunterSpeed * dt) {
      Object.assign(h, dest);
      this.path.shift();
    } else {
      h.x += (dest.x - h.x) / dist * this.hunterSpeed * dt;
      h.y += (dest.y - h.y) / dist * this.hunterSpeed * dt;
    }
  }

  tick(dt, input) {
    this.time += dt;
    this.move(input, dt);
    const pos = cell(this.player);
    if (this.balls.delete(key(pos))) {
      this.energy++;
      this.burst.push({ ...pos, start: this.time });
      if (this.collected === this.threshold) this.message('出口已开启！前往绿色传送门', 2.5);
    }
    this.burst = this.burst.filter(p => this.time - p.start < 0.3);
    for (const s of this.stations.values()) {
      if (!s.stock && s.ready <= this.time) s.stock = s.kind;
    }
    this.take();
    this.chase(dt);
    if (!this.protected && Math.hypot(this.player.x - this.hunter.x, this.player.y - this.hunter.y) < 0.66) {
      this.finished = 'CAUGHT';
    } else if (this.unlocked && this.tile(pos) === 'E') this.finished = 'EXIT';
  }

  update(seconds, input) {
    if (this.paused || this.finished) return;
    // 单步上限约为 0.052 格，避免加速穿墙或错过相向碰撞。
    while (seconds > 0 && !this.finished) {
      const dt = Math.min(1 / 120, seconds);
      this.tick(dt, input);
      seconds -= dt;
    }
  }
}
