import type { CSSProperties } from "react";

export interface RailStop {
  /** Progress (0–1) at which this stop sits. */
  at: number;
  /** Short label shown beside the tick. */
  label: string;
}

export interface ScrollProgressRailProps {
  /** Names the rail for anyone reading the markup; not announced. */
  label: string;
  stops: RailStop[];
  className?: string;
}

/**
 * A thin vertical rail showing how far through a scene the reader is.
 *
 * Labels come before the track in source order, so when the rail is flush to
 * the inline-end edge of a layout the labels sit inboard — in both writing
 * directions, without a per-direction override.
 *
 * It is a progress indicator only: not interactive, and carrying nothing the
 * chapters don't already say, so it stays out of the accessibility tree rather
 * than announcing a stream of percentages.
 */
export function ScrollProgressRail({
  label,
  stops,
  className = "",
}: ScrollProgressRailProps) {
  return (
    <div
      className={`progress-rail ${className}`}
      aria-hidden="true"
      data-label={label}
    >
      <ol className="progress-rail__stops">
        {stops.map((stop) => (
          <li
            key={stop.label}
            className="progress-rail__stop"
            style={{ "--at": stop.at } as CSSProperties}
          >
            <span className="progress-rail__label">{stop.label}</span>
            <span className="progress-rail__tick" />
          </li>
        ))}
      </ol>
      <div className="progress-rail__track">
        <div className="progress-rail__fill" />
      </div>
    </div>
  );
}
