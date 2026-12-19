'use strict';

// 本地录音与乐句共用一份 PCM 音轨。以采样点定位，离线 file:// 也无需发起请求。
const sound = {
  voices: new Set(),
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const ctx = this.ctx = new AudioContext();
    const raw = atob(sampleData);
    const pcm = new Int16Array(raw.length / 2);
    for (let i = 0; i < pcm.length; i++) pcm[i] = raw.charCodeAt(i*2) | (raw.charCodeAt(i*2+1) << 8);
    this.bank = ctx.createBuffer(1, pcm.length, 24000);
    const channel = this.bank.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768;
    this.fx = ctx.createGain();
    this.music = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -15;
    limiter.knee.value = 9;
    limiter.ratio.value = 5;
    limiter.attack.value = .004;
    limiter.release.value = .18;
    this.fx.connect(limiter);
    this.music.connect(limiter);
    this.master = ctx.createGain();
    this.master.gain.value = .89;
    limiter.connect(this.master).connect(ctx.destination);
    this.setVolume();
  },
  setVolume() {
    if (!this.ctx) return;
    if (!settings.sound) this.stop();
    for (const [bus, value] of [[this.fx,settings.volume],[this.music,settings.music]]) {
      bus.gain.setTargetAtTime(settings.sound ? value / 100 : 0, this.ctx.currentTime, .009);
    }
  },
  stop() {
    this.audition = false;
    for (const source of this.voices) {
      source.stop();
      source.disconnect();
    }
    this.voices.clear();
  },
  play(key, delay=0, gain=1, rate=1, music=false, maxTime=Infinity) {
    if (!settings.sound || document.hidden) return;
    this.start();
    const ctx = this.ctx;
    const [offset, size] = samples[key];
    const source = ctx.createBufferSource();
    source.buffer = this.bank;
    source.playbackRate.value = rate;
    const level = ctx.createGain();
    const start = ctx.currentTime + delay;
    const length = Math.min(maxTime, size / 24000 / rate);
    level.gain.setValueAtTime(gain,start);
    level.gain.setValueAtTime(gain,start+length*.88);
    level.gain.linearRampToValueAtTime(0,start+length);
    source.connect(level).connect(music ? this.music : this.fx);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      level.disconnect();
    };
    this.voices.add(source);
    source.start(start, offset/24000);
    source.stop(start+length);
  },
  variation(key, count, delay=0, gain=1, rate=1, limit) {
    this.play(key + Math.floor(Math.random()*count), delay, gain, rate*(.97+Math.random()*.06),false,limit);
  },
  tune(key,delay=0,gain=1,limit) {
    this.play(key,delay,gain,1,true,limit);
  },
  shuffle(count, span) {
    this.variation('shuffle',3,0,.8,1,span*.72);
    for (let i=0;i<count;i++) this.variation('deal',3,span*(.49+.115*i),.61);
  },
  pick(t=0) { this.variation('lift',2,t,.78); },
  flip(t=0, final=true) {
    this.variation('flip',3,t,.81);
    if (final) this.tune('cards',t+.18,.94);
  },
  drop(t=0) { this.variation('drop',3,t,.57); },
  roller(span, t=0) {
    for (let a=0; a<span; a+=.86) this.variation('roll',2,t+a,.21,.94,Math.min(.88,span-a));
  },
  land(t=0) { this.variation('clasp',3,t,.8); },
  tick(t=0) { this.variation('tick',4,t,.51); },
  suspense(t=0) { this.tune('ready',t,.86); },
  spin(t=0) { this.variation('roll',2,t+.14,.15,.8,1.4); },
  tap(level, success, action, span, t=0) {
    this.variation('thud',3,t,.78);
    const at=t+span*.32;
    if (success) {
      if (level===3) {
        this.variation('clasp',3,at,.67,.68);
        this.tune('crest',at-.04,1);
        return;
      }
      this.variation('crinkle',3,t+.04,.39,1.16,.39);
      if (level===1) this.play('glass0',at,.72);
      if (level===2) this.tune('swell',at-.03,.79);
      else this.tune('ready',at,.7);
    } else if (action==='turn') this.variation('crinkle',3,at,.44,.83);
    else if (action==='sneeze') {
      this.variation('pop',2,at,.78,1.2);
      this.variation('thud',3,at+.13,.45,1.24);
    } else if (action==='feint') this.play('glass1',at,.65,.86,false,.19);
    else if (action==='hold') this.variation('crinkle',3,at+.12,.54,1.25,.25);
    else this.variation('comic',2,at,.61);
  },
  open(level,t=0) {
    if (level===3) this.tune('rollUp',t+.23,.84,.61);
    else {
      this.variation('open',3,t,.74);
      if (level===2) this.tune('swell',t,.54,.57);
    }
  },
  reveal(scene,level=0,t=0) {
    if (scene==='classic' || scene==='group') this.variation('ding',2,t,.9);
    if (scene==='wheel') this.tune('wheel',t);
    if (scene==='gift') {
      this.variation('pop',2,t,.87,level===3 ? .72 : 1);
      if (level===1) this.play('glass1',t+.09,.7);
      if (level===3) {
        this.variation('crinkle',3,t+.16,.47);
        this.variation('crinkle',3,t+.43,.4,1.14);
      }
      this.tune(['common','rare','epic','legend'][level],t+.04);
    }
  },
  previewGrade(level) {
    this.stop();
    this.audition = true;
    this.tap(level,level>0,'squash',.84);
    const opening = level===3 ? 1.65 : 1.21;
    this.open(level,opening);
    this.reveal('gift',level,opening+(level===3 ? .85 : .59));
  },
  preview(scene) {
    this.stop();
    this.audition = true;
    if (scene==='classic') this.reveal(scene);
    if (scene==='cards') {
      this.shuffle(3,.89);
      this.pick(1.08);
      this.flip(1.23);
      this.drop(2.14);
      this.drop(2.3);
    }
    if (scene==='wheel') {
      this.roller(1.2);
      for (const at of [.4,.78,1.21]) this.land(at);
      this.suspense(1.22);
      this.spin(1.62);
      for (const at of [1.76,1.9,1.99,2.06,2.13,2.2,2.28,2.38,2.51,2.68,2.95]) this.tick(at);
      this.land(3.19);
      this.reveal(scene,0,3.34);
    }
    if (scene==='gift') {
      this.tap(0,false,'squash',.7);
      this.tap(1,true,'upgrade',.84,.8);
      this.tap(2,true,'upgrade',.84,1.74);
      this.open(2,2.75);
      this.reveal(scene,2,3.34);
    }
  }
};
