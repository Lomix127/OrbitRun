const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const jar=path.resolve(process.argv[2]||'orbit-run.jar');
const port=Number(process.env.TEST_PORT||18629);
const host='http://127.0.0.1:'+port;
const delay=t=>new Promise(r=>setTimeout(r,t));
const runDir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'orbit-e2e-'));
console.log('独立测试目录',runDir);
fs.mkdirSync(runDir,{recursive:true});
let app,browser,fd;
async function boot(){
  fd=fs.openSync(path.join(runDir,'run.log'),'a');
  app=spawn('java',['-jar',jar,'--server.port='+port],{cwd:runDir,windowsHide:true,stdio:['ignore',fd,fd]});
  for(let i=0;i<70;i++){
    if(app.exitCode!=null) throw Error('server exited');
    try {
      const res=await fetch(host);
      if(res.ok)return;
      console.log((await res.text()).slice(0,350));throw Error('http '+res.status);
    } catch(e) {if(e.message!=='fetch failed')throw e;}
    await delay(500);
  }
  throw Error('server timeout');
}
async function stop(){
  if(app && app.exitCode==null && !app.killed) {
    const done=new Promise(r=>app.once('exit',r));app.kill();await done;
  }
  if(fd)fs.closeSync(fd);
}
(async()=>{
 try {
  await boot();
  browser=await chromium.launch({executablePath:process.env.EDGE_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
  const page=await browser.newPage({viewport:{width:1380,height:805}});
  page.setDefaultTimeout(5500);
  page.on('pageerror',e=>console.error('PAGE ERROR',e.message));
  page.on('response',r=>{if(r.status()>=400)console.error('HTTP',r.status(),r.url())});
  const go=async url=>{await page.goto(host+url);await page.waitForTimeout(320);};
  const snap=async name=>page.screenshot({path:path.join(runDir,name+'.png')});
  const value = id=>page.locator('#'+id).textContent();
  const seen = text=>page.getByText(text,{exact:false}).first().waitFor({state:'visible'});
  await go('/');
  await page.click('#help');
  await page.locator('#guide button').click();
  await page.click('#next');
  assert.match(await page.locator('#start').getAttribute('href'),/game\/2/);
  await page.click('#prev');
  await snap('menu');
  const settingsLink = page.getByRole('link', { name: '设置', exact: true });
  const backToMenu = page.getByRole('link', { name: '返回主菜单', exact: true });
  await settingsLink.click();
  const initialSpeed = await page.inputValue('#speed');
  await page.locator('#speed').press('End');
  await backToMenu.click();
  await page.waitForURL(host + '/');
  await settingsLink.click();
  assert.equal(await page.inputValue('#speed'), initialSpeed);
  await page.keyboard.press('Escape');
  await page.waitForURL(host + '/');
  await settingsLink.click();
  await page.locator('#speed').press('Home');
  await page.locator('#volume').press('End');
  await page.locator('#volume').press('ArrowLeft');
  const image=await page.screenshot({clip:{x:30,y:40,width:55,height:55}});
  await page.setInputFiles('#pilot',{name:'bad.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
  await seen('文件无法读取');
  for (let id of ['pilot','bot']) {
    await page.setInputFiles('#'+id,{name:id+'.png',mimeType:'image/png',buffer:image});
    await seen(id+'.png');
  }
  const song=Buffer.from(await (await fetch(host+'/orbit.wav')).arrayBuffer());
  assert.equal(song.length,6144044);
  await page.setInputFiles('#song',{name:'theme.wav',mimeType:'audio/wav',buffer:song});
  await seen('theme.wav');
  await page.click('#preview');await seen('停止');await page.click('#preview');
  await page.click('#submit');await seen('已保存');
  await backToMenu.click();
  await page.waitForURL(host + '/');
  await settingsLink.click();
  await seen('theme.wav');await seen('pilot.png');await seen('bot.png');
  assert.equal(await value('speedOut'),'50%');
  await go('/game/1');await page.waitForSelector('#begin');await page.click('#begin');
  await page.keyboard.down('d');await delay(400);await page.keyboard.up('d');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#resume');
  let paused=await value('time');await delay(1200);assert.equal(paused,await value('time'));
  await snap('hold');await page.click('#resume');
  await page.click('#pause');await page.click('#menu');
  console.log('Settings saved, media reload and pause OK');
  await go('/settings');
  await seen('theme.wav');
  for(const btn of await page.locator('.restore').all()) await btn.click();
  await page.locator('#volume').press('Home');
  await page.click('#submit');await seen('已保存');
  // 仅在测试页手动推进帧时钟，位置、AI、输入和结算都走游戏本身。
  await page.addInitScript(()=>{
    let time=0, serial=0; const queue=new Map();
    window.requestAnimationFrame=cb=>{queue.set(++serial,cb);return serial};
    window.cancelAnimationFrame=id=>queue.delete(id);
    window.advanceFrames=(duration)=>{
      if(!time) time=performance.now();
      while(duration>0.00001){
        const dt=Math.min(40,duration);
        duration-=dt;time+=dt;
        const tasks=[...queue.values()];queue.clear();for(const cb of tasks)cb(time);
      }
    };
  });
  async function action(id){await page.locator('#'+id).evaluate(el=>el.click())}
  async function advance(ms){await page.evaluate(ms=>window.advanceFrames(ms),ms)}
  async function ready(){
    await page.waitForSelector('#begin',{state:'attached'});
    await page.waitForFunction(()=>!document.querySelector('#begin').hidden,null,{polling:60});
    await page.evaluate(()=>{document.querySelector('#begin').click();window.advanceFrames(.001)});
  }
  async function waitStatus(t){
    await page.waitForFunction(t=>document.querySelector('#status').textContent.includes(t),t,{polling:60});
  }
  await go('/game/1');
  await ready();
  await page.context().setOffline(true);
  await advance(21000);
  await waitStatus('未确认');
  assert.equal(await value('title'),'被捕了');
  await page.context().setOffline(false);
  await action('save');await waitStatus('已保存');
  await snap('caught');
  console.log('Loss, offline, retry OK');
  let won=false;
  for(let attempt=0;attempt<12&&!won;attempt++){
    await page.goto(host+'/game/1');
    await ready();
    for(const step of 'D4 S2 A4 S4 D1 W2 D6 D2 U D3 S2 A2 W4 A4 W2 D6'.split(' ')){
      if(step==='U'){
        await snap('room');
        await page.keyboard.press('Space');
      }else{
        const k=step[0].toLowerCase();
        await page.keyboard.down(k);
        await advance(Number(step.slice(1))*1000/4.1);
        await page.keyboard.up(k);
      }
      if(!await page.locator('#curtain').evaluate(el=>el.hidden))break;
    }
    await waitStatus('已保存');
    won=await value('title')==='成功逃脱';
  }
  assert.ok(won);
  await snap('win');
  console.log('Exit via item room OK', await value('desc'));
  await action('advance');
  await page.waitForURL('**/game/2');
  await ready();assert.ok((await value('count')).startsWith('0 /'));
  await snap('stage2');
  let escaped2=false;
  for(let n=0;n<48 && !escaped2;n++){
    if(n>0){
      await page.goto(host+'/game/2');
      await ready();
    }
    for(const step of 'D5 S2 A5 S6 D16 W2 A7 W2 D3 U A3 W2 A2 W2 D3 S2 D5 S2 D1 W2 A4 W2 D4'.split(' ')){
      if(step==='U')await page.keyboard.press('Space');
      else {
        const dir=step[0].toLowerCase();
        await page.keyboard.down(dir);
        await advance(Number(step.slice(1))*1000/4.1);
        await page.keyboard.up(dir);
      }
      if(!await page.locator('#curtain').evaluate(el=>el.hidden))break;
    }
    await waitStatus('已保存');
    escaped2=await value('title')==='成功逃脱';
  }
  assert.ok(escaped2);
  await snap('win2');
  console.log('Second stage exit OK',await value('desc'));
  await go('/records');
  await page.locator('tr td').first().waitFor({state:'attached'});
  const before=await page.locator('tbody tr').count();
  assert.ok(await page.locator('td.ESCAPED').count());
  assert.ok(await page.locator('td.CAUGHT').count());
  await snap('history');
  console.log('Switch level and history OK',before);
  await stop();
  await boot();
  await go('/records');
  assert.equal(await page.locator('tbody tr').count(),before);
  await go('/settings');
  assert.equal(await value('speedOut'),'50%');
  assert.equal(await value('volOut'),'0%');
  console.log('Restart persistence OK');
 } finally { if(browser)await browser.close();await stop(); }
})().catch(e=>{console.error(e);process.exitCode=1});
