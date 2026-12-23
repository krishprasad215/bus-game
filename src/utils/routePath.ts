import { ROAD_COORDS } from '../engine/worldBuilder';

export interface RoutePoint {
  x: number;
  z: number;
}

export interface RouteArrow {
  x: number;
  z: number;
  angleRad: number; // atan2(dx, dz) in world XZ (0 = +Z, etc., caller uses dx/dz)
  dx: number;
  dz: number;
}

function nearestRoadCoord(val: number): number {
  let best = ROAD_COORDS[0];
  let minD = Math.abs(val - best);
  for (let i = 1; i < ROAD_COORDS.length; i++) {
    const d = Math.abs(val - ROAD_COORDS[i]);
    if (d < minD) {
      minD = d;
      best = ROAD_COORDS[i];
    }
  }
  return best;
}

export function computeRoadRoute(
  busX: number,
  busZ: number,
  targetX: number,
  targetZ: number,
): RoutePoint[] {
  const nearBx = nearestRoadCoord(busX);
  const nearBz = nearestRoadCoord(busZ);
  const nearTx = nearestRoadCoord(targetX);
  const nearTz = nearestRoadCoord(targetZ);

  const busOnNS = Math.abs(busX - nearBx) <= Math.abs(busZ - nearBz);
  const stopOnNS = Math.abs(targetX - nearTx) <= Math.abs(targetZ - nearTz);

  const entry: RoutePoint = busOnNS
    ? { x: nearBx, z: busZ }
    : { x: busX, z: nearBz };
  const exit: RoutePoint = stopOnNS
    ? { x: nearTx, z: targetZ }
    : { x: targetX, z: nearTz };

  const raw: RoutePoint[] = [{ x: busX, z: busZ }, entry];

  if (busOnNS && stopOnNS) {
    if (nearBx !== nearTx) {
      const candA = nearestRoadCoord(busZ);
      const candB = nearestRoadCoord(targetZ);
      const distA = Math.abs(busZ - candA) + Math.abs(candA - targetZ);
      const distB = Math.abs(busZ - candB) + Math.abs(candB - targetZ);
      const bestZ = distA <= distB ? candA : candB;
      raw.push({ x: nearBx, z: bestZ }, { x: nearTx, z: bestZ });
    }
  } else if (!busOnNS && !stopOnNS) {
    if (nearBz !== nearTz) {
      const candA = nearestRoadCoord(busX);
      const candB = nearestRoadCoord(targetX);
      const distA = Math.abs(busX - candA) + Math.abs(candA - targetX);
      const distB = Math.abs(busX - candB) + Math.abs(candB - targetX);
      const bestX = distA <= distB ? candA : candB;
      raw.push({ x: bestX, z: nearBz }, { x: bestX, z: nearTz });
    }
  } else if (busOnNS && !stopOnNS) {
    raw.push({ x: nearBx, z: nearTz });
  } else {
    raw.push({ x: nearTx, z: nearBz });
  }

  raw.push(exit, { x: targetX, z: targetZ });

  // Deduplicate consecutive points closer than 3m
  const clean: RoutePoint[] = [];
  for (const pt of raw) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.z - prev.z) > 3) {
      clean.push(pt);
    }
  }
  return clean;
}

export function sampleRouteArrows(
  points: RoutePoint[],
  spacingMeters: number,
): RouteArrow[] {
  const arrows: RouteArrow[] = [];
  if (points.length < 2) return arrows;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < spacingMeters * 0.45) continue;

    const ux = dx / segLen;
    const uz = dz / segLen;
    const angleRad = Math.atan2(uz, ux);
    const count = Math.max(1, Math.floor(segLen / spacingMeters));
    for (let k = 1; k <= count; k++) {
      const t = k / (count + 1);
      arrows.push({
        x: a.x + dx * t,
        z: a.z + dz * t,
        angleRad,
        dx: ux,
        dz: uz,
      });
    }
  }
  return arrows;
}
