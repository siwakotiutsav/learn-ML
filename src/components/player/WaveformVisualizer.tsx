interface WaveformVisualizerProps {
  levels: number[];
  isPlaying: boolean;
}

export function WaveformVisualizer({
  levels,
  isPlaying,
}: WaveformVisualizerProps) {
  return (
    <div
      className="flex h-10 items-center justify-center gap-[3px] px-2"
      aria-label={isPlaying ? 'Live narration audio waveform' : 'Idle audio waveform'}
    >
      {levels.map((lvl, idx) => {
        const pct = Math.max(12, Math.min(100, Math.round(lvl * 100)));
        const isCenter = idx > levels.length * 0.25 && idx < levels.length * 0.75;
        return (
          <div
            key={idx}
            className="w-[3px] rounded-full transition-[height,opacity] duration-100 ease-out"
            style={{
              height: `${pct}%`,
              backgroundColor: isCenter ? 'var(--fg)' : 'var(--fg-muted)',
              opacity: isPlaying ? (isCenter ? 0.92 : 0.55) : 0.25,
            }}
          />
        );
      })}
    </div>
  );
}
