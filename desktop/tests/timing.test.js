'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// 直接加载浏览器使用的时序代码，无需音频设备或第三方测试依赖。
const code = readFileSync(join(__dirname,'../src/timing.js'),'utf8');
const { classicTiming, wheelMotion } = vm.runInNewContext(code + '\n({ classicTiming, wheelMotion })');

test('经典模式沿用 1.0 的滚动间隔与四次减速', () => {
  assert.equal(classicTiming.interval, 60);
  assert.deepEqual(Array.from(classicTiming.braking, n => +n.toFixed(3)), [96,153.6,245.76,393.216]);
});

for (let count=2; count<=6; count++) {
  test(count + ' 个扇区，所有目标都先停在相邻格，最后只跨一格', () => {
    for (let target=0; target<count; target++) {
      for (const seed of [0,.19,.5,.87,.999999]) {
        const m = wheelMotion(count,target,()=>seed);
        const previous = (target+1) % count;
        const pause = m.at(m.holdStart);
        const hold = m.slideStart - m.holdStart;
        const slide = m.settleStart - m.slideStart;
        assert.ok(hold>=300 && hold<=700 && slide>=400 && slide<=700);
        assert.equal(pause.stage,'hold');
        assert.equal(m.indexAt(pause.angle), previous);
        assert.equal(m.at(m.slideStart-1).angle,pause.angle);
        assert.equal(m.at(m.duration).angle,m.finish);
        assert.equal(m.indexAt(m.finish),target);
        const changes = [];
        let index = previous;
        for (let ms=m.holdStart; ms<=m.duration; ms+=4) {
          const frame = m.at(ms);
          const next = m.indexAt(frame.angle);
          if (next !== index) changes.push([frame.stage,next]);
          index = next;
        }
        assert.deepEqual(changes,[['slide',target]]);
      }
    }
  });
}
