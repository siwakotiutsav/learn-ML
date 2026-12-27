interface WaveformVisualizerProps {
  levels: number[];
  isPlaying: boolean;
  accentHex?: string;
}

export function WaveformVisualizer({
  levels,
  isPlaying,
  accentHex = '#00F0FF',
}: WaveformVisualizerProps) {
  return (
    <div
      className="flex h-12 items-center justify-center gap-[3px] px-2"
      aria-label={isPlaying ? 'Live narration audio waveform' : 'Idle audio waveform'}
    >
      {levels.map((lvl, idx) => {
        const pct = Math.max(12, Math.min(100, Math.round(lvl * 100)));
        const isMiddle = idx > levels.length * 0.25 && idx < levels.length * 0.75;
        return (
          <div
            key={idx}
            className="w-[3.5px] rounded-full transition-[height,opacity] duration-100 ease-out"
            style={{
              height: `${pct}%`,
              background: isMiddle
                ? `linear-gradient(180deg, ${accentHex} 0%, #8B5CF6 100%)`
                : 'linear-gradient(180deg, rgba(0,240,255,0.72) 0%, rgba(139,92,246,0.55) 100%)',
              opacity: isPlaying ? 0.95 : 0.4,
              boxShadow: isPlaying && isMiddle ? `0 0 10px ${accentHex}66` : 'none',
            }}
          />
        );
      })}
    </div>
  );
}
