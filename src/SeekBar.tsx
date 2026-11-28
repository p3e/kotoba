import {useEffect, useRef, useState, type CSSProperties, type RefObject} from 'react';
import {createScrubber} from './scrubbing';

const scrubKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);
const format = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export default function SeekBar(props: {
  audio: RefObject<HTMLAudioElement | null>;
  position: number;
  duration: number;
  onSeek: (position: number, signal?: AbortSignal) => Promise<boolean | void> | void;
  onError: () => void;
}) {
  const latest = useRef(props);
  latest.current = props;
  const [draft, setDraft] = useState<number | null>(null);
  const [scrubber] = useState(() => createScrubber({
    audio: () => latest.current.audio.current,
    preview: setDraft,
    seek: (position, signal) => latest.current.onSeek(position, signal),
    error: () => latest.current.onError(),
  }));
  useEffect(() => () => scrubber.dispose(), [scrubber]);
  const position = Math.max(0, Math.min(draft ?? props.position, props.duration));

  return <div className="seek-row">
    <time>{format(position)}</time>
    <input aria-label="Playback position" aria-valuetext={`${format(position)} of ${format(props.duration)}`}
      type="range" min="0" max={props.duration} step="1" value={position}
      style={{'--fill': `${position / props.duration * 100}%`} as CSSProperties}
      onPointerDown={event => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        scrubber.begin();
      }}
      onChange={event => scrubber.update(Number(event.target.value))}
      onPointerUp={() => scrubber.commit()}
      onPointerCancel={() => scrubber.cancel()}
      onLostPointerCapture={() => scrubber.commit()}
      onKeyDown={event => { if (scrubKeys.has(event.key)) scrubber.begin(); }}
      onKeyUp={event => { if (scrubKeys.has(event.key)) scrubber.commit(); }}
      onBlur={() => scrubber.commit()}
    />
    <time>{format(props.duration)}</time>
  </div>;
}
