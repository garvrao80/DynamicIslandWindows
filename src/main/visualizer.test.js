const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createSpectrum, bands, fineBands, frameSize } = require("./spectrum");
const { createVisualizer } = require("./visualizer");

test("irregular stereo packets preserve separate bass and treble peaks, then clear on silence", () => {
  const frames = [];
  const push = createSpectrum(frame => frames.push(frame));
  const pcm = Buffer.alloc(4800 * 4);
  for (let i = 0; i < 4800; i++) {
    pcm.writeInt16LE(Math.round(15000 * Math.sin(2*Math.PI*70*i/48000)), 4*i);
    pcm.writeInt16LE(Math.round(9000 * Math.sin(2*Math.PI*6000*i/48000)), 4*i+2);
  }
  push(pcm.subarray(0, 100));
  assert.equal(frames.length, 0);
  push(pcm.subarray(100));
  assert.equal(frames.length, 3);
  const last = frames.at(-1);
  assert.equal(last.length, frameSize);
  assert.ok(last[0] > 100 && last[bands + 10] > 100);
  assert.equal(last[10], 0);
  assert.equal(last[bands], 0);
  push(Buffer.alloc(4096 * 4));
  assert.ok(frames.at(-1).every(level => level === 0));
});

test("separate tones within one compact band remain distinct in the detailed spectrum", () => {
  const frames = [];
  const push = createSpectrum(frame => frames.push(frame));
  // Bins 130 and 170 live in opposite halves of the 2900–4500 Hz band.
  for (const bin of [130, 170]) {
    const pcm = Buffer.alloc(4608 * 4);
    for (let i = 0; i < 4608; i++) {
      pcm.writeInt16LE(Math.round(9000 * Math.sin(2*Math.PI*bin*i/2048)), 4*i);
    }
    push(pcm);
    const last = frames.at(-1);
    assert.ok(last[9] > 250);
    const fine = last.slice(2 * bands);
    assert.equal(fine.length, 2 * fineBands);
    assert.ok(fine[bin === 130 ? 18 : 19] > 250);
    assert.equal(fine[bin === 130 ? 19 : 18], 0);
    assert.ok(fine.slice(fineBands).every(v => v === 0));
  }
});

test("only the current Spotify process may publish band levels", () => {
  const workers = [], frames = [];
  const sync = createVisualizer((_path, args) => {
    const child = new EventEmitter();
    child.pidArg = args[0];
    child.kill = () => { child.killed = true; };
    workers.push(child);
    return child;
  }, frame => frames.push(frame));
  sync(0);
  sync(-1);
  sync("10");
  assert.equal(workers.length, 0);
  sync(10);
  sync(10);
  assert.equal(workers.length, 1);
  const levels = new Uint8Array(frameSize).fill(42);
  workers[0].emit("message", levels);
  sync(20);
  assert.equal(workers[0].killed, true);
  assert.equal(workers[1].pidArg, "20");
  workers[0].emit("message", levels);
  workers[0].emit("exit", 1);
  workers[1].emit("message", Buffer.alloc(2048));
  workers[1].emit("message", levels);
  sync(0);
  assert.equal(workers[1].killed, true);
  workers[1].emit("message", levels);
  assert.deepEqual(frames, [levels, levels]);
});

test("capture failures stay isolated and do not respawn on every playback refresh", () => {
  let attempts = 0;
  const sync = createVisualizer(() => { attempts++; throw Error("Unavailable"); }, () => {});
  sync(100);
  sync(100);
  assert.equal(attempts, 1);
  sync(0);
  sync(101);
  assert.equal(attempts, 2);
});
