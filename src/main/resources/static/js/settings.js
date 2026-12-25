import { send, mediaStore, checkFile } from './api.js';

const $ = id => document.getElementById(id);
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.repeat && !event.defaultPrevented) {
    $('backToMenu').click();
  }
});

const feedback = text => { $('feedback').textContent = text; };
const audio = new Audio();
const changes = {};
let saved = {};
let currentUrl;
let checking = 0;
const fields = [...document.querySelectorAll('input[type=file]')];
const nameOf = input => input.nextElementSibling;
function showFile(input, file) {
  nameOf(input).textContent = file?.name || '选择文件';
  nameOf(input).title = file?.name || '默认';
}
function stop() {
  audio.pause();
  $('preview').lastChild.textContent = '试听';
}
function sync() {
  $('speedOut').textContent = $('speed').value + '%';
  $('volOut').textContent = $('volume').value + '%';
  audio.volume = $('volume').value / 100;
}
$('speed').oninput = $('volume').oninput = sync;
sync();
$('config').onsubmit = e => e.preventDefault();
try {
  saved = await mediaStore();
} catch { feedback('存储不可用，仍可调整速度和音量'); }
for (const input of fields) {
  const id = input.id;
  const restore = input.closest('label').nextElementSibling;
  showFile(input, saved[id]);
  restore.onclick = () => {
    changes[id] = null;
    showFile(input, null);
    if (id === 'song') stop();
    feedback('将恢复默认资源，请保存');
  };
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    checking++;
    input.disabled = restore.disabled = true;
    if (id === 'song') stop();
    try {
      await checkFile(file, id);
      changes[id] = file;
      feedback('文件已就绪，请保存');
    } catch (e) {
      changes[id] = null;
      feedback(e.message + '，已选回默认资源，请保存');
    } finally {
      showFile(input, changes[id]);
      input.value = '';
      input.disabled = restore.disabled = false;
      checking--;
    }
  };
}
$('preview').onclick = async () => {
  if (!audio.paused) return stop();
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  const file = 'song' in changes ? changes.song : saved.song;
  currentUrl = file ? URL.createObjectURL(file) : null;
  audio.src = currentUrl || '/orbit.wav';
  try {
    await audio.play();
    $('preview').lastChild.textContent = '停止';
  } catch { feedback('无法播放这段音乐'); }
};
audio.onended = stop;
$('config').onsubmit = async e => {
  e.preventDefault();
  if (checking) return feedback('文件检查中，请稍候');
  $('submit').disabled = true;
  try {
    await send('/api/settings', { speedPct:+$('speed').value, volume:+$('volume').value }, 'PUT');
    if (Object.keys(changes).length) await mediaStore(changes);
    feedback('已保存，下一局生效');
  } catch(e) { feedback(e.message); }
  finally { $('submit').disabled = false; }
};
