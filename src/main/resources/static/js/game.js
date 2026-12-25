import { World, items } from './world.js';
import { directions } from './search.js';
import { Renderer } from './draw.js';
import { Host } from './host.js';
import { Assist } from './assist.js';
import { CoopView } from './vision.js';
import { send, mediaStore, checkFile } from './api.js';

const $ = id => document.getElementById(id);
const arena = document.querySelector('.arena');
const levelId = Number(arena.dataset.id);
const coop = document.body.classList.contains('coop');
let host, assist;
sessionStorage.setItem('stage', String(levelId));
const title = $('title').textContent;
const custom = {};
const audio = new Audio('/orbit.wav');
audio.loop = true;
audio.volume = Number(arena.dataset.volume) / 100;
audio.muted = audio.volume === 0;
if (audio.muted) $('mute').querySelector('span').textContent = '音乐关';
let state = 'loading';
let world, renderer, board, pending, last;
const keys = new Set();
const actions = ['begin','resume','restart','save','advance'];
const fmt = n => String(Math.floor(n)).padStart(2, '0');

function text(id, value) {
  const el=$(id);
  if(el.textContent !== String(value)) el.textContent=value;
}
function sync(force=false) {
  if (assist && state !== 'loading') host.sync(world,board,title,state,{support:assist.status(world)},force);
}
function receiveCommand(message) {
  if (!host.online || !assist?.apply(world,state,message)) return;
  renderer.render(world);
  hud();
  sync(true);
}
function peerChanged(online) {
  $('begin').disabled = $('resume').disabled = !online;
  if (!online && state === 'running') pause();
  sync(true);
}
function overlay(label, header, message, buttons, info='') {
  $('curtain').hidden=false;
  text('tagline',label);text('title',header);text('desc',message);text('status',info);
  for (const id of actions) if ($(id)) $(id).hidden=!buttons.includes(id);
  $('pause').disabled=true;
  $('use').disabled=true;
  if (coop) {
    document.querySelector('.room').hidden = !['ready','paused'].includes(state);
    sync(true);
  }
}
function hud() {
  text('count', world.collected + ' / ' + world.total);
  text('gate', world.unlocked ? '出口已开' : '还差 ' + (world.threshold-world.collected) + ' 颗');
  $('gate').classList.toggle('open',world.unlocked);
  $('fill').style.width = (world.collected/world.total*100) + '%';
  text('energy',world.energy);
  text('time',fmt(world.time/60) + ':' + fmt(world.time%60));
  text('slot', items[world.pocket] || '空槽');
  const effects=Object.entries(world.until).filter(([,end])=>end>world.time)
      .map(([kind,end])=>items[kind]+' '+Math.ceil(end-world.time)+'s');
  let hint = world.unlocked ? '前往绿色出口' : '收集 70% 开启出口';
  if (world.inRoom) hint = '安全屋内，出门免费';
  if (world.time < world.noticeUntil) hint=world.notice;
  if (world.pocket && world.station?.stock) hint='按 E 换取' + items[world.station.stock];
  if (effects.length) hint=effects.join(' / ') + (world.inRoom?' · 安全屋':'');
  text('signal',hint);
  const mode=world.until.F>world.time?'已冻结':world.mode==='Idle'?
    '等待 '+Math.max(0, Math.ceil(3-world.time))+'s':world.mode==='Patrol'?'巡逻中':'追捕中';
  text('hunter',mode);
  if (assist) {
    const {direction,reveal,taunt} = assist.status(world);
    const range = reveal ? '全图共享 ' + reveal + 's' : '局部视野 3 × 3';
    text('guidance',direction ? '导航员  ' + direction + '　·　' + range : range);
    $('guidance').classList.toggle('marked',Boolean(direction));
    text('taunt',taunt ? '巡查机　' + taunt : '');
  }
}
async function prepare() {
  keys.clear();
  state='loading';
  audio.pause();
  pending=null;
  overlay('ORBIT RUN',title,'正在准备地图…',[]);
  try {
    board = await send(coop ? '/api/runs/coop' : '/api/runs',{levelId});
    world = new World(board);
    if (coop) {
      assist = new Assist(board.runId);
      renderer = new CoopView($('map'),board.map,custom,assist);
    } else renderer = new Renderer($('map'),board.map,custom);
    renderer.render(world);
    hud();
    state='ready';
    overlay('STAGE ' + fmt(levelId), title,
      (coop ? '电脑用 WASD 移动，只能看到周围八格。手机看全图指路。\n' : '') +
      '收集 ' + world.threshold + ' / ' + world.total + ' 颗能量球，前往出口。\n追捕速度 ' + board.speedPct + '% · 开局 3 秒后开始追捕',
      ['begin']);
    $('begin').focus({preventScroll:true});
  } catch (err) {
    state='error';
    overlay('OFFLINE','暂时无法开局',err.message,['restart']);
  }
}

function playMusic() {
  if (!audio.muted && audio.volume>0) audio.play().catch(()=> {
    if(state==='running') world.message('音乐加载失败，请检查设置');
  });
}
function play() {
  if(state!=='paused' && state!=='ready') return;
  if(coop && !host.online) return;
  keys.clear();
  state='running';
  world.paused=false;
  $('curtain').hidden=true;
  $('use').disabled=$('pause').disabled=false;
  last=performance.now();
  sync(true);
  playMusic();
  frameId=requestAnimationFrame(frame);
}
function pause() {
  if(state!=='running') return;
  state='paused';
  world.paused=true;
  keys.clear();
  audio.pause();
  cancelAnimationFrame(frameId);
  overlay('PAUSED','游戏暂停','已收集 ' + world.collected + ' 颗 · ' + $('time').textContent,['resume','restart']);
}
let frameId;
function frame(now) {
  if(state!=='running') return;
  const dt = Math.max(0,Math.min((now-last)/1000,0.1));
  last=now;
  world.update(dt,[...keys].at(-1));
  assist?.observe(world);
  renderer.render(world);
  hud();
  sync();
  if(world.finished) {
    pending=Object.freeze({event:world.finished,collected:world.collected,elapsedMs:Math.round(world.time*1000)});
    audio.pause();
    settle();
  } else frameId=requestAnimationFrame(frame);
}
async function settle() {
  if(state==='saving'||!pending) return;
  state='saving';
  const win=pending.event==='EXIT';
  const heading=win?(world.collected===board.total?'完美通关':'成功逃脱'):'被捕了';
  const stats='收集 '+world.collected+' / '+world.total+' 颗 · 用时 '+$('time').textContent
    + (assist ? '\n' + $('taunt').textContent : '');
  overlay('RESULT',heading,stats,[],'保存成绩中…');
  try {
    const score=await send('/api/runs/'+board.runId+'/finish',pending);
    state='done';
    overlay('RUN '+fmt(board.runId),heading,stats,score.result==='CAUGHT'?['restart']:['advance','restart'],'成绩已保存');
    if (!win || !$('advance')) $('restart').classList.add('gold');
    else $('restart').classList.remove('gold');
  } catch (err) {
    state='unsaved';
    overlay('RESULT',heading,stats,['save'],'成绩未确认，可重试。'+err.message);
  }
}
$('begin').onclick=$('resume').onclick=play;
$('restart').onclick=prepare;
$('save').onclick=settle;
$('pause').onclick=pause;
$('use').onclick=()=>{if(state==='running')world.use();};
$('swap').onclick=()=>{if(state==='running')world.take(true);};
$('mute').onclick=()=>{
  audio.muted=!audio.muted;
  if(!audio.muted && audio.volume === 0) audio.volume = 0.35;
  $('mute').querySelector('span').textContent=audio.muted?'音乐关':'音乐开';
  if(!audio.muted && state==='running') playMusic();
};
window.addEventListener('keydown',e=>{
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code==='Escape' && !e.repeat) {
    if(state==='paused') play(); else pause();
    return;
  }
  if(state!=='running') return;
  if(directions[e.code] || e.code==='Space' || e.code==='KeyE') e.preventDefault();
  if(e.repeat) return;
  if(directions[e.code]) keys.add(e.code);
  if(e.code==='Space') world.use();
  if(e.code==='KeyE') world.take(true);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
for (const button of document.querySelectorAll('[data-move]')) {
  button.onpointerdown = e => {
    if(state!=='running') return;
    button.setPointerCapture(e.pointerId);
    keys.add(button.dataset.move);
  };
  button.onlostpointercapture = () => keys.delete(button.dataset.move);
}

try {
  const files=await mediaStore();
  for (const id of ['pilot','bot']) {
    if(files[id]) custom[id]=await checkFile(files[id],id);
  }
  if(files.song) audio.src=URL.createObjectURL(files.song);
} catch { text('signal','本地素材不可用，使用默认资源'); }
if (coop) {
  if ($('advance')) $('advance').href += '?coop=true';
  peerChanged(false);
  host = new Host(peerChanged, receiveCommand);
}
await prepare();
