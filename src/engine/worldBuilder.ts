import * as THREE from 'three';
import { BusStopInfo, FuelStationInfo } from '../types/game';
import {
  createBuildingWindowTexture,
  createRoadTexture,
  createTerrainTexture,
} from './textures';

export const ROAD_COORDS = [-2100, -1400, -700, 0, 700, 1400, 2100];
export const ROAD_WIDTH = 20;
export const WORLD_HALF_EXTENT = 2400;

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WaitingPassengerActor {
  group: THREE.Group;
  rightArm: THREE.Mesh;
  baseX: number;
  baseZ: number;
  phase: number;
  active: boolean;
  boardingProgress: number; // 0 = waiting, >0 = walking to bus
}

export interface WorldBusStop {
  info: BusStopInfo;
  stopGroup: THREE.Group;
  padMat: THREE.MeshBasicMaterial;
  beaconLight: THREE.PointLight;
  passengers: WaitingPassengerActor[];
}

export interface TrafficSignalNode {
  x: number;
  z: number;
  nsGreenMat: THREE.MeshBasicMaterial;
  nsAmberMat: THREE.MeshBasicMaterial;
  nsRedMat: THREE.MeshBasicMaterial;
  ewGreenMat: THREE.MeshBasicMaterial;
  ewAmberMat: THREE.MeshBasicMaterial;
  ewRedMat: THREE.MeshBasicMaterial;
}

export interface SpeedCameraNode {
  x: number;
  z: number;
  limitKmh: number;
}

export interface TollGateNode {
  id: string;
  name: string;
  x: number;
  z: number;
  fee: number;
}

export interface BuiltWorld {
  root: THREE.Group;
  colliders: BuildingCollider[];
  busStops: WorldBusStop[];
  fuelStations: FuelStationInfo[];
  speedCameras: SpeedCameraNode[];
  tollGates: TollGateNode[];
  destinationBeacon: THREE.Group;
  trafficSignals: TrafficSignalNode[];
  buildingEmissiveMat: THREE.MeshStandardMaterial;
  streetBulbMat: THREE.MeshBasicMaterial;
  roadMat: THREE.MeshStandardMaterial;
  updateWorld: (
    timeSec: number,
    busX: number,
    busZ: number,
    isNight: boolean,
    destStop?: BusStopInfo | null,
  ) => void;
  getSignalState: (x: number, z: number, axis: 'ns' | 'ew') => 'green' | 'amber' | 'red';
  dispose: () => void;
}

const STOP_DEFINITIONS: Omit<BusStopInfo, 'waitingCount'>[] = [
  { id: 'central-depot', name: 'Central Transit Depot', district: 'Downtown Core', x: 11, z: -320, heading: 0 },
  { id: 'financial-plaza', name: 'Financial Tower Plaza', district: 'Midtown East', x: 711, z: -340, heading: 0 },
  { id: 'harbor-pier', name: 'Harbor Pier Terminal', district: 'Waterfront', x: 2111, z: 340, heading: 0 },
  { id: 'oakwood-park', name: 'Oakwood Commons', district: 'West Suburbs', x: -689, z: 980, heading: 0 },
  { id: 'tech-campus', name: 'Silicon Tech Campus', district: 'Innovation District', x: -340, z: -711, heading: Math.PI / 2 },
  { id: 'grand-stadium', name: 'Metropolis Stadium', district: 'Sports Complex', x: 1050, z: 711, heading: -Math.PI / 2 },
  { id: 'airport-gate', name: 'International Airport', district: 'South Terminal', x: -1050, z: 2111, heading: -Math.PI / 2 },
  { id: 'sunset-ridge', name: 'Sunset Ridge Overlook', district: 'West Hills', x: -2089, z: -350, heading: 0 },
  { id: 'university-ave', name: 'Metro University Gate', district: 'North Campus', x: 340, z: -2089, heading: Math.PI / 2 },
  { id: 'industrial-port', name: 'Port Logistics Hub', district: 'East Docks', x: 1411, z: 1650, heading: 0 },
  { id: 'metro-hospital', name: 'Metro General Hospital', district: 'Medical District', x: -1389, z: -1050, heading: 0 },
  { id: 'north-rail', name: 'Northgate Rail Exchange', district: 'North Midtown', x: -350, z: -1411, heading: Math.PI / 2 },
  { id: 'botanical-gardens', name: 'Botanical Gardens', district: 'Greenbelt West', x: -1720, z: 689, heading: -Math.PI / 2 },
  { id: 'civic-center', name: 'Civic Art Plaza', district: 'East Midtown', x: 1411, z: -1020, heading: 0 },
  { id: 'east-bayfront', name: 'Oceanfront Boardwalk', district: 'North Bay', x: 2111, z: -1680, heading: 0 },
  { id: 'south-freight', name: 'South Freight Terminal', district: 'Commerce Corridor', x: 350, z: 1389, heading: Math.PI / 2 },
];

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createWaitingPassenger(
  shirtHex: number,
  pantsHex: number,
  hasBag: boolean,
): { group: THREE.Group; rightArm: THREE.Mesh } {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdca57c, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.85 });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.14, 0.75, 0.16);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.1, 0.375, 0);
  legL.castShadow = true;
  g.add(legL);

  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(0.1, 0.375, 0);
  legR.castShadow = true;
  g.add(legR);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.24), shirtMat);
  torso.position.y = 1.04;
  torso.castShadow = true;
  g.add(torso);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.12, 0.5, 0.12);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.29, 1.02, 0);
  g.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.29, 1.02, 0);
  g.add(rightArm);

  // Head + Hair
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skinMat);
  head.position.y = 1.48;
  g.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.146, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.9 }),
  );
  hair.position.y = 1.5;
  g.add(hair);

  if (hasBag) {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.36, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }),
    );
    bag.position.set(-0.36, 0.42, 0.02);
    g.add(bag);
  }

  return { group: g, rightArm };
}

export function buildWorld(maxAniso: number): BuiltWorld {
  const root = new THREE.Group();
  const rand = seededRandom(40921);
  const colliders: BuildingCollider[] = [];

  // 1. Massive Continuous Terrain & Ocean Perimeter (Zero Empty Void!)
  const terrainTex = createTerrainTexture(maxAniso);
  const groundMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(7600, 7600), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  root.add(ground);

  // Coastal Ocean Bay along East Edge (+X > 2420)
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c4a6e,
    roughness: 0.14,
    metalness: 0.15,
    clearcoat: 0.8,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(3600, 7600), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(4220, -0.02, 0);
  root.add(ocean);

  // Natural Perimeter Mountain Ridges (North, South, West horizons)
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x2f4832,
    roughness: 0.92,
    flatShading: true,
  });
  const hillGeo = new THREE.ConeGeometry(240, 180, 7);
  const hillMesh = new THREE.InstancedMesh(hillGeo, hillMat, 96);
  const dummy = new THREE.Object3D();
  let hillIdx = 0;
  for (let i = 0; i < 96; i++) {
    const side = i % 3;
    const t = -2700 + (i / 96) * 5400;
    let hx = 0;
    let hz = 0;
    if (side === 0) {
      hx = -2680 - rand() * 520;
      hz = t + (rand() - 0.5) * 320;
    } else if (side === 1) {
      hx = t + (rand() - 0.5) * 320;
      hz = -2680 - rand() * 520;
    } else {
      hx = t + (rand() - 0.5) * 320;
      hz = 2680 + rand() * 520;
    }
    const sx = 1.0 + rand() * 1.4;
    const sy = 0.7 + rand() * 1.6;
    dummy.position.set(hx, sy * 62 - 12, hz);
    dummy.scale.set(sx, sy, sx);
    dummy.rotation.y = rand() * Math.PI * 2;
    dummy.updateMatrix();
    hillMesh.setMatrixAt(hillIdx++, dummy.matrix);
  }
  hillMesh.instanceMatrix.needsUpdate = true;
  hillMesh.computeBoundingSphere();
  root.add(hillMesh);

  // 2. Massive Road Grid Network (7 N-S Avenues + 7 E-W Streets = ~59km of paved highway!)
  const roadTexNS = createRoadTexture(maxAniso);
  roadTexNS.repeat.set(1, 211);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTexNS,
    roughness: 0.72,
    metalness: 0.08,
  });

  const roadLen = 4220;
  for (const x of ROAD_COORDS) {
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(x, 0.0, 0);
    roadNS.receiveShadow = true;
    root.add(roadNS);
  }

  for (const z of ROAD_COORDS) {
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.rotation.z = Math.PI / 2;
    roadEW.position.set(0, 0.012, z);
    roadEW.receiveShadow = true;
    root.add(roadEW);
  }

  // Intersection Asphalt Pads (eliminates centerline overlap at crossroads)
  const intersectionMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.76,
    metalness: 0.06,
  });
  const padGeo = new THREE.PlaneGeometry(ROAD_WIDTH + 0.4, ROAD_WIDTH + 0.4);
  const padInst = new THREE.InstancedMesh(
    padGeo,
    intersectionMat,
    ROAD_COORDS.length * ROAD_COORDS.length,
  );
  let padIdx = 0;
  for (const x of ROAD_COORDS) {
    for (const z of ROAD_COORDS) {
      dummy.position.set(x, 0.022, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      padInst.setMatrixAt(padIdx++, dummy.matrix);
    }
  }
  padInst.instanceMatrix.needsUpdate = true;
  padInst.computeBoundingSphere();
  padInst.receiveShadow = true;
  root.add(padInst);

  // 3. City Blocks: Instanced Skyscrapers, Mid-Rise & Suburban Buildings + Sidewalks
  const winMap = createBuildingWindowTexture(maxAniso, false);
  winMap.repeat.set(2, 4);
  const winEmissive = createBuildingWindowTexture(maxAniso, true);
  winEmissive.repeat.set(2, 4);

  const buildingEmissiveMat = new THREE.MeshStandardMaterial({
    map: winMap,
    emissiveMap: winEmissive,
    emissive: new THREE.Color(0xfff1c9),
    emissiveIntensity: 0.08,
    roughness: 0.42,
    metalness: 0.35,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.88,
  });

  // 36 City Blocks (6x6 grid between the 7x7 roads)
  const blockCount = 36;
  const sidewalkGeo = new THREE.BoxGeometry(674, 0.14, 674);
  const sidewalkInst = new THREE.InstancedMesh(sidewalkGeo, sidewalkMat, blockCount);
  let sbIdx = 0;

  interface BuildingPlacement {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    color: THREE.Color;
  }
  const buildings: BuildingPlacement[] = [];

  for (let gx = 0; gx < 6; gx++) {
    for (let gz = 0; gz < 6; gz++) {
      const cx = (ROAD_COORDS[gx] + ROAD_COORDS[gx + 1]) * 0.5;
      const cz = (ROAD_COORDS[gz] + ROAD_COORDS[gz + 1]) * 0.5;

      dummy.position.set(cx, -0.02, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sidewalkInst.setMatrixAt(sbIdx++, dummy.matrix);

      // Determine district density (downtown near center 0,0)
      const distCenter = Math.hypot(cx, cz);
      const isPark = (gx === 1 && gz === 4) || (gx === 4 && gz === 1);
      if (isPark) continue;

      const subGrid = 3; // 3x3 buildings per mega-block = 9 buildings per block
      for (let bx = 0; bx < subGrid; bx++) {
        for (let bz = 0; bz < subGrid; bz++) {
          const px = cx + (bx - 1) * 192 + (rand() - 0.5) * 32;
          const pz = cz + (bz - 1) * 192 + (rand() - 0.5) * 32;
          const w = 72 + rand() * 52;
          const d = 72 + rand() * 52;
          let h = 20 + rand() * 30;
          if (distCenter < 1050) {
            h = 54 + rand() * 115; // Downtown towers
          } else if (distCenter < 1750) {
            h = 28 + rand() * 54; // Midtown
          }

          const tint = new THREE.Color().setHSL(
            0.57 + (rand() - 0.5) * 0.08,
            0.12 + rand() * 0.14,
            0.45 + rand() * 0.35,
          );

          buildings.push({ x: px, z: pz, w, h, d, color: tint });
          colliders.push({
            minX: px - w * 0.5,
            maxX: px + w * 0.5,
            minZ: pz - d * 0.5,
            maxZ: pz + d * 0.5,
          });
        }
      }
    }
  }
  sidewalkInst.instanceMatrix.needsUpdate = true;
  sidewalkInst.receiveShadow = true;
  sidewalkInst.computeBoundingSphere();
  root.add(sidewalkInst);

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const bldgInst = new THREE.InstancedMesh(unitBox, buildingEmissiveMat, buildings.length);
  bldgInst.castShadow = true;
  bldgInst.receiveShadow = true;
  buildings.forEach((b, i) => {
    dummy.position.set(b.x, b.h * 0.5, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    bldgInst.setMatrixAt(i, dummy.matrix);
    bldgInst.setColorAt(i, b.color);
  });
  bldgInst.instanceMatrix.needsUpdate = true;
  if (bldgInst.instanceColor) bldgInst.instanceColor.needsUpdate = true;
  bldgInst.computeBoundingSphere();
  root.add(bldgInst);

  // 4. Instanced Boulevard Trees (Trunks + Multi-Tier Foliage)
  const treeCount = 480;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const canopyGeo = new THREE.DodecahedronGeometry(2.6, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
  canopyInst.castShadow = true;

  for (let i = 0; i < treeCount; i++) {
    // Place along block edges & parks safely outside roads
    const roadA = ROAD_COORDS[Math.floor(rand() * ROAD_COORDS.length)];
    const side = rand() > 0.5 ? 17.5 : -17.5;
    const along = -2050 + rand() * 4100;
    const isNS = i % 2 === 0;
    const tx = isNS ? roadA + side : along;
    const tz = isNS ? along : roadA + side;
    const s = 0.8 + rand() * 0.65;

    dummy.position.set(tx, 1.6 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.4 * s, tz);
    dummy.scale.set(s * 1.1, s * 1.25, s * 1.1);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i, dummy.matrix);

    const leafColor = new THREE.Color().setHSL(0.28 + (rand() - 0.5) * 0.08, 0.48, 0.32 + rand() * 0.14);
    canopyInst.setColorAt(i, leafColor);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  root.add(trunkInst);
  root.add(canopyInst);

  // 5. Instanced Streetlights along all avenues
  const lampCount = 147; // 7 avenues * 21 lamps (-1950..1950 step 195)
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 7.2, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const bulbGeo = new THREE.BoxGeometry(0.9, 0.22, 0.4);
  const streetBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, streetBulbMat, lampCount);
  let lIdx = 0;
  for (const x of ROAD_COORDS) {
    for (let z = -1950; z <= 1950; z += 195) {
      if (lIdx >= lampCount) break;
      const side = (lIdx % 2 === 0 ? 1 : -1) * 12.2;
      dummy.position.set(x + side, 3.6, z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poleInst.setMatrixAt(lIdx, dummy.matrix);

      dummy.position.set(x + side * 0.88, 7.1, z);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(lIdx, dummy.matrix);
      lIdx++;
    }
  }
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  root.add(poleInst);
  root.add(bulbInst);

  // 6. Dynamic 3D Traffic Lights at Major Intersections
  const trafficSignals: TrafficSignalNode[] = [];
  const signalCoords = [-1400, -700, 0, 700, 1400];
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

  for (const ix of signalCoords) {
    for (const iz of signalCoords) {
      const nsGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const nsAmberMat = new THREE.MeshBasicMaterial({ color: 0x451a03 });
      const nsRedMat = new THREE.MeshBasicMaterial({ color: 0x450a0a });

      const ewGreenMat = new THREE.MeshBasicMaterial({ color: 0x052e16 });
      const ewAmberMat = new THREE.MeshBasicMaterial({ color: 0x451a03 });
      const ewRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

      const sigGroup = new THREE.Group();
      sigGroup.position.set(ix + 12, 0, iz + 12);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 6.2, 8), housingMat);
      post.position.y = 3.1;
      sigGroup.add(post);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.18, 0.18), housingMat);
      arm.position.set(-3.2, 5.9, 0);
      sigGroup.add(arm);

      const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), housingMat);
      box.position.set(-5.8, 5.4, 0);
      sigGroup.add(box);

      // Lights facing N-S & E-W
      const lightGeo = new THREE.SphereGeometry(0.13, 8, 8);
      const nsR = new THREE.Mesh(lightGeo, nsRedMat);
      nsR.position.set(-5.8, 5.82, 0.28);
      const nsA = new THREE.Mesh(lightGeo, nsAmberMat);
      nsA.position.set(-5.8, 5.4, 0.28);
      const nsG = new THREE.Mesh(lightGeo, nsGreenMat);
      nsG.position.set(-5.8, 4.98, 0.28);

      const ewR = new THREE.Mesh(lightGeo, ewRedMat);
      ewR.position.set(-5.52, 5.82, 0);
      const ewA = new THREE.Mesh(lightGeo, ewAmberMat);
      ewA.position.set(-5.52, 5.4, 0);
      const ewG = new THREE.Mesh(lightGeo, ewGreenMat);
      ewG.position.set(-5.52, 4.98, 0);

      sigGroup.add(nsR, nsA, nsG, ewR, ewA, ewG);
      root.add(sigGroup);

      trafficSignals.push({
        x: ix,
        z: iz,
        nsGreenMat,
        nsAmberMat,
        nsRedMat,
        ewGreenMat,
        ewAmberMat,
        ewRedMat,
      });
    }
  }

  // 7. 10 Detailed Bus Stations with Shelters, Benches, Boarding Pads & Animated Waiting Passengers
  const busStops: WorldBusStop[] = [];
  const shelterMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
  const shelterGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.1,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });

  const shirtPalette = [0x2563eb, 0xdc2626, 0x059669, 0xd97706, 0x7c3aed, 0xdb2777, 0x0891b2];
  const pantsPalette = [0x1e293b, 0x334155, 0x292524, 0x1e3a8a];

  for (const def of STOP_DEFINITIONS) {
    const stopGroup = new THREE.Group();
    stopGroup.position.set(def.x, 0, def.z);
    stopGroup.rotation.y = def.heading;

    // Glowing boarding zone pad on the road edge
    const padMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    });
    const pad = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.3, 24), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(-4.2, 0.04, 0);
    stopGroup.add(pad);

    // Glass Transit Shelter on sidewalk (+X relative to stop facing)
    const shelter = new THREE.Group();
    shelter.position.set(2.8, 0, 0);
    stopGroup.add(shelter);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 5.2), shelterMetalMat);
    roof.position.y = 2.75;
    roof.castShadow = true;
    shelter.add(roof);

    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.65, 4.9), shelterGlassMat);
    backPanel.position.set(0.95, 1.38, 0);
    shelter.add(backPanel);

    for (const pz of [-2.35, 0, 2.35]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.75, 8), shelterMetalMat);
      post.position.set(0.95, 1.38, pz);
      shelter.add(post);
    }

    // Bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 3.2), benchMat);
    bench.position.set(0.4, 0.52, 0);
    shelter.add(bench);

    // Bus Stop Totem Sign Pole
    const totem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8), shelterMetalMat);
    totem.position.set(-0.8, 1.8, -3.1);
    shelter.add(totem);

    const signBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.65, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.65,
      }),
    );
    signBox.position.set(-0.8, 3.35, -3.1);
    shelter.add(signBox);

    const beaconLight = new THREE.PointLight(0xbae6fd, 1.4, 16, 1.6);
    beaconLight.position.set(0, 2.5, 0);
    shelter.add(beaconLight);

    // Spawn 4–6 Waiting Animated 3D Passengers per stop
    const paxCount = 4 + Math.floor(rand() * 3);
    const passengers: WaitingPassengerActor[] = [];
    for (let p = 0; p < paxCount; p++) {
      const { group, rightArm } = createWaitingPassenger(
        shirtPalette[(p + busStops.length) % shirtPalette.length],
        pantsPalette[p % pantsPalette.length],
        p % 2 === 0,
      );
      const localX = 1.15 + (rand() - 0.5) * 0.7;
      const localZ = -1.9 + p * 0.85 + (rand() - 0.5) * 0.25;
      group.position.set(localX, 0, localZ);
      group.rotation.y = -Math.PI / 2; // Face toward road
      stopGroup.add(group);

      passengers.push({
        group,
        rightArm,
        baseX: localX,
        baseZ: localZ,
        phase: rand() * Math.PI * 2,
        active: true,
        boardingProgress: 0,
      });
    }

    root.add(stopGroup);
    busStops.push({
      info: { ...def, waitingCount: paxCount },
      stopGroup,
      padMat,
      beaconLight,
      passengers,
    });
  }

  // 8. 3D Fuel & Service Depots (6 Stations across the 4.8km Metropolis)
  const fuelStations: FuelStationInfo[] = [
    { id: 'fuel-central', name: 'Central Transit Fuel & Service', x: -13, z: 340 },
    { id: 'fuel-east', name: 'East Midtown Energy & Repair', x: 1387, z: -340 },
    { id: 'fuel-west', name: 'Westgate Diesel & EV Hub', x: -1413, z: -980 },
    { id: 'fuel-north', name: 'Northway Express Fuel Bay', x: -13, z: -1720 },
    { id: 'fuel-south', name: 'Southside Fleet Service Depot', x: 687, z: 1740 },
    { id: 'fuel-harbor', name: 'Waterfront Harbor Pump Bay', x: 2087, z: 1020 },
  ];

  const fuelCanopyMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.4, metalness: 0.3 });
  const fuelTrimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
  const fuelPadMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });

  for (const fs of fuelStations) {
    const fg = new THREE.Group();
    fg.position.set(fs.x, 0, fs.z);

    // Glowing emerald drive-in service pad on road edge
    const fPad = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.6, 24), fuelPadMat);
    fPad.rotation.x = -Math.PI / 2;
    fPad.position.set(4.5, 0.04, 0);
    fg.add(fPad);

    // Station canopy & pumps on curb side
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.38, 8.6), fuelCanopyMat);
    canopy.position.set(-3.2, 4.6, 0);
    canopy.castShadow = true;
    fg.add(canopy);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.32, 0.14, 8.72), fuelTrimMat);
    stripe.position.set(-3.2, 4.46, 0);
    fg.add(stripe);

    for (const pz of [-3.2, 3.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.5, 10), shelterMetalMat);
      col.position.set(-4.6, 2.25, pz);
      fg.add(col);
    }

    for (const dz of [-1.8, 1.8]) {
      const pump = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.7, 0.65),
        new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 }),
      );
      pump.position.set(-2.5, 0.85, dz);
      fg.add(pump);
    }

    root.add(fg);
  }

  // 9. Speed Camera Gantries (Downtown, Midtown & Corridor Enforcement)
  const speedCameras: SpeedCameraNode[] = [
    { x: 0, z: -1050, limitKmh: 65 },
    { x: 700, z: 350, limitKmh: 65 },
    { x: -700, z: -350, limitKmh: 65 },
    { x: 1400, z: -350, limitKmh: 75 },
    { x: -1400, z: 350, limitKmh: 75 },
    { x: 0, z: 1050, limitKmh: 65 },
  ];
  const camPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 });
  const camLensMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const sc of speedCameras) {
    const cg = new THREE.Group();
    cg.position.set(sc.x + 11.5, 0, sc.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 5.2, 8), camPoleMat);
    pole.position.y = 2.6;
    cg.add(pole);
    const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.7), housingMat);
    camBox.position.set(-0.2, 5.0, 0);
    cg.add(camBox);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), camLensMat);
    lens.position.set(-0.5, 5.0, 0);
    cg.add(lens);
    root.add(cg);
  }

  // 9B. Express Highway Toll Gate Gantries
  const tollGates: TollGateNode[] = [
    { id: 'toll-west', name: 'West Midtown Toll Plaza', x: -700, z: -1050, fee: 15 },
    { id: 'toll-east', name: 'East Harbor Toll Plaza', x: 700, z: 1050, fee: 15 },
    { id: 'toll-south', name: 'South Airport Expressway Toll', x: 0, z: 1750, fee: 20 },
    { id: 'toll-north', name: 'North University Tollway', x: 0, z: -1750, fee: 15 },
    { id: 'toll-outer-w', name: 'Westgate Bypass Toll', x: -1400, z: -350, fee: 20 },
    { id: 'toll-outer-e', name: 'Waterfront Causeway Toll', x: 1400, z: 350, fee: 20 },
  ];
  const tollArchMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.5 });
  const tollStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const tg of tollGates) {
    const g = new THREE.Group();
    g.position.set(tg.x, 0, tg.z);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(22, 1.1, 1.8), tollArchMat);
    beam.position.y = 5.6;
    g.add(beam);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(20, 0.25, 1.9), tollStripMat);
    strip.position.y = 5.2;
    g.add(strip);
    for (const px of [-10.5, 10.5]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.6, 1.4), tollArchMat);
      pillar.position.set(px, 2.8, 0);
      g.add(pillar);
    }
    const booth = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 2.6, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }),
    );
    booth.position.set(0, 1.3, 0);
    g.add(booth);
    root.add(g);
  }

  // 10. Floating 3D Destination GPS Beacon (hovers above active route stop)
  const destinationBeacon = new THREE.Group();
  const beaconCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 2.4, 6),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 }),
  );
  beaconCone.rotation.x = Math.PI;
  destinationBeacon.add(beaconCone);
  const beaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.12, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 1.4;
  destinationBeacon.add(beaconRing);
  destinationBeacon.visible = false;
  root.add(destinationBeacon);

  let currentPhase = 0;
  const getSignalState = (
    x: number,
    z: number,
    axis: 'ns' | 'ew',
  ): 'green' | 'amber' | 'red' => {
    const offset = (Math.abs(Math.round(x / 700) + Math.round(z / 700)) % 2) * 14;
    const cycle = (currentPhase + offset) % 28; // 28s total cycle
    if (axis === 'ns') {
      if (cycle < 11) return 'green';
      if (cycle < 14) return 'amber';
      return 'red';
    } else {
      if (cycle < 14) return 'red';
      if (cycle < 25) return 'green';
      return 'amber';
    }
  };

  const updateWorld = (
    timeSec: number,
    busX: number,
    busZ: number,
    isNight: boolean,
    destStop?: BusStopInfo | null,
  ) => {
    currentPhase = timeSec;

    // Update Floating Destination Beacon
    if (destStop) {
      destinationBeacon.visible = true;
      destinationBeacon.position.set(
        destStop.x,
        7.8 + Math.sin(timeSec * 3.0) * 0.75,
        destStop.z,
      );
      destinationBeacon.rotation.y = timeSec * 1.8;
    } else {
      destinationBeacon.visible = false;
    }

    // Update Traffic Signals
    for (const sig of trafficSignals) {
      const ns = getSignalState(sig.x, sig.z, 'ns');
      const ew = getSignalState(sig.x, sig.z, 'ew');

      sig.nsGreenMat.color.setHex(ns === 'green' ? 0x22c55e : 0x052e16);
      sig.nsAmberMat.color.setHex(ns === 'amber' ? 0xf59e0b : 0x451a03);
      sig.nsRedMat.color.setHex(ns === 'red' ? 0xef4444 : 0x450a0a);

      sig.ewGreenMat.color.setHex(ew === 'green' ? 0x22c55e : 0x052e16);
      sig.ewAmberMat.color.setHex(ew === 'amber' ? 0xf59e0b : 0x451a03);
      sig.ewRedMat.color.setHex(ew === 'red' ? 0xef4444 : 0x450a0a);
    }

    // Update Night Building Windows & Streetlights
    buildingEmissiveMat.emissiveIntensity = isNight ? 1.15 : 0.08;
    streetBulbMat.color.setHex(isNight ? 0xfef08a : 0x94a3b8);

    // Show ONLY the active destination bus stop (1 station at a time!) and animate its waiting passengers
    for (const stop of busStops) {
      const isActiveStop = !destStop || stop.info.id === destStop.id;
      stop.stopGroup.visible = isActiveStop;
      if (!isActiveStop) {
        stop.beaconLight.intensity = 0;
        continue;
      }

      const dx = busX - stop.info.x;
      const dz = busZ - stop.info.z;
      const distSq = dx * dx + dz * dz;
      const isNear = distSq < 52 * 52;

      stop.beaconLight.intensity = isNight ? 3.4 : 1.0;
      stop.padMat.opacity = 0.35 + Math.sin(timeSec * 3.5) * 0.18;

      for (const pax of stop.passengers) {
        if (!pax.active) {
          pax.group.visible = false;
          continue;
        }
        pax.group.visible = true;
        // Subtle idle sway + enthusiastic wave when bus approaches
        pax.group.position.y = Math.abs(Math.sin(timeSec * 2.2 + pax.phase)) * 0.03;
        if (isNear) {
          pax.rightArm.rotation.z = -2.35 + Math.sin(timeSec * 9 + pax.phase) * 0.45;
        } else {
          pax.rightArm.rotation.z = Math.sin(timeSec * 1.4 + pax.phase) * 0.08;
        }
      }
    }
  };

  const dispose = () => {
    terrainTex.dispose();
    roadTexNS.dispose();
    winMap.dispose();
    winEmissive.dispose();
    root.traverse((obj) => {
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
  };

  return {
    root,
    colliders,
    busStops,
    fuelStations,
    speedCameras,
    tollGates,
    destinationBeacon,
    trafficSignals,
    buildingEmissiveMat,
    streetBulbMat,
    roadMat,
    updateWorld,
    getSignalState,
    dispose,
  };
}
