import * as THREE from 'three';
import { MinimapVehicle } from '../types/game';
import { createContactShadowTexture } from './textures';
import { ROAD_COORDS } from './worldBuilder';

export interface TrafficAgent {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  brakeMat: THREE.MeshStandardMaterial;
  x: number;
  z: number;
  heading: number; // radians, 0 = -Z (North), PI = +Z (South), -PI/2 = +X (East), PI/2 = -X (West)
  axis: 'ns' | 'ew';
  dir: 1 | -1; // +1 or -1 along axis
  laneCoord: number; // fixed road coordinate of current street
  speed: number;
  maxSpeed: number;
  length: number;
  width: number;
  turnCooldown: number;
  hornBoostTimer: number;
}

const CAR_COLORS = [
  0xdc2626, 0x2563eb, 0xf59e0b, 0x059669, 0xe2e8f0, 0x475569, 0x7c3aed, 0x0f172a,
];

function buildTrafficVehicle(
  isTruck: boolean,
  colorHex: number,
  shadowTex: THREE.Texture,
): {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  brakeMat: THREE.MeshStandardMaterial;
  length: number;
  width: number;
} {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const w = isTruck ? 2.25 : 1.88;
  const l = isTruck ? 6.2 : 4.4;

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.3, l * 1.1),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.3,
    metalness: 0.35,
    clearcoat: 0.7,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.12,
    metalness: 0.4,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });

  if (isTruck) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(w, 2.0, 1.8), bodyMat);
    cab.position.set(0, 1.3, -l * 0.5 + 1.0);
    cab.castShadow = true;
    group.add(cab);

    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.08, 2.55, 4.1),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 }),
    );
    cargo.position.set(0, 1.65, 0.95);
    cargo.castShadow = true;
    group.add(cargo);

    const wind = new THREE.Mesh(new THREE.BoxGeometry(w - 0.15, 0.7, 0.1), glassMat);
    wind.position.set(0, 1.75, -l * 0.5 + 0.09);
    group.add(wind);
  } else {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 0.68, l), bodyMat);
    lower.position.y = 0.64;
    lower.castShadow = true;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.24, 0.56, l * 0.52), glassMat);
    cabin.position.set(0, 1.24, 0.15);
    cabin.castShadow = true;
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.28, 0.08, l * 0.46), bodyMat);
    roof.position.set(0, 1.54, 0.15);
    group.add(roof);
  }

  // Headlights & Brake lights (-Z is forward)
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xef4444,
    emissiveIntensity: 0.4,
  });

  for (const sx of [-w * 0.34, w * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), headMat);
    hl.position.set(sx, 0.66, -l * 0.5 - 0.01);
    group.add(hl);

    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.06), brakeMat);
    bl.position.set(sx, 0.72, l * 0.5 + 0.01);
    group.add(bl);
  }

  // 4 Wheels
  const wheelR = isTruck ? 0.44 : 0.34;
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.26, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-w * 0.46, w * 0.46]) {
    for (const wz of [-l * 0.32, l * 0.32]) {
      const wheel = new THREE.Mesh(wheelGeo, trimMat);
      wheel.position.set(wx, wheelR, wz);
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  return { group, wheels, brakeMat, length: l, width: w };
}

export class DynamicTrafficSystem {
  public readonly root = new THREE.Group();
  public readonly agents: TrafficAgent[] = [];
  private shadowTex: THREE.CanvasTexture;

  constructor(count = 52) {
    this.shadowTex = createContactShadowTexture();
    for (let i = 0; i < count; i++) {
      const isTruck = i % 5 === 0;
      const color = CAR_COLORS[i % CAR_COLORS.length];
      const { group, wheels, brakeMat, length, width } = buildTrafficVehicle(
        isTruck,
        color,
        this.shadowTex,
      );

      const axis: 'ns' | 'ew' = i % 2 === 0 ? 'ns' : 'ew';
      const roadIdx = i % ROAD_COORDS.length;
      const laneCoord = ROAD_COORDS[roadIdx];
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const laneOffset = 4.6;
      const span = -1950 + ((i * 317) % 3900);

      let x = 0;
      let z = 0;
      let heading = 0;

      if (axis === 'ns') {
        // Right-hand driving: moving North (-Z, dir = -1) uses +X lane; South (+Z, dir = +1) uses -X lane
        x = laneCoord + (dir === -1 ? laneOffset : -laneOffset);
        z = span;
        heading = dir === -1 ? 0 : Math.PI;
      } else {
        // Moving East (+X, dir = +1) uses +Z lane; West (-X, dir = -1) uses -Z lane
        z = laneCoord + (dir === 1 ? laneOffset : -laneOffset);
        x = span;
        heading = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      }

      group.position.set(x, 0, z);
      group.rotation.y = heading;
      this.root.add(group);

      this.agents.push({
        group,
        wheels,
        brakeMat,
        x,
        z,
        heading,
        axis,
        dir,
        laneCoord,
        speed: 9 + (i % 4) * 1.5,
        maxSpeed: isTruck ? 12.5 : 15.5 + (i % 3) * 1.8,
        length,
        width,
        turnCooldown: 0,
        hornBoostTimer: 0,
      });
    }
  }

  public reactToHorn(busX: number, busZ: number, busHeading: number) {
    const fwdX = -Math.sin(busHeading);
    const fwdZ = -Math.cos(busHeading);
    for (const car of this.agents) {
      const dx = car.x - busX;
      const dz = car.z - busZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 42) {
        const forwardProj = dx * fwdX + dz * fwdZ;
        if (forwardProj > 0) {
          car.hornBoostTimer = 2.2;
        }
      }
    }
  }

  public update(
    dt: number,
    busX: number,
    busZ: number,
    getSignalState: (x: number, z: number, axis: 'ns' | 'ew') => 'green' | 'amber' | 'red',
  ) {
    const laneOffset = 4.6;

    for (let i = 0; i < this.agents.length; i++) {
      const car = this.agents[i];
      car.turnCooldown = Math.max(0, car.turnCooldown - dt);
      car.hornBoostTimer = Math.max(0, car.hornBoostTimer - dt);

      const fwdX = -Math.sin(car.heading);
      const fwdZ = -Math.cos(car.heading);

      let targetSpeed = car.hornBoostTimer > 0 ? car.maxSpeed * 1.45 : car.maxSpeed;
      let braking = false;

      // 1. Check distance to Player Bus ahead
      const toBusX = busX - car.x;
      const toBusZ = busZ - car.z;
      const busProj = toBusX * fwdX + toBusZ * fwdZ;
      const busSide = Math.abs(-toBusX * fwdZ + toBusZ * fwdX);
      if (busProj > 0 && busProj < 28 && busSide < 3.8) {
        if (busProj < 14) {
          targetSpeed = 0;
          braking = true;
        } else {
          targetSpeed = Math.min(targetSpeed, 6);
          braking = true;
        }
      }

      // 2. Check distance to other AI traffic ahead in same lane
      for (let j = 0; j < this.agents.length; j++) {
        if (i === j) continue;
        const other = this.agents[j];
        const dx = other.x - car.x;
        const dz = other.z - car.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 32 * 32) continue;
        const proj = dx * fwdX + dz * fwdZ;
        const side = Math.abs(-dx * fwdZ + dz * fwdX);
        if (proj > 0 && proj < 22 && side < 2.6) {
          if (proj < 11) {
            targetSpeed = 0;
            braking = true;
          } else {
            targetSpeed = Math.min(targetSpeed, other.speed * 0.85);
            braking = true;
          }
        }
      }

      // 3. Check upcoming intersection traffic signal & turning logic
      const coordAlong = car.axis === 'ns' ? car.z : car.x;
      // Find nearest road intersection ahead
      let nearestCross = 9999;
      let crossCoord = 0;
      for (const rc of ROAD_COORDS) {
        const delta = (rc - coordAlong) * car.dir;
        if (delta > 0 && delta < nearestCross) {
          nearestCross = delta;
          crossCoord = rc;
        }
      }

      if (nearestCross < 26 && nearestCross > 11.5 && Math.abs(crossCoord) <= 1400) {
        const sigX = car.axis === 'ns' ? car.laneCoord : crossCoord;
        const sigZ = car.axis === 'ns' ? crossCoord : car.laneCoord;
        const signal = getSignalState(sigX, sigZ, car.axis);
        if (signal === 'red' || signal === 'amber') {
          targetSpeed = 0;
          braking = true;
        }
      }

      // Smooth acceleration / braking
      const accelRate = braking ? 18 : 6.5;
      car.speed += (targetSpeed - car.speed) * Math.min(1, accelRate * dt);
      if (car.speed < 0.05 && targetSpeed === 0) car.speed = 0;

      car.x += fwdX * car.speed * dt;
      car.z += fwdZ * car.speed * dt;

      // Keep inside world road bounds (turn around at outer highway perimeter +-2105)
      if (car.axis === 'ns') {
        if (car.z > 2105 && car.dir === 1) {
          car.dir = -1;
          car.x = car.laneCoord + laneOffset;
          car.heading = 0;
        } else if (car.z < -2105 && car.dir === -1) {
          car.dir = 1;
          car.x = car.laneCoord - laneOffset;
          car.heading = Math.PI;
        }
      } else {
        if (car.x > 2105 && car.dir === 1) {
          car.dir = -1;
          car.z = car.laneCoord - laneOffset;
          car.heading = Math.PI / 2;
        } else if (car.x < -2105 && car.dir === -1) {
          car.dir = 1;
          car.z = car.laneCoord + laneOffset;
          car.heading = -Math.PI / 2;
        }
      }

      // Occasional crisp 90-degree turn at intersections
      if (car.turnCooldown <= 0 && nearestCross < 2.2) {
        const shouldTurn = ((i * 7 + Math.round(crossCoord / 700)) % 5) === 0;
        if (shouldTurn && Math.abs(crossCoord) <= 1400) {
          car.turnCooldown = 6;
          if (car.axis === 'ns') {
            car.axis = 'ew';
            car.laneCoord = crossCoord;
            car.dir = i % 2 === 0 ? 1 : -1;
            car.z = car.laneCoord + (car.dir === 1 ? laneOffset : -laneOffset);
            car.heading = car.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
          } else {
            car.axis = 'ns';
            car.laneCoord = crossCoord;
            car.dir = i % 2 === 0 ? -1 : 1;
            car.x = car.laneCoord + (car.dir === -1 ? laneOffset : -laneOffset);
            car.heading = car.dir === -1 ? 0 : Math.PI;
          }
        }
      }

      car.group.position.set(car.x, 0, car.z);
      car.group.rotation.y = car.heading;
      car.brakeMat.emissiveIntensity = braking ? 2.1 : 0.35;

      const spin = car.speed * dt * 2.4;
      for (const w of car.wheels) {
        w.rotation.x -= spin;
      }
    }
  }

  public getMinimapTraffic(): MinimapVehicle[] {
    return this.agents.map((a) => ({
      x: a.x,
      z: a.z,
      heading: a.heading,
    }));
  }

  public dispose() {
    this.shadowTex.dispose();
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }
}
