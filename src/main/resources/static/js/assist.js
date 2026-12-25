// 所有技能都用对局时间计时，暂停、断线时不会消耗效果和冷却。
const arrows = { UP:'↑ 向上', DOWN:'↓ 向下', LEFT:'← 向左', RIGHT:'→ 向右' };
const seconds = (end, now) => Math.max(0, Math.ceil(end - now));

export class Assist {
  constructor(runId) {
    this.runId = runId;
    this.freezeLeft = 2;
    this.freezeReady = this.markReady = this.revealReady = 0;
    this.markEnd = this.revealEnd = this.speechEnd = 0;
    this.lastMode = 'Idle';
    this.inRoom = this.unlocked = false;
  }

  apply(world, phase, {command, runId}) {
    if (phase !== 'running' || runId !== this.runId || world.paused || world.finished) return false;
    const now = world.time;
    if (Object.hasOwn(arrows, command) && now >= this.markReady) {
      this.mark = command;
      this.markEnd = now + 3;
      this.markReady = now + 5;
    } else if (command === 'REVEAL' && now >= this.revealReady) {
      this.revealEnd = now + 4;
      this.revealReady = now + 30;
    } else if (command === 'FREEZE' && this.freezeLeft && now >= this.freezeReady && now >= world.until.F) {
      world.until.F = now + 2;
      this.freezeReady = now + 40;
      this.freezeLeft--;
      this.say('谁把我的推进器冻住了？', now);
    } else return false;
    return true;
  }

  say(line, now) {
    this.speech = line;
    this.speechEnd = now + 2.6;
  }

  // 只在状态切换时发言，避免每帧重复触发。
  observe(world) {
    const now = world.time;
    if (world.finished === 'CAUGHT') this.say('两个人也没甩掉我！', now);
    else if (world.finished === 'EXIT') this.say('下次我守在出口。', now);
    else if (world.unlocked && !this.unlocked) this.say('门开了，你敢过去吗？', now);
    else if (now >= this.speechEnd + 1) {
      if (world.inRoom && !this.inRoom) this.say('有本事别躲在蓝门后面！', now);
      else if (world.mode === 'Chase' && this.lastMode !== 'Chase') {
        this.say(this.lastMode === 'Idle' ? '导航员，猜猜我在哪儿？' : '又见面了。', now);
      }
    }
    this.lastMode = world.mode;
    this.inRoom = world.inRoom;
    this.unlocked = world.unlocked;
  }

  status(world) {
    const now = world.time;
    return {
      direction:now < this.markEnd ? arrows[this.mark] : '',
      markWait:seconds(this.markReady,now),
      reveal:seconds(this.revealEnd,now),
      revealWait:seconds(this.revealReady,now),
      freezeLeft:this.freezeLeft,
      freezeWait:seconds(Math.max(this.freezeReady,world.until.F),now),
      taunt:now < this.speechEnd ? this.speech : ''
    };
  }
}
