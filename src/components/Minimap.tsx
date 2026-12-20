import { useEffect, useRef } from 'react';
import { FOG_GRID_SIZE, FOG_WORLD_HALF, LAKE_POS, riverCenterX } from '../game/terrain';
import type { MinimapEntity, TsunamiStage } from '../game/types';

interface MinimapProps {
  entities: MinimapEntity[];
  tsunamiStage: TsunamiStage;
  exploredCells?: number[];
  size?: number;
  worldMode?: boolean;
}

export function Minimap({
  entities,
  tsunamiStage,
  exploredCells,
  size = 128,
  worldMode = false,
}: MinimapProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size / 2;
    const scale = (half - 6) / FOG_WORLD_HALF;
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    if (!worldMode) {
      ctx.beginPath();
      ctx.arc(half, half, half - 2, 0, Math.PI * 2);
      ctx.clip();
    }

    // Ocean backdrop
    ctx.fillStyle = tsunamiStage === 'impact' ? '#075985' : '#082f49';
    ctx.fillRect(0, 0, size, size);

    // Expanded island landmass silhouette
    ctx.fillStyle = '#c2a878';
    ctx.beginPath();
    ctx.ellipse(half, half - 4 * scale, 152 * scale, 118 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3f7a41';
    ctx.beginPath();
    ctx.ellipse(half, half - 18 * scale, 126 * scale, 84 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Winding River channel
    ctx.strokeStyle = '#0ea5c6';
    ctx.lineWidth = Math.max(2, 13 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let z = -62; z <= 78; z += 10) {
      const mx = half + riverCenterX(z) * scale;
      const mz = half + z * scale;
      if (z === -62) ctx.moveTo(mx, mz);
      else ctx.lineTo(mx, mz);
    }
    ctx.stroke();

    // Freshwater Hidden Lagoon
    ctx.fillStyle = '#0ea5c6';
    ctx.beginPath();
    ctx.ellipse(
      half + LAKE_POS.x * scale,
      half + LAKE_POS.z * scale,
      LAKE_POS.rx * scale,
      LAKE_POS.rz * scale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Fog-of-War overlay (unexplored cells dimmed out!)
    if (exploredCells) {
      const exploredSet = new Set(exploredCells);
      const cellPx = (FOG_WORLD_HALF * 2 * scale) / FOG_GRID_SIZE;
      const originX = half - FOG_WORLD_HALF * scale;
      const originZ = half - FOG_WORLD_HALF * scale;
      ctx.fillStyle = worldMode ? 'rgba(6, 18, 32, 0.72)' : 'rgba(6, 18, 32, 0.56)';
      for (let gz = 0; gz < FOG_GRID_SIZE; gz++) {
        for (let gx = 0; gx < FOG_GRID_SIZE; gx++) {
          if (!exploredSet.has(gz * FOG_GRID_SIZE + gx)) {
            ctx.fillRect(originX + gx * cellPx, originZ + gz * cellPx, cellPx + 0.6, cellPx + 0.6);
          }
        }
      }
    }

    // Landmark & Entity pins
    for (const e of entities) {
      const mx = half + e.x * scale;
      const mz = half + e.z * scale;
      if (mx < 3 || mx > size - 3 || mz < 3 || mz > size - 3) continue;

      switch (e.kind) {
        case 'recycler':
          ctx.fillStyle = '#10b981';
          ctx.fillRect(mx - 3.5, mz - 3.5, 7, 7);
          break;
        case 'shelter':
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(mx, mz, 3.6, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'helipad':
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(mx, mz, 5.2, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'waterfall':
          ctx.fillStyle = '#7dd3fc';
          ctx.beginPath();
          ctx.arc(mx, mz, worldMode ? 5 : 3.2, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'village':
        case 'ruins':
        case 'cave':
          if (worldMode) {
            ctx.fillStyle = e.kind === 'village' ? '#fde68a' : e.kind === 'ruins' ? '#d6d3d1' : '#38bdf8';
            ctx.fillRect(mx - 3, mz - 3, 6, 6);
          }
          break;
        case 'safe':
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(mx, mz, 7.5, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'whale':
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(mx, mz, worldMode ? 4.5 : 3.4, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'monster':
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(mx, mz, worldMode ? 7 : 5.5, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'bandit':
        case 'stalker':
          ctx.fillStyle = e.kind === 'stalker' ? '#c084fc' : '#ef4444';
          ctx.beginPath();
          ctx.arc(mx, mz, 3.2, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'pet':
          ctx.fillStyle = '#67e8f9';
          ctx.beginPath();
          ctx.arc(mx, mz, 2.5, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'player':
          ctx.save();
          ctx.translate(mx, mz);
          ctx.rotate(-(e.yaw ?? 0));
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.lineTo(-4, 5);
          ctx.lineTo(4, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          break;
      }
    }

    ctx.restore();

    if (!worldMode) {
      ctx.strokeStyle = tsunamiStage !== 'none' ? '#f59e0b' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(half, half, half - 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, [entities, tsunamiStage, exploredCells, size, worldMode]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className={worldMode ? 'rounded-xl border border-white/15 shadow-inner w-full max-w-[300px] h-auto' : 'rounded-full shadow-lg'}
    />
  );
}
