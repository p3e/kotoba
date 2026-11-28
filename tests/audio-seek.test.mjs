import test from 'node:test';
import assert from 'node:assert/strict';
import {seekAudio} from '../src/audio-seek.ts';
import {createScrubber} from '../src/scrubbing.ts';

class Audio extends EventTarget {
  paused = false;
  seeking = false;
  readyState = 4;
  time = 0;
  plays = 0;
  get currentTime() { return this.time; }
  set currentTime(value) { this.time = value; this.seeking = true; this.readyState = 1; }
  pause() { this.paused = true; }
  play() { this.plays++; this.paused = false; return Promise.resolve(); }
  emit(type) { this.dispatchEvent(new Event(type)); }
}
const settle = () => new Promise(resolve => setImmediate(resolve));

function setup() {
  const audio = new Audio();
  const scrubber = createScrubber({
    audio: () => audio, preview() {},
    seek: (position, signal) => seekAudio(audio, position, signal),
    error: () => assert.fail('Unexpected playback error'),
  });
  return {audio, scrubber};
}

test('a ten-minute jump remains silent until both seek and buffering finish', async () => {
  const {audio, scrubber} = setup();
  scrubber.begin(); scrubber.update(600); scrubber.commit();
  await settle();
  assert.equal(audio.plays, 0);
  assert.equal(audio.paused, true);
  audio.seeking = false; audio.readyState = 2; audio.emit('seeked');
  await settle();
  assert.equal(audio.plays, 0, 'seeked alone is insufficient without future audio');
  audio.readyState = 3; audio.emit('canplay');
  await settle();
  assert.equal(audio.plays, 1);
  audio.emit('canplay'); audio.emit('seeked'); await settle();
  assert.equal(audio.plays, 1, 'later media events must not restart playback');
});

test('buffered data before seeked does not restart the decoder early', async () => {
  const {audio, scrubber} = setup();
  scrubber.begin(); scrubber.update(600); scrubber.commit();
  audio.readyState = 4; audio.emit('canplay'); await settle();
  assert.equal(audio.plays, 0);
  audio.seeking = false; audio.emit('seeked'); await settle();
  assert.equal(audio.plays, 1);
});

test('another drag cancels a pending resume and only plays the latest target', async () => {
  const {audio, scrubber} = setup();
  scrubber.begin(); scrubber.update(600); scrubber.commit();
  scrubber.begin(); scrubber.update(900);
  audio.seeking = false; audio.readyState = 4; audio.emit('seeked'); await settle();
  assert.equal(audio.plays, 0);
  scrubber.commit();
  audio.seeking = false; audio.readyState = 4; audio.emit('seeked'); await settle();
  assert.equal(audio.currentTime, 900);
  assert.equal(audio.plays, 1);
});

test('leaving a track during a pending seek cannot resume the new track', async () => {
  const {audio, scrubber} = setup();
  scrubber.begin(); scrubber.update(600); scrubber.commit(); scrubber.dispose();
  audio.seeking = false; audio.readyState = 4; audio.emit('seeked'); await settle();
  assert.equal(audio.plays, 0);
});

test('source changes and load failures reject a pending seek', async () => {
  for (const event of ['emptied', 'abort', 'error']) {
    const audio = new Audio();
    const waiting = seekAudio(audio, 600);
    const rejected = assert.rejects(waiting, event === 'error' ? /could not load/ : {name: 'AbortError'});
    audio.emit(event); await rejected;
  }
});

test('seeking to the current buffered position resolves without waiting for a nonexistent seeked event', async () => {
  const audio = new Audio();
  await seekAudio(audio, 0);
  assert.equal(audio.seeking, false);
});
