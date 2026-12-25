const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const jar=path.resolve(process.argv[2]||'orbit-run.jar');
const port=Number(process.env.TEST_PORT||18631);
const host='http://127.0.0.1:'+port;
const delay=t=>new Promise(r=>setTimeout(r,t));
const runDir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'orbit-coop-'));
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
  browser=await chromium.launch({executablePath:process.env.EDGE_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true,args:["--no-proxy-server"]});
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(5500);
  page.on('pageerror',e=>console.error('PAGE ERROR',e.message));
  page.on('response',r=>{if(r.status()>=400)console.error('HTTP',r.status(),r.url())});

  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  phone.setDefaultTimeout(6000);
  const errors=[];
  for(const tab of [page,phone]){
    // 只在测试浏览器保存连接引用，模拟传输中断，重试交给真实页面。
    await tab.addInitScript(()=>{
      const WebSocketImpl=window.WebSocket;
      window.WebSocket=class extends WebSocketImpl {
        constructor(...args){super(...args);window.testLink=this;}
      };
    });
    tab.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    tab.on('response',r=>{if(r.status()>=400) errors.push(r.url()+' '+r.status())});
  }
  const snap=async (name,tab=page)=>tab.screenshot({path:path.join(runDir,name+'.png'),fullPage:true});
  const val=(id,tab=page)=>tab.locator('#'+id).textContent();
  const wait=(tab,selector)=>tab.locator(selector).waitFor({state:'visible'});
  await page.goto(host+'/');
  await page.click('#next');
  assert.match(await page.getAttribute('#coop','href'),/game\/2\?coop=true/);
  await page.click('#prev');
  await snap('home');
  await page.click('#coop');
  await wait(page,'#begin:disabled');
  await page.waitForFunction(()=>document.querySelector('#qr').naturalWidth===300);
  const code=await val('roomCode');
  assert.match(code,/^\d{6}$/);
  await snap('invite');
  const nav=await val('inviteUrl');
  assert.equal((await fetch(new URL('/settings',nav))).status,nav.startsWith(host+'/')?200:403);
  await phone.goto(nav);
  await phone.fill('#code','000000');
  await phone.click('#connect');
  await wait(phone,'#connect:enabled');
  assert.match(await val('joinMessage',phone),/不存在/);
  await phone.goto(nav+'#'+code);
  await wait(page,'#begin:enabled');
  await phone.waitForFunction(()=>document.querySelector('#overview').width>300);
  assert.equal(await val('stage',phone),await val('title'));
  await snap('phone',phone);
  const third=await browser.newPage();
  await third.goto(nav+'#'+code);
  await third.waitForFunction(()=>document.querySelector('#joinMessage').textContent.includes('已有导航员'),null,{timeout:4500});
  await third.close();
  assert.equal(await phone.locator('[data-command]:enabled').count(),0);
  await page.click('#begin');
  for(const tab of [phone,page]){
    await tab.evaluate(()=>window.testLink.close());
    await wait(page,'#resume:disabled');
    await wait(page,'#resume:enabled');
    assert.equal(await val('roomCode'),code);
    await phone.waitForFunction(()=>document.querySelector('#phase').textContent==='已暂停');
    await page.click('#resume');
  }
  console.log('Phone and PC transport reconnect, same room, no automatic resume OK');
  await page.keyboard.down('d');
  await phone.waitForFunction(()=>!document.querySelector('#navCount').textContent.startsWith('收集 0 '));
  await page.keyboard.up('d');
  const skill=command=>phone.locator('[data-command="'+command+'"]');
  await skill('RIGHT').click();
  await page.waitForFunction(()=>document.querySelector('#guidance').textContent.includes('向右'));
  await snap('run');
  await skill('FREEZE').click();
  await page.waitForFunction(()=>document.querySelector('#hunter').textContent==='已冻结');
  assert.match(await val('taunt'),/冻/);
  await snap('active',phone);
  await skill('REVEAL').click();
  await page.waitForFunction(()=>document.querySelector('#guidance').textContent.includes('全图共享'));
  assert.equal(await phone.locator('[data-command]:enabled').count(),0);
  await snap('shared');
  await phone.goto('about:blank');
  await wait(page,'#resume:disabled');
  const paused=await val('time');
  await page.keyboard.press('Escape');
  await delay(1100);
  assert.equal(await val('time'),paused);
  await phone.goto(nav);
  await phone.fill('#code',code);
  await phone.click('#connect');
  await wait(page,'#resume:enabled');
  await phone.waitForFunction(()=>document.querySelector('#phase').textContent==='已暂停');
  await page.click('#resume');
  await phone.waitForFunction(()=>document.querySelector('#phase').textContent==='导航中');
  await page.waitForFunction(()=>document.querySelector('#guidance').textContent.includes('局部视野'));
  await page.click('#pause');
  console.log('Room, QR, map, exclusive seat, disconnect + manual reconnect OK');
  await page.click('#menu');
  await wait(phone,'#entry');
  // 仅在测试页手动推进帧时钟，位置、AI、输入和结算都走游戏本身。
  await page.addInitScript(()=>{
    let time=0, serial=0; const queue=new Map();
    window.requestAnimationFrame=cb=>{queue.set(++serial,cb);return serial};
    window.cancelAnimationFrame=id=>queue.delete(id);
    window.resetTime=()=>{time=performance.now()};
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
    await page.waitForFunction(()=>document.querySelector('#begin:enabled') && !document.querySelector('#begin').hidden,null,{polling:60});
    await page.evaluate(()=>{document.querySelector('#begin').click();window.resetTime();window.advanceFrames(.001)});
  }
  async function waitStatus(t){
    await page.waitForFunction(t=>document.querySelector('#status').textContent.includes(t),t,{polling:60});
  }

  await page.goto(host+'/game/1?coop=true');
  await page.waitForFunction(()=>document.querySelector('#qr').naturalWidth===300,null,{polling:60});
  const sameRoom=await val('roomCode');
  await phone.goto(nav+'#'+sameRoom);
  await ready();
  await advance(25000);
  await waitStatus('已保存');
  assert.equal(await val('title'),'被捕了');
  await phone.waitForFunction(()=>document.querySelector('#navNotice').textContent.includes('被捕'));
  async function escapeVia(route,attempts,restart) {
    for(let i=0;i<attempts;i++) {
      if(i || restart)await action('restart');
      await ready();
      for (const step of route.split(' ')) {
        if(step==='U') await page.keyboard.press('Space');
        else {
          const k=step[0].toLowerCase();
          await page.keyboard.down(k);
          await advance(Number(step.slice(1))*1000/4.1);
          await page.keyboard.up(k);
        }
        if(!await page.locator('#curtain').evaluate(el=>el.hidden))break;
      }
      await waitStatus('已保存');
      if(await val('title')==='成功逃脱')return;
    }
    assert.fail('No successful route');
  }
  await escapeVia('D4 S2 A4 S4 D1 W2 D6 D2 U D3 S2 A2 W4 A4 W2 D6',12,true);
  await phone.waitForFunction(()=>document.querySelector('#navNotice').textContent.includes('成功逃脱'));
  console.log('Skill activation, clocks, pursuit, loss, retry and first exit OK');
  await action('advance');
  await page.waitForURL('**/game/2?coop=true');
  await phone.waitForFunction(()=>document.querySelector('#stage').textContent==='双子航站');
  assert.equal(await val('roomCode'),sameRoom);
  await escapeVia('D5 S2 A5 S6 D16 W2 A7 W2 D3 U A3 W2 A2 W2 D3 S2 D5 S2 D1 W2 A4 W2 D4',48,false);
  await phone.waitForFunction(()=>document.querySelector('#navNotice').textContent.includes('成功逃脱'));
  await snap('won2',phone);
  await action('menu');
  await wait(phone,'#entry');
  await page.goto(host+'/records');
  const history=await page.locator('tbody').textContent();
  assert.match(history,/双子航站 · 双人/);
  assert.match(history,/月环码头 · 双人/);
  assert.deepEqual(errors,[]);
  console.log('Two stages using the same room, co-op records and exit OK');
 } finally { if(browser)await browser.close();await stop(); }
})().catch(e=>{console.error(e);process.exitCode=1});
