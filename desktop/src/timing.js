'use strict';

// 经典点名和设置中的试听共用 1.0 的节奏，单位为毫秒。
const classicTiming = {
  interval: 60,
  get braking() {
    return [1, 2, 3, 4].map(i => this.interval * 1.6 ** i);
  }
};

// 顺时针旋转时，指针依次经过编号递减的扇区。抽取结果在生成轨迹前已确定。
function wheelMotion(count, target, random = Math.random) {
  const step = 360 / count;
  const turns = 2 + Math.floor(random() * 2);
  const finish = turns * 360 + ((count - target) % count) * step;
  // 假停点始终在前一格内。半圆对决给最后的滑动多留一点时间。
  const distance = (.56 + .44 * random()) * step;
  const pauseAngle = finish - distance;
  const accelerate = 300;
  const brakeStart = accelerate + 800;
  const braking = 800;
  const holdStart = brakeStart + braking;
  const slideStart = holdStart + 300 + random() * 400;
  const settleStart = slideStart + (count === 2 ? 580 + random() * 120 : 400 + random() * 300);
  const duration = settleStart + 300;

  // 加速、匀速和减速共用一个峰值角速度，衔接处速度连续。
  const power = 2.2 + random() * 1.3;
  const velocity = pauseAngle / (accelerate / 2 + 800 + braking / power);
  function at(ms) {
    if (ms < accelerate) return { stage:'start', angle: velocity * ms * ms / (2 * accelerate) };
    if (ms < brakeStart) return { stage:'cruise', angle: velocity * (ms - accelerate / 2) };
    if (ms < holdStart) {
      const remaining = (holdStart - ms) / braking;
      return { stage:'brake', angle: pauseAngle - velocity * braking / power * remaining ** power };
    }
    if (ms < slideStart) return { stage:'hold', angle: pauseAngle };
    if (ms < settleStart) {
      const u = (ms - slideStart) / (settleStart - slideStart);
      return { stage:'slide', angle: pauseAngle + distance * u * u * (3 - 2 * u) };
    }
    const u = Math.min(1, (ms - settleStart) / 300);
    return { stage:'settle', angle: finish + 4 * Math.sin(2 * Math.PI * u) * (1 - u) ** 2 };
  }
  function indexAt(angle) {
    return (count - Math.round(angle / step) % count) % count;
  }
  return { at, indexAt, finish, holdStart, slideStart, settleStart, duration };
}
