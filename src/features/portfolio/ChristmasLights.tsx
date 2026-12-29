"use client";

import { useSyncExternalStore } from "react";

interface BulbColor {
  key: "green" | "blue" | "red" | "amber";
  core: string;
  mid: string;
  rim: string;
  stroke: string;
  glow: string;
}

const BULB_COLORS: readonly BulbColor[] = [
  {
    key: "green",
    core: "#f2fff6",
    mid: "#34e073",
    rim: "#159947",
    stroke: "#107c38",
    glow: "#22d366",
  },
  {
    key: "blue",
    core: "#f2f7ff",
    mid: "#5592ff",
    rim: "#2563eb",
    stroke: "#1d4ed8",
    glow: "#3b82f6",
  },
  {
    key: "red",
    core: "#fff3f2",
    mid: "#ff5555",
    rim: "#dc2626",
    stroke: "#b91c1c",
    glow: "#ef4444",
  },
  {
    key: "amber",
    core: "#fffbeb",
    mid: "#ffb82e",
    rim: "#e67e00",
    stroke: "#c25e00",
    glow: "#f59e0b",
  },
];

const BULB_PATH =
  "M -3.5 8 C -4.2 12, -7.2 15.5, -6.8 20.5 C -6.4 24.8, -3.4 27.8, 0 28 C 3.4 27.8, 6.4 24.8, 6.8 20.5 C 7.2 15.5, 4.2 12, 3.5 8 Z";

function subscribeResize(onStoreChange: () => void): () => void {
  window.addEventListener("resize", onStoreChange);
  return () => window.removeEventListener("resize", onStoreChange);
}

function getViewportWidth(): number {
  return window.innerWidth;
}

function getServerViewportWidth(): number {
  return 0;
}

export function ChristmasLights() {
  const width = useSyncExternalStore(
    subscribeResize,
    getViewportWidth,
    getServerViewportWidth
  );

  if (width === 0) return null;

  const isMobile = width < 640;
  const scale = isMobile ? 0.85 : 1;
  const spacing = isMobile ? 62 : 90;
  const count = Math.max(5, Math.round(width / spacing));
  const step = width / count;
  const firstX = 0.5 * step;
  const edgeY = isMobile ? 4 : 6;
  const sag = isMobile ? 14 : 24;
  const svgHeight = isMobile ? 76 : 96;
  const waveCyclesPerBulb = 3;
  const waveAmp = isMobile ? 1.6 : 2.1;

  const catenaryY = (x: number): number => {
    const t = x / width;
    return edgeY + sag * 4 * t * (1 - t);
  };

  // Phase-lock ripples to firstX so every socket sits on a small wire crest.
  const waveY = (x: number): number =>
    -Math.cos(((x - firstX) / step) * waveCyclesPerBulb * Math.PI * 2) * waveAmp;

  const points: string[] = [];
  for (let x = -8; x <= width + 8; x += 3) {
    const y = catenaryY(x) + waveY(x);
    points.push(`${points.length === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(2)}`);
  }
  const cordPath = points.join(" ");

  const bulbs = Array.from({ length: count }, (_, i) => {
    const x = firstX + i * step;
    const y = catenaryY(x) + waveY(x);
    const t = x / width;
    const slope = (sag * 4 * (1 - 2 * t)) / width;
    const deg = Math.atan(slope) * (180 / Math.PI) * 0.22;
    const color = BULB_COLORS[i % BULB_COLORS.length];
    const duration = `${(2.8 + ((i * 7) % 5) * 0.35).toFixed(2)}s`;
    const delay = `-${((i * 1.13) % 3.5).toFixed(2)}s`;

    return {
      key: `${color.key}-${i}`,
      x,
      y,
      deg,
      color,
      duration,
      delay,
    };
  });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 right-0 z-40 overflow-hidden select-none"
    >
      <svg
        width={width}
        height={svgHeight}
        viewBox={`0 0 ${width} ${svgHeight}`}
        className="block w-full"
      >
        <defs>
          <linearGradient id="xmas-socket-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1e2521" />
            <stop offset="50%" stopColor="#49574f" />
            <stop offset="100%" stopColor="#1b221e" />
          </linearGradient>

          {BULB_COLORS.map((color) => (
            <radialGradient
              key={`bulb-${color.key}`}
              id={`xmas-bulb-${color.key}`}
              cx="45%"
              cy="46%"
              r="58%"
            >
              <stop offset="0%" stopColor={color.core} />
              <stop offset="45%" stopColor={color.mid} />
              <stop offset="100%" stopColor={color.rim} />
            </radialGradient>
          ))}

          {BULB_COLORS.map((color) => (
            <radialGradient
              key={`glow-${color.key}`}
              id={`xmas-glow-${color.key}`}
              cx="50%"
              cy="50%"
              r="50%"
            >
              <stop offset="0%" stopColor={color.glow} stopOpacity="0.5" />
              <stop offset="42%" stopColor={color.glow} stopOpacity="0.18" />
              <stop offset="100%" stopColor={color.glow} stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>

        <path
          d={cordPath}
          stroke="#2b332e"
          strokeWidth={isMobile ? 2.8 : 3.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d={cordPath}
          transform="translate(0, -0.6)"
          stroke="#617067"
          strokeWidth={isMobile ? 1.0 : 1.2}
          strokeDasharray="6 4"
          opacity={0.75}
          fill="none"
        />

        {bulbs.map((bulb) => (
          <g
            key={bulb.key}
            transform={`translate(${bulb.x.toFixed(2)}, ${bulb.y.toFixed(2)}) rotate(${bulb.deg.toFixed(2)}) scale(${scale})`}
          >
            <circle
              cx="0"
              cy="18"
              r="36"
              fill={`url(#xmas-glow-${bulb.color.key})`}
              className="christmas-bulb-glow"
              style={{
                animationDuration: bulb.duration,
                animationDelay: bulb.delay,
              }}
            />

            <rect x="-3.2" y="-2.2" width="6.4" height="2.4" rx="1" fill="#232b26" />
            <rect
              x="-4.1"
              y="-0.2"
              width="8.2"
              height="8.4"
              rx="1.6"
              fill="url(#xmas-socket-grad)"
            />
            <line
              x1="-3.2"
              y1="2.4"
              x2="3.2"
              y2="2.4"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="0.7"
            />
            <line
              x1="-3.2"
              y1="5.2"
              x2="3.2"
              y2="5.2"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="0.7"
            />

            <path
              d={BULB_PATH}
              fill={`url(#xmas-bulb-${bulb.color.key})`}
              stroke={bulb.color.stroke}
              strokeWidth="0.65"
              strokeOpacity="0.65"
            />

            <ellipse
              cx="0"
              cy="18"
              rx="2.3"
              ry="4.4"
              fill={bulb.color.core}
              className="christmas-bulb-core"
              style={{
                animationDuration: bulb.duration,
                animationDelay: bulb.delay,
              }}
            />

            <path
              d="M -3.4 13.5 C -4.5 16, -4.6 18.8, -3.6 21"
              fill="none"
              stroke="rgba(255,255,255,0.58)"
              strokeWidth="1.05"
              strokeLinecap="round"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
