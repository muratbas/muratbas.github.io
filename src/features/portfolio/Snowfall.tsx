"use client";

import { useEffect, useRef } from "react";

type FlakeKind = "pellet" | "crystal";

interface Flake {
  kind: FlakeKind;
  x: number;
  y: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  drag: number;
  terminalVy: number;
  flutterAmp: number;
  flutterFreq: number;
  phase: number;
  rotation: number;
  spin: number;
  opacity: number;
}

const BIN_SIZE = 2;
const MAX_SLOPE = 0.78;
const FLOOR_MAX_HEIGHT = 28;
const DEPOSIT_KERNEL = [0.25, 0.68, 1.0, 0.68, 0.25];
const MAX_DETACHED_FLAKES = 50;

function windX(t: number): number {
  return Math.sin(t * 0.22) * 14 + Math.sin(t * 0.57 + 1.4) * 7;
}

function createFlake(
  width: number,
  height: number,
  scatterY: boolean,
  t = 0
): Flake {
  const depth = Math.random();
  const isCrystal = Math.random() < 0.16;
  const terminalVy = 44 + depth * 50;
  const x = Math.random() * width;
  const y = scatterY ? Math.random() * height : -10 - Math.random() * 40;

  return {
    kind: isCrystal ? "crystal" : "pellet",
    x,
    y,
    prevY: y,
    vx: windX(t),
    vy: terminalVy * (0.7 + Math.random() * 0.3),
    radius: isCrystal ? 3.8 + depth * 2.4 : 1.5 + depth * 2.1,
    drag: 2.2 + (1 - depth) * 1.6,
    terminalVy,
    flutterAmp: 10 + (1 - depth) * 16,
    flutterFreq: 0.6 + Math.random() * 0.8,
    phase: Math.random() * Math.PI * 2,
    rotation: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.9,
    opacity: isCrystal ? 0.6 + depth * 0.35 : 0.72 + depth * 0.26,
  };
}

function respawnFlake(flake: Flake, width: number, t: number): void {
  const depth = Math.random();
  const isCrystal = Math.random() < 0.16;
  const terminalVy = 44 + depth * 50;
  flake.kind = isCrystal ? "crystal" : "pellet";
  flake.x = Math.random() * width;
  flake.y = -10 - Math.random() * 40;
  flake.prevY = flake.y;
  flake.vx = windX(t);
  flake.vy = terminalVy * (0.7 + Math.random() * 0.3);
  flake.radius = isCrystal ? 3.8 + depth * 2.4 : 1.5 + depth * 2.1;
  flake.drag = 2.2 + (1 - depth) * 1.6;
  flake.terminalVy = terminalVy;
  flake.flutterAmp = 10 + (1 - depth) * 16;
  flake.flutterFreq = 0.6 + Math.random() * 0.8;
  flake.phase = Math.random() * Math.PI * 2;
  flake.rotation = Math.random() * Math.PI * 2;
  flake.spin = (Math.random() - 0.5) * 0.9;
  flake.opacity = isCrystal ? 0.6 + depth * 0.35 : 0.72 + depth * 0.26;
}

function resampleHeights(
  oldHeights: Float32Array,
  newBins: number
): Float32Array<ArrayBuffer> {
  const next = new Float32Array(newBins);
  if (oldHeights.length === 0 || newBins === 0) return next;
  const ratio = oldHeights.length / newBins;
  for (let i = 0; i < newBins; i++) {
    const srcIdx = Math.min(oldHeights.length - 1, Math.floor(i * ratio));
    next[i] = oldHeights[srcIdx];
  }
  return next;
}

function depositFloorSnow(
  heights: Float32Array,
  col: number,
  amount: number
): void {
  const len = heights.length;
  if (len === 0) return;

  for (let k = -2; k <= 2; k++) {
    const idx = col + k;
    if (idx < 0 || idx >= len) continue;
    heights[idx] = Math.min(
      FLOOR_MAX_HEIGHT * 1.15,
      heights[idx] + amount * DEPOSIT_KERNEL[k + 2]
    );
  }
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  alpha: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";

  const drawBranches = () => {
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -radius);
      const barbY = -radius * 0.62;
      const barbLen = radius * 0.3;
      ctx.moveTo(0, barbY);
      ctx.lineTo(-barbLen * 0.72, barbY - barbLen * 0.72);
      ctx.moveTo(0, barbY);
      ctx.lineTo(barbLen * 0.72, barbY - barbLen * 0.72);
      ctx.stroke();
    }
  };

  ctx.strokeStyle = "rgba(120, 140, 168, 0.36)";
  ctx.lineWidth = Math.max(1.2, radius * 0.22);
  drawBranches();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
  ctx.lineWidth = Math.max(0.8, radius * 0.12);
  drawBranches();

  ctx.restore();
}

function drawFloorSnowdrift(
  ctx: CanvasRenderingContext2D,
  heights: Float32Array,
  width: number,
  height: number
): void {
  const len = heights.length;
  if (len < 2 || width <= 0) return;

  let maxH = 0;
  for (let i = 0; i < len; i++) {
    if (heights[i] > maxH) maxH = heights[i];
  }
  if (maxH < 0.4) return;

  const baseY = height + 2;
  const getPoint = (i: number): [number, number] => {
    const px = Math.min(width, (i + 0.5) * BIN_SIZE);
    const py = height - heights[i];
    return [px, py];
  };

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, baseY);

  const [firstX, firstY] = getPoint(0);
  ctx.lineTo(firstX, firstY);

  for (let i = 0; i < len - 1; i++) {
    const [x0, y0] = getPoint(i);
    const [x1, y1] = getPoint(i + 1);
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
  }

  const [lastX, lastY] = getPoint(len - 1);
  ctx.lineTo(lastX, lastY);
  ctx.lineTo(width, baseY);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, height - maxH, 0, baseY);
  grad.addColorStop(0, "#FFFFFF");
  grad.addColorStop(0.62, "#F7FAFD");
  grad.addColorStop(1, "#D8E4F0");

  ctx.shadowColor = "rgba(51, 65, 85, 0.24)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  ctx.lineTo(firstX, firstY);
  for (let i = 0; i < len - 1; i++) {
    const [x0, y0] = getPoint(i);
    const [x1, y1] = getPoint(i + 1);
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
  }
  ctx.lineTo(lastX, lastY);
  ctx.lineTo(width, baseY);
  ctx.strokeStyle = "rgba(148, 163, 184, 0.42)";
  ctx.lineWidth = 0.9;
  ctx.stroke();

  ctx.restore();
}

export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const speedFactor = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0.6
      : 1;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let lastTime = performance.now();
    let floorHeights = new Float32Array(Math.max(1, Math.ceil(width / BIN_SIZE)));

    const mouse = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      active: false,
      lastMoveTime: 0,
    };

    const flakes: Flake[] = [];
    const detachedFlakes: Flake[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const prevWidth = width;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const floorBins = Math.max(1, Math.ceil(width / BIN_SIZE));
      if (Math.abs(width - prevWidth) > 4 || floorHeights.length !== floorBins) {
        floorHeights = resampleHeights(floorHeights, floorBins);
      }

      const targetCount = Math.min(240, Math.max(150, Math.floor(width / 7.5)));
      if (flakes.length === 0) {
        for (let i = 0; i < targetCount; i++) {
          flakes.push(createFlake(width, height, true, 0));
        }
      } else if (flakes.length < targetCount) {
        for (let i = flakes.length; i < targetCount; i++) {
          flakes.push(createFlake(width, height, true, 0));
        }
      } else if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }
    };

    const spawnDetached = (x: number, y: number, vx: number, vy: number) => {
      if (detachedFlakes.length >= MAX_DETACHED_FLAKES) return;
      const f = createFlake(width, height, false, 0);
      f.kind = "pellet";
      f.x = x;
      f.y = y;
      f.prevY = y;
      f.vx = vx;
      f.vy = vy;
      f.radius = 1.4 + Math.random() * 1.6;
      detachedFlakes.push(f);
    };

    const relaxFloor = (dt: number) => {
      const len = floorHeights.length;
      if (len < 2) return;

      for (let i = 0; i < len - 1; i++) {
        const diff = floorHeights[i] - floorHeights[i + 1];
        if (Math.abs(diff) > MAX_SLOPE) {
          const transfer = (Math.abs(diff) - MAX_SLOPE) * 0.22;
          if (diff > 0) {
            floorHeights[i] -= transfer;
            floorHeights[i + 1] += transfer;
          } else {
            floorHeights[i + 1] -= transfer;
            floorHeights[i] += transfer;
          }
        }
      }

      for (let i = 0; i < len; i++) {
        if (floorHeights[i] > FLOOR_MAX_HEIGHT) {
          const excess = floorHeights[i] - FLOOR_MAX_HEIGHT;
          floorHeights[i] = FLOOR_MAX_HEIGHT;
          if (i > 0) floorHeights[i - 1] += excess * 0.45;
          if (i < len - 1) floorHeights[i + 1] += excess * 0.45;
        }
        if (floorHeights[i] > FLOOR_MAX_HEIGHT * 0.85) {
          floorHeights[i] = Math.max(0, floorHeights[i] - 0.04 * dt);
        }
      }
    };

    const brushFloor = () => {
      if (!mouse.active) return;
      if (Math.hypot(mouse.vx, mouse.vy) < 40) return;
      if (mouse.x < 0 || mouse.x > width) return;

      const centerCol = Math.floor(mouse.x / BIN_SIZE);
      const len = floorHeights.length;
      let brushed = 0;

      for (let k = -5; k <= 5; k++) {
        const idx = centerCol + k;
        if (idx < 0 || idx >= len) continue;
        const h = floorHeights[idx];
        if (h <= 0.4) continue;
        if (Math.abs(mouse.y - (height - h * 0.5)) < h + 8) {
          const take = Math.min(h, 0.65);
          floorHeights[idx] -= take;
          brushed += take;
        }
      }

      if (brushed > 0.4) {
        const count = brushed > 1.5 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          spawnDetached(
            mouse.x + (Math.random() - 0.5) * 10,
            height - 4,
            mouse.vx * 0.22 + (Math.random() - 0.5) * 28,
            Math.min(-10, mouse.vy * 0.15) - Math.random() * 22
          );
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const dt = Math.max(0.008, (now - mouse.lastMoveTime) / 1000);
      if (mouse.active && dt < 0.25) {
        const rawVx = (e.clientX - mouse.x) / dt;
        const rawVy = (e.clientY - mouse.y) / dt;
        mouse.vx = mouse.vx * 0.5 + Math.max(-500, Math.min(500, rawVx)) * 0.5;
        mouse.vy = mouse.vy * 0.5 + Math.max(-500, Math.min(500, rawVy)) * 0.5;
      } else {
        mouse.vx = 0;
        mouse.vy = 0;
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      mouse.lastMoveTime = now;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    const integrateAndCollide = (
      f: Flake,
      dt: number,
      t: number,
      wind: number,
      isDetached: boolean
    ): boolean => {
      f.prevY = f.y;

      f.vy += (f.terminalVy - f.vy) * f.drag * dt;
      const targetVx =
        wind + Math.sin(t * f.flutterFreq * speedFactor + f.phase) * f.flutterAmp;
      f.vx += (targetVx - f.vx) * f.drag * dt;

      if (mouse.active && performance.now() - mouse.lastMoveTime < 150) {
        const dx = f.x - mouse.x;
        const dy = f.y - mouse.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 4900) {
          const factor = (1 - Math.sqrt(distSq) / 70) * 0.35;
          f.vx += mouse.vx * factor * dt * 6;
          f.vy += mouse.vy * factor * dt * 4;
        }
      }

      f.x += f.vx * speedFactor * dt;
      f.y += f.vy * speedFactor * dt;
      f.rotation += f.spin * speedFactor * dt;

      if (!isDetached) {
        if (f.x > width + 30) f.x = -30;
        if (f.x < -30) f.x = width + 30;
      }

      if (f.vy > 0 && f.x >= 0 && f.x <= width) {
        const col = Math.min(
          floorHeights.length - 1,
          Math.max(0, Math.floor(f.x / BIN_SIZE))
        );
        const pileY = height - floorHeights[col];
        if (f.prevY <= pileY + 4 && f.y >= pileY) {
          const amount = f.kind === "crystal" ? 2.4 : 1.5 + f.radius * 0.65;
          depositFloorSnow(floorHeights, col, amount);
          return true;
        }
      }

      return f.y > height + 16;
    };

    const draw = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const t = now / 1000;
      const wind = windX(t);

      if (now - mouse.lastMoveTime > 120) {
        mouse.vx *= 0.85;
        mouse.vy *= 0.85;
      }

      brushFloor();
      relaxFloor(dt);

      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        const landedOrOut = integrateAndCollide(f, dt, t, wind, false);
        if (landedOrOut) {
          respawnFlake(f, width, t);
          continue;
        }

        if (f.kind === "crystal") {
          drawCrystal(ctx, f.x, f.y, f.radius, f.rotation, f.opacity);
        } else {
          ctx.save();
          ctx.globalAlpha = f.opacity;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.98)";
          ctx.fill();
          ctx.strokeStyle = "rgba(115, 135, 160, 0.36)";
          ctx.lineWidth = 0.7;
          ctx.stroke();
          ctx.restore();
        }
      }

      for (let i = detachedFlakes.length - 1; i >= 0; i--) {
        const df = detachedFlakes[i];
        const landedOrOut = integrateAndCollide(df, dt, t, wind, true);
        if (landedOrOut || df.x < -40 || df.x > width + 40) {
          detachedFlakes.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = df.opacity;
        ctx.beginPath();
        ctx.arc(df.x, df.y, df.radius, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.98)";
        ctx.fill();
        ctx.strokeStyle = "rgba(115, 135, 160, 0.36)";
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.restore();
      }

      drawFloorSnowdrift(ctx, floorHeights, width, height);

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none w-full h-full"
    />
  );
}
