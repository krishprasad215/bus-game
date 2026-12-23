import React, { useEffect, useRef } from 'react';
import { ROAD_COORDS, WORLD_HALF_EXTENT } from '../engine/worldBuilder';
import { HudTelemetry } from '../types/game';
import { computeRoadRoute, sampleRouteArrows } from '../utils/routePath';

interface MinimapProps {
  telemetry: HudTelemetry;
  onOpenMap?: () => void;
}

export const Minimap: React.FC<MinimapProps> = ({ telemetry, onOpenMap }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 152;
    const half = size / 2;
    const scale = 0.085; // world meters -> minimap pixels (covers ~1780m radar view)

    ctx.clearRect(0, 0, size, size);

    // Radar background
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);
    // Rotate map around bus heading so up is always forward!
    ctx.rotate(telemetry.busHeading);
    ctx.translate(-telemetry.busX * scale, -telemetry.busZ * scale);

    // Draw road grid
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.6;
    const extent = WORLD_HALF_EXTENT * scale;
    for (const c of ROAD_COORDS) {
      const p = c * scale;
      ctx.beginPath();
      ctx.moveTo(p, -extent);
      ctx.lineTo(p, extent);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-extent, p);
      ctx.lineTo(extent, p);
      ctx.stroke();
    }

    const activeStop = telemetry.nextDestinationStop || null;

    // Draw road-grid arrow route toward the single active station
    if (activeStop) {
      const routePts = computeRoadRoute(
        telemetry.busX,
        telemetry.busZ,
        activeStop.x,
        activeStop.z,
      );
      if (routePts.length >= 2) {
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(routePts[0].x * scale, routePts[0].z * scale);
        for (let i = 1; i < routePts.length; i++) {
          ctx.lineTo(routePts[i].x * scale, routePts[i].z * scale);
        }
        ctx.stroke();

        const arrows = sampleRouteArrows(routePts, 165);
        for (const arrow of arrows) {
          ctx.save();
          ctx.translate(arrow.x * scale, arrow.z * scale);
          ctx.rotate(arrow.angleRad);
          ctx.fillStyle = '#fef08a';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(4.6, 0);
          ctx.lineTo(-3.2, -2.8);
          ctx.lineTo(-1.4, 0);
          ctx.lineTo(-3.2, 2.8);
          ctx.closePath();
          ctx.stroke();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // Draw Fuel Stations
    ctx.fillStyle = '#10b981';
    for (const fs of telemetry.fuelStations) {
      ctx.fillRect(fs.x * scale - 2.6, fs.z * scale - 2.6, 5.2, 5.2);
    }

    // Draw ONLY the single active Bus Stop
    if (activeStop) {
      const sx = activeStop.x * scale;
      const sz = activeStop.z * scale;
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sx, sz, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Draw AI Traffic dots
    ctx.fillStyle = '#94a3b8';
    for (const car of telemetry.minimapTraffic) {
      ctx.fillRect(car.x * scale - 1.2, car.z * scale - 1.2, 2.4, 2.4);
    }

    ctx.restore();

    // Destination directional indicator arrow on radar rim
    if (activeStop) {
      const dx = activeStop.x - telemetry.busX;
      const dz = activeStop.z - telemetry.busZ;
      const angleWorld = Math.atan2(dx, -dz);
      const relAngle = angleWorld + telemetry.busHeading;
      const rimR = half - 10;
      const ax = half + Math.sin(relAngle) * rimR;
      const ay = half - Math.cos(relAngle) * rimR;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(ax, ay, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Bus Arrow fixed at center pointing Up
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(half, half - 7);
    ctx.lineTo(half + 5, half + 5);
    ctx.lineTo(half, half + 2);
    ctx.lineTo(half - 5, half + 5);
    ctx.closePath();
    ctx.fill();
  }, [telemetry]);

  return (
    <div className="pointer-events-auto rounded-lg border border-white/15 bg-slate-950/90 p-1.5 shadow-lg">
      <button
        type="button"
        onClick={onOpenMap}
        title="Open Full Route Map (M)"
        className="relative block overflow-hidden rounded border border-white/10 cursor-pointer"
      >
        <canvas ref={canvasRef} width={152} height={152} className="block" />
      </button>
      <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-slate-300">
        <span className="truncate max-w-[105px]">
          {telemetry.nextDestinationStop
            ? telemetry.nextDestinationStop.name
            : 'Free Roam'}
        </span>
        <span className="font-telemetry text-amber-400">
          {telemetry.nextDestinationDist}m
        </span>
      </div>
    </div>
  );
};
