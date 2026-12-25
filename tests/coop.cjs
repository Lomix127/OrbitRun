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
  await phone.goto('about:blank');
  await phone.goto(nav+'#'+code);
  await wait(page,'#begin:enabled');
  await phone.waitForFunction(()=>document.querySelector('#overview').width>300);
  assert.equal(await val('stage',phone),await val('title'));
  await snap('phone',phone);
  const third=await browser.newPage();
  await third.goto(nav+'#'+code);
  await third.waitForFunction(()=>document.querySelector('#joinMessage').textContent.includes('已有导航员'),null,{timeout:4500});
  await third.close();
  await page.click('#begin');
  await page.keyboard.down('d');
  await phone.waitForFunction(()=>!document.querySelector('#navCount').textContent.startsWith('收集 0 '));
  await page.keyboard.up('d');
  await snap('run');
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
  await page.click('#pause');
  console.log('Room, QR, map, exclusive seat, disconnect + manual reconnect OK');
  await page.click('#menu');
  await wait(phone,'#entry');
  assert.deepEqual(errors,[]);
 } finally { if(browser)await browser.close();await stop(); }
})().catch(e=>{console.error(e);process.exitCode=1});
