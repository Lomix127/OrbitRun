const stages = [...document.querySelectorAll('.stage')];
const start = document.querySelector('#start');
const guide = document.querySelector('#guide');
document.querySelector('#help').onclick = () => guide.showModal();
if (stages.length) {
  let current = Math.max(0, stages.findIndex(s => s.dataset.id === sessionStorage.getItem('stage')));
  function select(offset) {
    current = (current + offset + stages.length) % stages.length;
    stages.forEach((s, index) => { s.hidden = index !== current; });
    const id = stages[current].dataset.id;
    start.href = '/game/' + id;
    document.querySelector('#coop').href = start.href + '?coop=true';
    sessionStorage.setItem('stage', id);
  }
  select(0);
  document.querySelector('#prev').onclick = () => select(-1);
  document.querySelector('#next').onclick = () => select(1);
  window.addEventListener('keydown', e => {
    if (guide.open || e.repeat) return;
    if (e.key === 'ArrowLeft') select(-1);
    if (e.key === 'ArrowRight') select(1);
    if (e.key === 'Enter' && e.target === document.body) start.click();
  });
}
