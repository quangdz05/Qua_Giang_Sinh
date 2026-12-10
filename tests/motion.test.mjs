import test from 'node:test';
import assert from 'node:assert/strict';
import { ShakeDetector, MotionAccess } from '../src/motion.ts';

const linear = (x, y = 0, z = 0) => ({ acceleration: { x, y, z } });

test('detects opposite iPhone accelerations whose magnitudes are identical', () => {
  const detector = new ShakeDetector();
  assert.equal(detector.sample(linear(7), 1000), false);
  assert.equal(detector.sample(linear(-7), 1130), true);
});
test('ignores a stationary phone and gentle tilting', () => {
  const detector = new ShakeDetector();
  for (let i = 0; i < 300; i++) {
    assert.equal(detector.sample(linear(Math.sin(i * .06) * .8, .2, -.1), i * 16), false);
  }
});
test('does not count repeated samples of a single push as a shake', () => {
  const detector = new ShakeDetector();
  for (let i = 0; i < 50; i++) assert.equal(detector.sample(linear(6), 1000 + i * 16), false);
});
test('handles missing linear acceleration using gravity-inclusive axes', () => {
  const detector = new ShakeDetector();
  const raw = x => ({ acceleration: { x: null, y: null, z: null }, accelerationIncludingGravity: { x, y: 0, z: 9.81 } });
  assert.equal(detector.sample(raw(0), 1000), false);
  assert.equal(detector.sample(raw(8), 1100), false);
  assert.equal(detector.sample(raw(-8), 1230), true);
});
test('does not bridge sensor gaps or fire repeatedly during the gift animation', () => {
  const detector = new ShakeDetector();
  assert.equal(detector.sample(linear(7), 1000), false);
  assert.equal(detector.sample(linear(-7), 2000), false);
  assert.equal(detector.sample(linear(7), 2130), true);
  for (let i = 0; i < 10; i++) assert.equal(detector.sample(linear(i % 2 ? 8 : -8), 2250 + i * 100), false);
  assert.equal(detector.sample(linear(8), 4600), false);
  assert.equal(detector.sample(linear(-8), 4740), true);
});
test('invalid/null values cannot trigger or poison future motion samples', () => {
  const detector = new ShakeDetector();
  assert.equal(detector.sample({ acceleration: { x: NaN, y: null, z: 0 } }, 1000), false);
  assert.equal(detector.sample(linear(7), 1100), false);
  assert.equal(detector.sample(linear(-7), 1230), true);
});
test('Safari permission is called synchronously inside the gesture, not at startup', async () => {
  const calls = [];
  const access = new MotionAccess({ available: true, requestPermission: () => { calls.push('permission'); return Promise.resolve('granted'); }, attach: () => calls.push('attach'), onState: () => {} });
  assert.deepEqual(calls, []);
  const pending = access.requestFromGesture();
  assert.deepEqual(calls, ['permission']);
  await pending;
  assert.deepEqual(calls, ['permission', 'attach']);
  assert.equal(access.state, 'granted');
});
test('an activation error can be retried on the next trusted click', async () => {
  let attempts = 0, attached = 0;
  const access = new MotionAccess({ available: true, requestPermission: () => ++attempts === 1 ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve('granted'), attach: () => attached++, onState: () => {} });
  await access.requestFromGesture(); assert.equal(access.state, 'waiting');
  await access.requestFromGesture(); assert.equal(access.state, 'granted'); assert.equal(attached, 1);
});
test('denied permission never attaches sensors or repeatedly prompts', async () => {
  let requests = 0;
  const access = new MotionAccess({ available: true, requestPermission: () => { requests++; return Promise.resolve('denied'); }, attach: () => assert.fail('denied sensors attached'), onState: () => {} });
  await access.requestFromGesture(); await access.requestFromGesture();
  assert.equal(access.state, 'denied'); assert.equal(requests, 1);
});
test('devices that do not require permission listen automatically', () => {
  let attached = false;
  const access = new MotionAccess({ available: true, attach: () => attached = true, onState: () => {} });
  assert.equal(attached, true); assert.equal(access.state, 'granted');
});
