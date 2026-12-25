import test from 'node:test';
import assert from 'node:assert/strict';
import { Assist } from '../src/main/resources/static/js/assist.js';
import { sight } from '../src/main/resources/static/js/vision.js';
import { World } from '../src/main/resources/static/js/world.js';
import { tile } from '../src/main/resources/static/js/draw.js';

function setup() {
  const world = new World({map:['#######','#P...E#','#######'],total:3,speedPct:70,spawn:{x:4,y:1}});
  const assist = new Assist(7);
  const use = (command,phase='running',runId=7)=>assist.apply(world,phase,{command,runId});
  return {world,assist,use};
}

test('八格视野复制区域严格为 3×3，越过格子中线时换格，画面跟随连续移动',()=>{
  for (const x of [1,1.1,1.49,1.5,1.6,2,2.48,3]) {
    const clip=sight({x,y:1},480,288);
    assert.equal(clip.size,3*tile);
    assert.equal(clip.sx,(Math.round(x)-1)*tile);
    assert.equal(clip.sy,0);
    const relative=x-Math.round(x)+1.5;
    assert.ok(Math.abs(clip.dx + relative*clip.span/3 - 240) <= 0.501);
  }
});

test('无效、过期或暂停的指令不能移动玩家或消耗技能，方向共用冷却',()=>{
  const {world,assist,use}=setup();
  assert.equal(use('LEFT','ready'),false);
  assert.equal(use('REVEAL','running',6),false);
  assert.equal(use('MOVE'),false);
  assert.equal(use('UP'),true);
  assert.equal(use('DOWN'),false);
  world.paused=true;
  assert.equal(use('FREEZE'),false);
  world.update(99);
  assert.equal(assist.status(world).markWait,5);
  assert.equal(assist.status(world).direction,'↑ 向上');
  assert.equal(world.player.x,1);
  world.paused=false;
  world.time=3;
  assert.equal(assist.status(world).direction,'');
  assert.equal(use('RIGHT'),false);
  world.time=5;
  assert.equal(use('RIGHT'),true);
  world.finished='EXIT';
  assert.equal(use('FREEZE'),false);
});

test('共享视野持续四秒，冷却三十秒，重试按新局计时',()=>{
  const {world,assist,use}=setup();
  assert.equal(use('REVEAL'),true);
  world.time=3.5;
  assert.equal(assist.status(world).reveal,1);
  world.time=4;
  assert.equal(assist.status(world).reveal,0);
  assert.equal(use('REVEAL'),false);
  world.time=30;
  assert.equal(use('REVEAL'),true);
  assert.equal(setup().use('REVEAL'),true);
});

test('冻结仅停止移动，不能免碰撞。道具冻结期间不额外扣次数',()=>{
  const {world,assist,use}=setup();
  world.time=4;
  world.pocket='F';
  world.use();
  assert.equal(use('FREEZE'),false);
  assert.equal(assist.status(world).freezeLeft,2);
  world.time=7;
  assert.equal(use('FREEZE'),true);
  assert.equal(world.until.F,9);
  world.update(1);
  assert.equal(world.hunter.x,4);
  world.time=46;
  assert.equal(use('FREEZE'),false);
  world.time=47;
  assert.equal(use('FREEZE'),true);
  world.time=87;
  assert.equal(use('FREEZE'),false);
  assert.equal(assist.status(world).freezeLeft,0);
  world.until.F=89;
  world.hunter.x=1;
  world.update(.01);
  assert.equal(world.finished,'CAUGHT');
});

test('追捕者只在事件发生时发言，开门和结局优先',()=>{
  const {world,assist}=setup();
  world.time=3;
  world.mode='Chase';
  assist.observe(world);
  assert.match(assist.status(world).taunt,/导航员/);
  world.time=6;
  assist.observe(world);
  assert.equal(assist.status(world).taunt,'');
  world.balls.clear();
  assist.observe(world);
  assert.match(assist.status(world).taunt,/门开/);
  world.finished='EXIT';
  assist.observe(world);
  assert.match(assist.status(world).taunt,/出口/);
});
