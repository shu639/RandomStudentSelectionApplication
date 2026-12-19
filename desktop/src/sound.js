'use strict';

// 互动录音与乐句使用本地 PCM 音轨，经典模式保留 1.0 的振荡器原声。
const sound = {
  voices: new Map(),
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
    this.classic = ctx.createGain();
    this.fx = ctx.createGain();
    this.music = ctx.createGain();
    const soften = ctx.createBiquadFilter();
    soften.type = 'highshelf';
    soften.frequency.value = 2100;
    soften.gain.value = -4;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -15;
    limiter.knee.value = 9;
    limiter.ratio.value = 5;
    limiter.attack.value = .004;
    limiter.release.value = .18;
    this.fx.connect(soften).connect(limiter);
    this.music.connect(limiter);
    const interactive = ctx.createGain();
    interactive.gain.value = .89;
    this.master = ctx.createGain();
    limiter.connect(interactive).connect(this.master);
    this.classic.connect(this.master);
    this.master.connect(ctx.destination);
    this.setVolume(true);
  },
  setVolume(initial = false) {
    if (!this.ctx) return;
    if (!settings.sound) this.stop();
    const fx = settings.volume / 100;
    const music = settings.music / 100 * 10 ** (-2 / 20);
    for (const [bus, value] of [[this.classic,fx],[this.fx,fx],[this.music,music]]) {
      const gain = settings.sound ? value : 0;
      if (initial) bus.gain.value = gain;
      else bus.gain.setTargetAtTime(gain, this.ctx.currentTime, .009);
    }
  },
  track(source, level, start) {
    this.voices.set(source,{level,start});
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      level.disconnect();
    };
  },
  stop() {
    this.audition = false;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const [source, {level,start}] of this.voices) {
      if (start >= now) {
        source.stop(now);
        source.disconnect();
      } else {
        // 取消试听、切场景或跳过时，收住当前声音，避免截断波形引起爆音。
        level.gain.cancelAndHoldAtTime(now);
        level.gain.linearRampToValueAtTime(0, now+.005);
        source.stop(now+.005);
      }
    }
    this.voices.clear();
  },
  classicTone(type, frequency, gain, duration, delay, baseTime) {
    if (!settings.sound || document.hidden) return;
    this.start();
    const source = this.ctx.createOscillator();
    const level = this.ctx.createGain();
    const start = (baseTime ?? this.ctx.currentTime) + delay;
    source.type = type;
    source.frequency.setValueAtTime(frequency, start);
    level.gain.setValueAtTime(gain, start);
    level.gain.exponentialRampToValueAtTime(.001, start+duration);
    source.connect(level).connect(this.classic);
    this.track(source,level,start);
    source.start(start);
    source.stop(start+duration);
  },
  classicTick(t=0) { this.classicTone('sine',880,.08,.05,t); },
  classicDing(t=0) {
    if (!settings.sound || document.hidden) return;
    this.start();
    const now = this.ctx.currentTime;
    this.classicTone('triangle',880,.2,.4,t,now);
    this.classicTone('triangle',1320,.2,.4,t+.04,now);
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
    level.gain.setValueAtTime(0,start);
    level.gain.linearRampToValueAtTime(gain,start+Math.min(.004,length*.2));
    level.gain.setValueAtTime(gain,start+length*.88);
    level.gain.linearRampToValueAtTime(0,start+length);
    source.connect(level).connect(music ? this.music : this.fx);
    this.track(source,level,start);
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
    this.variation('shuffle',3,0,.73,1,span*.72);
    for (let i=0;i<count;i++) this.variation('deal',3,span*(.49+.115*i),.56);
  },
  pick(t=0) { this.variation('lift',2,t,.78); },
  flip(t=0, final=true) {
    this.variation('flip',3,t,.72);
    if (final) this.tune('cards',t+.18,.94);
  },
  drop(t=0) { this.variation('drop',3,t,.5); },
  roller(span, t=0) {
    for (let a=0; a<span; a+=.86) this.variation('roll',2,t+a,.165,.94,Math.min(.88,span-a));
  },
  land(t=0) { this.variation('clasp',3,t,.66); },
  tick(t=0, last=false) {
    this.variation('tick',4,t,last ? .64 : .39,last ? .9 : 1,last ? .16 : .09);
  },
  suspense(t=0) { this.tune('ready',t,.86); },
  spin(t=0, speed=1) { this.variation('roll',2,t+.14*speed,.115,.8,1.4*speed); },
  tap(level, success, action, span, t=0) {
    this.variation('thud',3,t,.67);
    const at=t+span*.32;
    if (success) {
      if (level===3) {
        this.variation('clasp',3,at,.57,.68);
        this.tune('crest',at-.04,1);
        return;
      }
      this.variation('crinkle',3,t+.04,.39,1.16,.39);
      if (level===1) this.play('glass0',at,.62);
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
      this.variation('open',3,t,.66);
      if (level===2) this.tune('swell',t,.54,.57);
    }
  },
  reveal(scene,level=0,t=0) {
    if (scene==='classic') this.classicDing(t);
    if (scene==='group') this.variation('ding',2,t,.9);
    if (scene==='wheel') this.tune('wheel',t);
    if (scene==='gift') {
      this.variation('pop',2,t,.72,level===3 ? .72 : 1);
      if (level===1) this.play('glass1',t+.09,.6);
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
    if (scene==='classic') {
      let ms = 0;
      for (let i=0; i<14; i++) {
        this.classicTick(ms/1000);
        ms += classicTiming.interval;
      }
      for (const gap of classicTiming.braking) {
        this.classicTick(ms/1000);
        ms += gap;
      }
      this.classicDing(ms/1000);
    }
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
      const motion = wheelMotion(6, 3);
      const start = 1.66;
      this.spin(start);
      let previous = 0;
      for (let ms=0; ms<motion.duration; ms+=5) {
        const {angle,stage} = motion.at(ms);
        const index = motion.indexAt(angle);
        if (index !== previous) this.tick(start+ms/1000,stage==='slide');
        previous = index;
      }
      this.reveal(scene,0,start+motion.duration/1000);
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
