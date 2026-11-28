type ScrubAudio = Pick<HTMLAudioElement, 'paused' | 'pause' | 'play'>;

/** Keep the decoder still while the user chooses a position. */
export function createScrubber(options: {
  audio: () => ScrubAudio | null;
  preview: (position: number | null) => void;
  seek: (position: number, signal?: AbortSignal) => Promise<boolean | void> | void;
  error: () => void;
}) {
  let editing = false;
  let destination: number | null = null;
  let resume = false;
  let media: ScrubAudio | null = null;
  let pending: AbortController | null = null;

  function finish(commit: boolean, allowResume = true) {
    if (!editing) return;
    editing = false;
    const player = media;
    const sameAudio = player === options.audio();
    const shouldResume = allowResume && sameAudio && resume;
    const operation = new AbortController();
    pending?.abort();
    pending = operation;
    const result = commit && sameAudio && destination !== null
      ? options.seek(destination, operation.signal) : undefined;
    options.preview(null);
    destination = null;
    Promise.resolve(result).then(async success => {
      if (operation.signal.aborted || player !== options.audio()) return;
      if (shouldResume && success !== false) await player?.play();
    }).catch((error: unknown) => {
      if (!operation.signal.aborted && !(error instanceof Error && error.name === 'AbortError')) options.error();
    }).finally(() => {
      if (pending === operation) { pending = null; media = null; resume = false; }
    });
  }

  return {
    begin() {
      if (editing) return;
      // A second drag supersedes the first seek but retains playback intent.
      const wasResuming = pending !== null && resume && media === options.audio();
      pending?.abort(); pending = null;
      editing = true;
      media = options.audio();
      resume = wasResuming || (!!media && !media.paused);
      media?.pause();
    },
    update(position: number) {
      if (editing) {
        destination = position;
        options.preview(position);
      } else {
        // Assistive technology can change the range without pointer/key events.
        Promise.resolve(options.seek(position)).catch(() => options.error());
      }
    },
    commit: () => finish(true),
    cancel: () => finish(false),
    dispose() {
      pending?.abort(); pending = null;
      editing = false; destination = null; media = null; resume = false;
    },
  };
}
