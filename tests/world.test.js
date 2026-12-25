import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findPath, distance, safeTile, cell} from '../src/main/resources/static/js/search.js';
import {World} from '../src/main/resources/static/js/world.js';

const sql = readFileSync(new URL('../src/main/resources/data.sql',import.meta.url),'utf8');
const maps=[...sql.matchAll(/'(#[#.PHEAFIDS|]+)'/g)].map(m=>m[1].split('|'));
function create(index=0) {
  const map=maps[index];
  return new World({map,total:map.join('').split('.').length-1,speedPct:85,
    spawn:{x:map[0].length-2,y:map.length-2}},()=>0.65);
}

test('四方向 A* 最短路、起终点相同和无路',()=>{
  const s={x:13,y:7},g={x:1,y:1};
  const path=findPath(maps[0],s,g);
  assert.equal(path.length,18);
  path.forEach((p,i)=>{assert.equal(distance(i?path[i-1]:s,p),1);assert.ok(!safeTile(maps[0][p.y][p.x]));});
  assert.deepEqual(findPath(maps[0],s,s),[]);
  assert.equal(findPath(['P#H'],{x:0,y:0},{x:2,y:0}),null);
});
test('撞墙拒绝、松开即停、没有延后转弯',()=>{
  const w=create();
  w.update(0.6,'KeyW');
  assert.equal(w.player.y,1);
  w.update(0.25,'KeyD');
  const x=w.player.x;
  w.update(0.4,'KeyS');
  w.update(0.3);
  assert.equal(w.player.x,x);
  w.update(0.85,'KeyD');
  assert.equal(w.player.x,5);
  assert.equal(w.player.y,1);
  assert.equal(w.collected,4);
  w.update(0.4,'KeyA');
  assert.equal(w.collected,4);
});
test('安全屋门槛、出房免费与保护重叠',()=>{
  const w=create();
  w.energy=4;
  w.player={x:4,y:5};
  w.balls.delete('4,5'); // 已踩过门前格，避免测试时再加一点
  w.update(0.3,'KeyD');
  assert.equal(w.player.x,4);
  w.energy=5;
  w.update(0.99,'KeyD');
  assert.equal(w.pocket,'I');
  assert.equal(w.energy,0);
  w.use();
  w.update(0.75,'KeyD');
  assert.equal(w.inRoom,false);
  assert.equal(w.protected,true);
  assert.equal(w.energy,1);
  w.update(2);
  assert.equal(w.mode,'Patrol');
  assert.ok(!safeTile(w.tile(cell(w.hunter))));
  w.update(2.5);
  assert.equal(w.protected,false);
  w.update(0.5);
  assert.equal(w.mode,'Chase');
});
test('隐身先到期仍安全，暂停冻结效果与刷新',()=>{
  const w=create();
  assert.equal(w.pocket,null);
  w.player={x:8,y:5};
  w.update(.01);w.use();
  w.paused=true;
  w.update(17,'KeyA');
  assert.equal(w.time,.01);
  assert.equal(w.station.stock,null);
  w.paused=false;
  w.update(7);
  assert.ok(w.protected && w.until.I < w.time);
  w.update(8.1);
  assert.equal(w.station.stock,null);
  assert.equal(w.pocket,'I');
  assert.equal(w.mode,'Patrol');
});
test('门槛与能量独立，进入已开出口才通关',()=>{
  const w=create();
  w.player={x:12,y:1};
  w.balls=new Set([...w.balls].filter(k=>k!=='12,1').slice(0,17));
  w.update(.4,'KeyD');
  assert.equal(w.collected,38);
  assert.equal(w.unlocked,false);
  assert.equal(w.finished,null);
  w.balls.delete('2,1');
  assert.equal(w.unlocked,true);
  assert.equal(w.finished,null);
  w.update(.3,'KeyD');
  assert.equal(w.finished,'EXIT');
});
test('保护消失和收齐后接触均立即失败',()=>{
  const w=create();
  w.balls.clear();
  w.hunter={...w.player};
  w.until.I=.25;
  w.update(.2);
  assert.equal(w.finished,null);
  w.update(.1);
  assert.equal(w.finished,'CAUGHT');
});
test('第二关满槽保留、主动交换、冻结与加速',()=>{
  const w=create(1);
  w.player={x:5,y:5};w.update(.01);
  assert.equal(w.pocket,'A');
  w.player={x:13,y:5};w.update(.01);
  assert.equal(w.pocket,'A');
  w.take(true);
  assert.equal(w.pocket,'F');
  assert.equal(w.station.stock,'A');
  w.use();
  const h={...w.hunter};
  w.update(2.99);
  assert.deepEqual(w.hunter,h);
  assert.equal(w.pocket,'A');
  w.use();
  w.update(.1,'KeyD');
  assert.ok(w.player.x>13.6);
  w.update(3);
  assert.ok(w.until.A<=w.time);
});
test('追捕路径在玩家进入保护区后即刻废弃',()=>{
  const w=create();
  w.update(3.1);
  assert.equal(w.mode,'Chase');
  w.player={x:6,y:5};
  for(let i=0;i<70;i++){
    w.update(.1);
    assert.equal(w.mode,'Patrol');
    assert.equal(w.finished,null);
    assert.ok(!safeTile(w.tile(cell(w.hunter))));
  }
});
