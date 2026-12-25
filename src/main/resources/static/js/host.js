import { Link } from './link.js';

const $ = id => document.getElementById(id);
const transferKey = 'orbit.nextStage';

export class Host {
  constructor(onPeer, onCommand) {
    this.online = false;
    this.nextFrame = 0;
    const ticket = JSON.parse(sessionStorage.getItem(transferKey) || '{}');
    sessionStorage.removeItem(transferKey);
    this.session = {type:'host', ...ticket};

    const notify = (online, message) => {
      this.online = online;
      this.nextFrame = 0;
      $('peerStatus').textContent = message;
      $('peerStatus').classList.toggle('connected', online);
      $('pairing').hidden = online;
      onPeer(online);
    };
    this.link = new Link(() => this.session, data => {
      if (data.type === 'welcome') {
        this.session = {type:'host', code:data.code, resume:data.resume};
        $('roomCode').textContent = data.code;
        this.invite();
      } else if (data.type === 'peer') {
        notify(data.online, data.online ? '导航员已连接' : '等待导航员');
      } else if (data.type === 'error') {
        notify(false, data.message);
      } else if (data.type === 'assist' && this.online) {
        onCommand(data);
      }
    }, () => notify(false,'正在重连…'));
    $('network').onchange = () => this.invite();
    this.getAddresses();
    this.link.connect();
    $('advance')?.addEventListener('click', () => {
      this.changingStage = true;
      sessionStorage.setItem(transferKey, JSON.stringify(this.session));
    });
    window.addEventListener('pagehide', () => this.link.suspend(!this.changingStage));
    window.addEventListener('pageshow', e => { if(e.persisted) location.reload(); });
  }

  async getAddresses() {
    let options;
    try {
      const res = await fetch('/api/coop/addresses');
      options = (await res.json()).data;
      if (!Array.isArray(options) || !options.length) throw new Error();
    } catch { options = ['127.0.0.1']; }
    for (const addr of options) {
      const label = addr === '127.0.0.1' ? addr + '（仅本机）' : addr;
      $('network').add(new Option(label,addr));
    }
    this.invite();
  }

  invite() {
    const address = $('network').value;
    const code = this.session.code;
    if (!address || !code) return;
    const base = 'http://' + address + ':' + location.port + '/nav';
    $('inviteUrl').textContent = base;
    $('qr').src = '/api/coop/qr?' + new URLSearchParams({address,code});
    $('joinHint').textContent = address === '127.0.0.1'
      ? '仅本机可访问，请切换为无线网卡地址。'
      : '手机连同一 Wi-Fi 扫码，或打开下方地址输入房间号。';
  }

  sync(world, board, stage, phase, extra = {}, force = false) {
    if (!this.online || !world) return;
    const now = performance.now();
    if (!force && now < this.nextFrame && this.lastPhase === phase) return;
    this.lastPhase = phase;
    this.nextFrame = now + 85;
    const {map,player,hunter,energy,collected,threshold,total,time,until,mode,pocket,finished,unlocked} = world;
    this.link.send({type:'state', runId:board.runId, stage, phase,
      map, player, hunter, collected, threshold, total, energy, time, until, mode, pocket,
      finished, unlocked, protected:world.protected, balls:[...world.balls],
      stations:[...world.stations.values()], ...extra});
  }
}
