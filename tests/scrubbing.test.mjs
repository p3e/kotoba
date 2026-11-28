import test from 'node:test';
import assert from 'node:assert/strict';
import {createScrubber} from '../src/scrubbing.ts';

const settle = () => new Promise(resolve => setImmediate(resolve));

function setup(paused = false) {
  const seeks = [], previews = [];
  let plays = 0, pauses = 0;
  const audio = {paused, pause() { this.paused = true; pauses++; }, play() { this.paused = false; plays++; return Promise.resolve(); }};
  const scrubber = createScrubber({audio: () => audio, seek: p => seeks.push(p), preview: p => previews.push(p), error: () => assert.fail('Unexpected play error')});
  return {scrubber, audio, seeks, previews, plays: () => plays, pauses: () => pauses};
}

test('a playing drag pauses and performs only one seek, on release', async () => {
  const s = setup();
  s.scrubber.begin();
  for (let position = 100; position <= 1000; position += 10) s.scrubber.update(position);
  assert.equal(s.audio.paused, true);
  assert.deepEqual(s.seeks, []);
  assert.equal(s.previews.at(-1), 1000);
  s.scrubber.commit(); await settle();
  assert.deepEqual(s.seeks, [1000]);
  assert.equal(s.plays(), 1);
  assert.equal(s.previews.at(-1), null);
  s.scrubber.commit(); await settle(); // lost capture after pointer up must not seek/play twice
  assert.equal(s.plays(), 1);
});

test('a paused lesson remains paused after seeking', async () => {
  const s = setup(true);
  s.scrubber.begin(); s.scrubber.update(240); s.scrubber.commit(); await settle();
  assert.deepEqual(s.seeks, [240]);
  assert.equal(s.plays(), 0);
});

test('held keyboard keys retain the original playback intent', async () => {
  const s = setup();
  s.scrubber.begin(); s.scrubber.update(30);
  s.scrubber.begin(); s.scrubber.update(60);
  s.scrubber.commit(); await settle();
  assert.equal(s.pauses(), 1);
  assert.deepEqual(s.seeks, [60]);
  assert.equal(s.plays(), 1);
});

test('cancelling a gesture keeps the old position and resumes playback', async () => {
  const s = setup();
  s.scrubber.begin(); s.scrubber.update(900); s.scrubber.cancel(); await settle();
  assert.deepEqual(s.seeks, []);
  assert.equal(s.plays(), 1);
  assert.equal(s.previews.at(-1), null);
});

test('switching tracks/unmounting discards the drag without restarting audio', async () => {
  const s = setup();
  s.scrubber.begin(); s.scrubber.update(900); s.scrubber.dispose(); s.scrubber.commit(); await settle();
  assert.deepEqual(s.seeks, []);
  assert.equal(s.plays(), 0);
});

test('assistive range changes without a gesture still seek', async () => {
  const s = setup(true);
  s.scrubber.update(300);
  assert.deepEqual(s.seeks, [300]);
  assert.equal(s.plays(), 0);
});
