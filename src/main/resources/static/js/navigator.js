import { Link } from './link.js';
import { Renderer, tile } from './draw.js';
import { cell } from './search.js';

const $ = id => document.getElementById(id);
const phases = {
  ready:'等待开始', running:'导航中', paused:'已暂停', loading:'正在开局',
  saving:'结算中', unsaved:'等待重试', done:'已结束', error:'开局失败'
};
let room = '', online = false, activeRun, renderer, frame;
const buttons = document.querySelectorAll('[data-command]');
const link = new Link(() => ({type:'join', code:room}), receive, () => {
  online = false;
  $('joinMessage').textContent = '连接中断，正在重连…';
  $('phase').textContent = '正在重连…';
  resetControls();
});

function resetControls() {
  frame = null;
  buttons.forEach(button => button.disabled = true);
  $('radio').textContent = '';
  $('navNotice').textContent = '等待电脑同步';
}
function controls(msg) {
  const {direction,markWait,reveal,revealWait,freezeLeft,freezeWait,taunt} = msg.support;
  for (const button of buttons) {
    const name = button.dataset.command;
    const blocked = name === 'REVEAL' ? revealWait : name === 'FREEZE' ? !freezeLeft || freezeWait : markWait;
    button.disabled = msg.phase !== 'running' || !!blocked || !!msg.finished;
  }
  $('markStatus').textContent = markWait ? (direction || '标记已结束') + ' · 冷却 ' + markWait + ' 秒' : '显示 3 秒 · 冷却 5 秒';
  $('revealStatus').textContent = reveal ? '共享中 ' + reveal + ' 秒' :
    revealWait ? '冷却 ' + revealWait + ' 秒' : '4 秒 · 冷却 30 秒';
  $('freezeStatus').textContent = !freezeLeft ? '本局已用完' :
    (freezeWait ? '冷却 ' + freezeWait + ' 秒' : '2 秒') + ' · 余 ' + freezeLeft + ' 次';
  $('radio').textContent = taunt ? '巡查机　' + taunt : '冻结只会让追捕者停下，接触仍会被捕。';
  $('radio').classList.toggle('speaking',Boolean(taunt));
}
for (const button of buttons) {
  button.onclick = () => {
    if (!online || frame?.phase !== 'running' || button.disabled) return;
    link.send({type:'assist', command:button.dataset.command, runId:frame.runId});
  };
}

function outline(msg) {
  const {x,y} = cell(msg.player);
  const g = renderer.ctx;
  g.save();
  g.lineWidth = 2;
  g.strokeStyle = '#8dfaff';
  g.setLineDash([6,4]);
  g.strokeRect((x-1)*tile+1,(y-1)*tile+1,3*tile-2,3*tile-2);
  g.restore();
}
function exit(message) {
  room = '';
  online = false;
  link.suspend(true);
  resetControls();
  history.replaceState(null, '', '/nav');
  $('joinMessage').textContent = message;
  $('connect').disabled = false;
  $('radar').hidden = true;
  $('entry').hidden = false;
}
function join(code) {
  room = code;
  $('code').value = code;
  $('connect').disabled = true;
  $('joinMessage').textContent = '正在连接…';
  link.connect();
}
function receive(msg) {
  if (msg.type === 'error') return exit(msg.message);
  if (msg.type === 'welcome') {
    history.replaceState(null, '', '/nav#' + msg.code);
    $('entry').hidden = true;
    $('radar').hidden = false;
    $('roomLabel').textContent = '导航台 / ' + msg.code;
  }
  if (msg.type === 'peer') {
    online = msg.online;
    resetControls();
    $('phase').textContent = online ? '连接成功' : '等待电脑重连';
  }
  if (msg.type !== 'state' || !online) return;
  frame = msg;
  if (msg.runId !== activeRun) {
    activeRun = msg.runId;
    renderer = new Renderer($('overview'),msg.map,{});
  }
  renderer.render({...msg, burst:[]});
  if (!msg.support.reveal) outline(msg);
  controls(msg);
  $('stage').textContent = msg.stage;
  $('phase').textContent = phases[msg.phase] || '等待开始';
  $('navCount').textContent = '收集 ' + msg.collected + ' / ' + msg.total;
  $('navEnergy').textContent = '能量 ' + msg.energy;
  $('navItem').textContent = '道具 ' + ({I:'隐身',A:'加速',F:'冻结'}[msg.pocket] || '空');
  $('navHunter').textContent = msg.until.F > msg.time ? '已冻结' :
    ({Idle:'待命中',Chase:'追捕中',Patrol:'巡逻中'}[msg.mode]);
  $('navNotice').textContent = msg.finished ? (msg.finished === 'EXIT' ? '成功逃脱！' : '行动者被捕') :
    msg.phase !== 'running' ? '等待电脑开始或继续' :
    msg.unlocked ? '出口已开，指引行动者前往出口' : '距离开门还差 ' + (msg.threshold - msg.collected) + ' 颗';
}
$('leave').onclick = () => exit('已退出房间');
$('joinForm').onsubmit = e => {e.preventDefault(); join($('code').value);};
document.addEventListener('visibilitychange', () => {
  if (!room) return;
  if (document.hidden) {
    online = false;
    link.suspend(true);
    resetControls();
  } else link.connect();
});
window.addEventListener('pagehide', () => link.suspend(true));
window.addEventListener('pageshow', e => { if(e.persisted && room) link.connect(); });
function followInvite() {
  const invite = location.hash.slice(1);
  if (!room && /^[0-9]{6}$/.test(invite)) join(invite);
}
window.addEventListener('hashchange', followInvite);
followInvite();
