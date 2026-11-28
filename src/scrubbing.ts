type ScrubAudio = Pick<HTMLAudioElement, 'paused' | 'pause' | 'play'>;

/** Keep the decoder still while the user chooses a position. */
export function createScrubber(options: {
  audio: () => ScrubAudio | null;
  preview: (position: number | null) => void;
  seek: (position: number) => void;
  error: () => void;
}) {
  let editing = false;
  let destination: number | null = null;
  let resume = false;
  let media: ScrubAudio | null = null;

  function finish(commit: boolean, allowResume = true) {
    if (!editing) return;
    editing = false;
    const sameAudio = media === options.audio();
    if (commit && sameAudio && destination !== null) options.seek(destination);
    options.preview(null);
    if (allowResume && sameAudio && resume) {
      media?.play().catch((error: unknown) => {
        if (!(error instanceof Error && error.name === 'AbortError')) options.error();
      });
    }
    destination = null;
    media = null;
    resume = false;
  }

  return {
    begin() {
      if (editing) return;
      editing = true;
      media = options.audio();
      resume = !!media && !media.paused;
      media?.pause();
    },
    update(position: number) {
      if (editing) {
        destination = position;
        options.preview(position);
      } else {
        // Assistive technology can change the range without pointer/key events.
        options.seek(position);
      }
    },
    commit: () => finish(true),
    cancel: () => finish(false),
    dispose: () => finish(false, false),
  };
}
