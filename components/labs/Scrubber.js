"use client";

import { useEffect, useState } from "react";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";

/**
 * Play/scrub through `count` frames. render(i) draws frame i; caption(i) describes it.
 * Lives inside a Form check step for traces too long to give one step per event.
 */
export default function Scrubber({ count, render, caption, speed = 260 }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const isPlaying = playing && i < count - 1;
  useEffect(() => {
    if (!isPlaying) return;
    const t = setTimeout(() => setI((x) => Math.min(count - 1, x + 1)), speed);
    return () => clearTimeout(t);
  }, [isPlaying, i, count, speed]);
  const go = (n) => {
    setPlaying(false);
    setI(Math.max(0, Math.min(count - 1, n)));
  };
  return (
    <div className="space-y-3">
      {render(i)}
      <p className="min-h-5 font-mono text-sm text-ink" aria-live="polite">
        {caption(i)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => go(0)} className="brut-sm brut-press bg-white p-1.5 text-ink" aria-label="First frame">
          <SkipBack size={14} />
        </button>
        <button
          onClick={() => {
            if (i >= count - 1) setI(0);
            setPlaying(!isPlaying);
          }}
          className="brut-sm brut-press flex items-center gap-1 bg-ink px-3 py-1.5 text-sm font-bold text-white"
        >
          {isPlaying ? <Pause size={13} /> : <Play size={13} />} {isPlaying ? "Pause" : "Play"}
        </button>
        <button onClick={() => go(i + 1)} className="brut-sm brut-press bg-white p-1.5 text-ink" aria-label="Next frame">
          <SkipForward size={14} />
        </button>
        <input type="range" min={0} max={count - 1} value={i} onChange={(e) => go(Number(e.target.value))} className="min-w-32 flex-1" aria-label="Scrub through the trace" />
        <span className="font-mono text-xs text-muted">
          {i + 1} / {count}
        </span>
      </div>
    </div>
  );
}
