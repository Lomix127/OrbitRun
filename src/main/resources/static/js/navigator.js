import { Link } from './link.js';
import { Renderer } from './draw.js';

const $ = id => document.getElementById(id);
const phases = {
  ready:'等待开始', running:'导航中', paused:'已暂停', loading:'正在开局',
  saving:'结算中', unsaved:'等待重试', done:'已结束', error:'开局失败'
};
let room = '', online = false, activeRun, renderer, frame;
const link = new Link(() => ({type:'join', code:room}), receive, () => {
  online = false;
  $('joinMessage').textContent = '连接中断，正在重连…';
  $('phase').textContent = '正在重连…';
  resetControls();
});

function resetControls() {
  frame = null;
  $('navNotice').textContent = '等待电脑同步';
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
