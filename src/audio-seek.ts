/** Resolve only after the decoder has finished seeking and has future audio. */
export function seekAudio(audio: HTMLAudioElement, position: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    let seekFinished = position === audio.currentTime && !audio.seeking;
    let settled = false;
    const abort = () => finish(new DOMException('Seek cancelled', 'AbortError'));
    const failed = () => finish(new Error('Audio could not load at this position.'));
    const timer = setTimeout(() => finish(new Error('Audio is taking too long to load. Try playing again.')), 15000);
    function finish(error?: Error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.removeEventListener('seeked', onSeeked);
      for (const event of ['canplay', 'canplaythrough', 'progress']) audio.removeEventListener(event, check);
      for (const event of ['emptied', 'abort']) audio.removeEventListener(event, abort);
      audio.removeEventListener('error', failed);
      signal?.removeEventListener('abort', abort);
      if (error) reject(error); else resolve();
    }
    function check() {
      if (seekFinished && !audio.seeking && audio.readyState >= 3) finish();
    }
    function onSeeked() { seekFinished = true; check(); }
    audio.addEventListener('seeked', onSeeked);
    for (const event of ['canplay', 'canplaythrough', 'progress']) audio.addEventListener(event, check);
    for (const event of ['emptied', 'abort']) audio.addEventListener(event, abort);
    audio.addEventListener('error', failed);
    signal?.addEventListener('abort', abort, {once: true});
    if (signal?.aborted) { abort(); return; }
    try {
      if (!seekFinished) audio.currentTime = position;
      check();
    } catch (error) {
      finish(error instanceof Error ? error : new Error('Could not seek this audio.'));
    }
  });
}
