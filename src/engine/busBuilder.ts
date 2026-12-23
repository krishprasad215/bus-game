import * as THREE from 'three';
import { BusCustomization, BusSpec, WheelStyle } from '../types/game';
import {
  createBusLiveryTexture,
  createContactShadowTexture,
  createDashboardTexture,
  createLedSignTexture,
} from './textures';

export interface BuiltBus {
  root: THREE.Group;
  bodyGroup: THREE.Group; // pitches/rolls with suspension
  steeringWheel: THREE.Group;
  frontWheelPivots: THREE.Group[];
  allWheelMeshes: THREE.Group[];
  doorLeftLeaf: THREE.Mesh;
  doorRightLeaf: THREE.Mesh;
  wipers: THREE.Group[];
  headlightSpots: THREE.SpotLight[];
  headlightMat: THREE.MeshStandardMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  leftBlinkerMat: THREE.MeshStandardMaterial;
  rightBlinkerMat: THREE.MeshStandardMaterial;
  interiorLight: THREE.PointLight;
  cockpitCameraAnchor: THREE.Object3D;
  cabinCameraAnchor: THREE.Object3D;
  hoodCameraAnchor: THREE.Object3D;
  roofCameraAnchor: THREE.Object3D;
  speedNeedle: THREE.Mesh;
  rpmNeedle: THREE.Mesh;
  passengerMeshes: THREE.Group[];
  applyCustomization: (cust: BusCustomization, maxAniso: number) => void;
  updateLedSign: (text: string, color: string, maxAniso: number) => void;
  dispose: () => void;
}

function createWheelAssembly(
  radius: number,
  width: number,
  style: WheelStyle,
): { group: THREE.Group; rimMesh: THREE.Mesh } {
  const group = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.88,
    metalness: 0.08,
  });

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  group.add(tire);

  const rimColor =
    style === 'chrome'
      ? 0xe2e8f0
      : style === 'alloy'
        ? 0x94a3b8
        : style === 'sport'
          ? 0x1e293b
          : 0x475569;
  const rimMetalness = style === 'chrome' ? 0.96 : style === 'alloy' ? 0.8 : 0.55;
  const rimRoughness = style === 'chrome' ? 0.12 : style === 'alloy' ? 0.28 : 0.48;

  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: rimMetalness,
    roughness: rimRoughness,
  });
  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.03, 18);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  group.add(rimMesh);

  // Hub cap & lug ring
  const hubGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width + 0.06, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(
    hubGeo,
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 }),
  );
  group.add(hub);

  return { group, rimMesh };
}

function createSeatedPassenger(shirtHex: number): THREE.Group {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.22), shirtMat);
  torso.position.y = 0.26;
  g.add(torso);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skinMat);
  head.position.y = 0.62;
  g.add(head);

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 }),
  );
  hair.position.y = 0.64;
  g.add(hair);

  // Legs seated forward (-Z is forward in bus local coordinates)
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.42), pantsMat);
  legs.position.set(0, 0.06, -0.18);
  g.add(legs);

  return g;
}

export function buildBusModel(
  spec: BusSpec,
  customization: BusCustomization,
  maxAniso: number,
  isSoftwareGl: boolean,
): BuiltBus {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const { width, height, length, wheelbase, wheelRadius, isDoubleDecker } =
    spec.dimensions;
  const halfW = width * 0.5;
  const halfL = length * 0.5;
  const floorY = wheelRadius * 1.15;

  // Ground contact shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.35, length * 1.12),
    shadowMat,
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Materials
  let liveryTex = createBusLiveryTexture(
    customization.primaryColor,
    customization.accentColor,
    customization.livery,
    maxAniso,
  );
  const paintMat = new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.65,
    metalness: 0.25,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xa5d8ff,
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: customization.interiorColor,
    roughness: 0.82,
    metalness: 0.05,
  });

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.88,
    metalness: 0.1,
  });

  // 1. Chassis & Lower Floor
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.06, 0.26, length - 0.1),
    floorMat,
  );
  chassis.position.y = floorY;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Front & Rear bumpers
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, 0.34, 0.3),
    trimMat,
  );
  frontBumper.position.set(0, floorY + 0.12, -halfL + 0.08);
  bodyGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, 0.36, 0.28),
    trimMat,
  );
  rearBumper.position.set(0, floorY + 0.14, halfL - 0.08);
  bodyGroup.add(rearBumper);

  // 2. Side Lower Body Panels (leaving door gap on right front side +X, -Z)
  const skirtH = 1.05;
  const skirtY = floorY + skirtH * 0.5 + 0.08;

  // Left full side skirt (-X)
  const leftSkirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, skirtH, length - 0.18),
    paintMat,
  );
  leftSkirt.position.set(-halfW + 0.05, skirtY, 0);
  leftSkirt.castShadow = true;
  bodyGroup.add(leftSkirt);

  // Right side skirt (+X) split around front passenger door
  const doorZ = -halfL + 1.85;
  const doorW = 1.25;
  const frontRightLen = 1.1;
  const frontRightSkirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, skirtH, frontRightLen),
    paintMat,
  );
  frontRightSkirt.position.set(halfW - 0.05, skirtY, -halfL + frontRightLen * 0.5 + 0.1);
  bodyGroup.add(frontRightSkirt);

  const rearRightStart = doorZ + doorW * 0.5;
  const rearRightLen = halfL - 0.1 - rearRightStart;
  const rearRightSkirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, skirtH, rearRightLen),
    paintMat,
  );
  rearRightSkirt.position.set(halfW - 0.05, skirtY, rearRightStart + rearRightLen * 0.5);
  rearRightSkirt.castShadow = true;
  bodyGroup.add(rearRightSkirt);

  // Front fascia below windshield
  const frontNose = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.04, skirtH + 0.06, 0.24),
    paintMat,
  );
  frontNose.position.set(0, skirtY + 0.03, -halfL + 0.12);
  frontNose.castShadow = true;
  bodyGroup.add(frontNose);

  // Rear solid panel
  const rearUpperH = height - floorY - 0.2;
  const rearWall = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.04, rearUpperH, 0.2),
    paintMat,
  );
  rearWall.position.set(0, floorY + rearUpperH * 0.5 + 0.1, halfL - 0.1);
  rearWall.castShadow = true;
  bodyGroup.add(rearWall);

  // 3. Structural Pillars & Roof
  const roofY = floorY + height - floorY * 0.35;
  const windowTopY = roofY - 0.24;
  const windowBottomY = floorY + skirtH + 0.08;
  const windowH = windowTopY - windowBottomY;

  // Pillars along both sides
  const pillarCount = 6;
  for (let i = 0; i < pillarCount; i++) {
    const zPos = -halfL + 0.25 + (i / (pillarCount - 1)) * (length - 0.5);
    const pLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, windowH + 0.15, 0.16),
      trimMat,
    );
    pLeft.position.set(-halfW + 0.055, windowBottomY + windowH * 0.5, zPos);
    bodyGroup.add(pLeft);

    if (i !== 1) {
      // Leave door opening on right side
      const pRight = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, windowH + 0.15, 0.16),
        trimMat,
      );
      pRight.position.set(halfW - 0.055, windowBottomY + windowH * 0.5, zPos);
      bodyGroup.add(pRight);
    }
  }

  // Roof deck
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.22, length - 0.12),
    paintMat,
  );
  roof.position.set(0, roofY, 0);
  roof.castShadow = true;
  bodyGroup.add(roof);

  // Roof AC Pods & Aero Fairing
  const acMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  for (const acZ of [-halfL * 0.28, halfL * 0.32]) {
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 1.85), acMat);
    acPod.position.set(0, roofY + 0.22, acZ);
    acPod.castShadow = true;
    bodyGroup.add(acPod);
  }

  // Double-decker mid-deck floor if applicable
  if (isDoubleDecker) {
    const midDeck = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.16, 0.14, length - 0.5),
      floorMat,
    );
    midDeck.position.set(0, floorY + 2.05, 0.1);
    bodyGroup.add(midDeck);

    // Exterior belt band on mid-deck
    const beltL = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.36, length - 0.2),
      paintMat,
    );
    beltL.position.set(-halfW + 0.05, floorY + 2.05, 0);
    bodyGroup.add(beltL);

    const beltR = beltL.clone();
    beltR.position.x = halfW - 0.05;
    bodyGroup.add(beltR);
  }

  // 4. Windows (Transparent for interior visibility!)
  const frontGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.22, windowH + 0.08),
    glassMat,
  );
  frontGlass.position.set(0, windowBottomY + windowH * 0.5, -halfL + 0.14);
  frontGlass.rotation.y = Math.PI;
  frontGlass.renderOrder = 3;
  bodyGroup.add(frontGlass);

  const leftGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(length - 0.5, windowH),
    glassMat,
  );
  leftGlass.position.set(-halfW + 0.06, windowBottomY + windowH * 0.5, 0);
  leftGlass.rotation.y = -Math.PI / 2;
  leftGlass.renderOrder = 3;
  bodyGroup.add(leftGlass);

  const rightGlassLen = length - 2.4;
  const rightGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(rightGlassLen, windowH),
    glassMat,
  );
  rightGlass.position.set(halfW - 0.06, windowBottomY + windowH * 0.5, 0.95);
  rightGlass.rotation.y = Math.PI / 2;
  rightGlass.renderOrder = 3;
  bodyGroup.add(rightGlass);

  // 5. Animated Folding Passenger Doors (Right front curb side)
  const doorHeight = windowTopY - floorY - 0.1;
  const doorGeo = new THREE.BoxGeometry(0.06, doorHeight, doorW * 0.48);
  const doorMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.65,
  });
  const doorLeftLeaf = new THREE.Mesh(doorGeo, doorMat);
  doorLeftLeaf.position.set(halfW - 0.05, floorY + doorHeight * 0.5 + 0.08, doorZ - doorW * 0.24);
  bodyGroup.add(doorLeftLeaf);

  const doorRightLeaf = new THREE.Mesh(doorGeo, doorMat);
  doorRightLeaf.position.set(halfW - 0.05, floorY + doorHeight * 0.5 + 0.08, doorZ + doorW * 0.24);
  bodyGroup.add(doorRightLeaf);

  // 6. Destination LED Matrix Sign (Front header)
  let ledTex = createLedSignTexture(
    customization.ledSignText,
    customization.ledSignColor,
    maxAniso,
  );
  const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });
  const ledSign = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.3), ledMat);
  ledSign.position.set(0, roofY - 0.18, -halfL + 0.09);
  ledSign.rotation.y = Math.PI;
  bodyGroup.add(ledSign);

  // 7. Side Mirrors (Left & Right)
  for (const side of [-1, 1]) {
    const mirrorGroup = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.05), trimMat);
    arm.position.set(side * (halfW + 0.12), windowBottomY + 0.45, -halfL + 0.3);
    mirrorGroup.add(arm);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.16), trimMat);
    housing.position.set(side * (halfW + 0.24), windowBottomY + 0.34, -halfL + 0.28);
    mirrorGroup.add(housing);
    bodyGroup.add(mirrorGroup);
  }

  // 8. Windshield Wipers (Animated during rain/snow)
  const wipers: THREE.Group[] = [];
  for (const wx of [-0.55, 0.55]) {
    const wiperPivot = new THREE.Group();
    wiperPivot.position.set(wx, windowBottomY + 0.04, -halfL + 0.09);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.85, 0.025), trimMat);
    blade.position.y = 0.42;
    wiperPivot.add(blade);
    bodyGroup.add(wiperPivot);
    wipers.push(wiperPivot);
  }

  // 9. Headlights, Brake Lights & Blinkers
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.5,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.35,
  });
  const leftBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.1,
  });
  const rightBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.1,
  });

  const headlightSpots: THREE.SpotLight[] = [];
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.06), headlightMat);
    hl.position.set(side * (halfW - 0.38), floorY + 0.46, -halfL + 0.01);
    bodyGroup.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.06), brakeLightMat);
    tl.position.set(side * (halfW - 0.34), floorY + 0.56, halfL - 0.01);
    bodyGroup.add(tl);

    const blF = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.12, 0.06),
      side < 0 ? leftBlinkerMat : rightBlinkerMat,
    );
    blF.position.set(side * (halfW - 0.14), floorY + 0.46, -halfL + 0.01);
    bodyGroup.add(blF);

    const blR = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.06),
      side < 0 ? leftBlinkerMat : rightBlinkerMat,
    );
    blR.position.set(side * (halfW - 0.12), floorY + 0.56, halfL - 0.01);
    bodyGroup.add(blR);

    if (!isSoftwareGl) {
      const spot = new THREE.SpotLight(0xfffbeb, 38, 85, Math.PI / 5, 0.45, 1.4);
      spot.position.set(side * (halfW - 0.4), floorY + 0.55, -halfL + 0.1);
      spot.target.position.set(side * 1.1, 0.1, -halfL - 22);
      bodyGroup.add(spot);
      bodyGroup.add(spot.target);
      headlightSpots.push(spot);
    }
  }

  // 10. DETAILED INTERIOR (Cockpit + Passenger Cabin + Seated Passengers)
  const driverX = -halfW + 0.62;
  const driverZ = -halfL + 1.08;

  // Dashboard Console
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
  const dashBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.58), dashMat);
  dashBase.position.set(driverX + 0.1, floorY + 0.55, -halfL + 0.56);
  bodyGroup.add(dashBase);

  const dashDisplayTex = createDashboardTexture(maxAniso);
  const dashPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.24),
    new THREE.MeshBasicMaterial({ map: dashDisplayTex }),
  );
  dashPanel.position.set(driverX, floorY + 0.94, -halfL + 0.66);
  dashPanel.rotation.x = -0.35;
  bodyGroup.add(dashPanel);

  // Speed & RPM glowing needles
  const needleMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const speedNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.008), needleMat);
  speedNeedle.position.set(driverX - 0.16, floorY + 0.94, -halfL + 0.67);
  bodyGroup.add(speedNeedle);

  const rpmNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.008), needleMat);
  rpmNeedle.position.set(driverX + 0.16, floorY + 0.94, -halfL + 0.67);
  bodyGroup.add(rpmNeedle);

  // Steering Column + Rotating 3D Steering Wheel
  const steeringColumn = new THREE.Group();
  steeringColumn.position.set(driverX, floorY + 0.92, -halfL + 0.78);
  steeringColumn.rotation.x = 0.52;
  bodyGroup.add(steeringColumn);

  const steeringWheel = new THREE.Group();
  steeringColumn.add(steeringWheel);

  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.024, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }),
  );
  steeringWheel.add(wheelRim);

  const spoke1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.032, 0.02),
    trimMat,
  );
  steeringWheel.add(spoke1);
  const spoke2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.21, 0.02),
    trimMat,
  );
  spoke2.position.y = -0.1;
  steeringWheel.add(spoke2);

  // Driver seat
  const dSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.5), seatMat);
  dSeat.position.set(driverX, floorY + 0.52, driverZ + 0.12);
  bodyGroup.add(dSeat);
  const dBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.12), seatMat);
  dBack.position.set(driverX, floorY + 0.88, driverZ + 0.34);
  bodyGroup.add(dBack);

  // Passenger Cabin Seats & Handrails
  const seatPositions: { x: number; y: number; z: number }[] = [];
  const rowStartZ = -halfL + 2.65;
  const rowEndZ = halfL - 0.85;
  const rowSpacing = 0.92;

  for (let z = rowStartZ; z <= rowEndZ; z += rowSpacing) {
    for (const sx of [-halfW + 0.48, halfW - 0.48]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.46), seatMat);
      cushion.position.set(sx, floorY + 0.46, z);
      bodyGroup.add(cushion);

      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.1), seatMat);
      backrest.position.set(sx, floorY + 0.76, z + 0.2);
      bodyGroup.add(backrest);

      seatPositions.push({ x: sx, y: floorY + 0.52, z });
    }
  }

  // Upper deck seats if Double-Decker
  if (isDoubleDecker) {
    for (let z = -halfL + 1.4; z <= rowEndZ; z += rowSpacing) {
      for (const sx of [-halfW + 0.48, halfW - 0.48]) {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.46), seatMat);
        cushion.position.set(sx, floorY + 2.48, z);
        bodyGroup.add(cushion);

        const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.1), seatMat);
        backrest.position.set(sx, floorY + 2.78, z + 0.2);
        bodyGroup.add(backrest);

        seatPositions.push({ x: sx, y: floorY + 2.54, z });
      }
    }
  }

  // Interior Handrails & Overhead Poles
  for (const hx of [-0.45, 0.45]) {
    const topRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, length - 2.6, 8),
      chromeMat,
    );
    topRail.rotation.x = Math.PI / 2;
    topRail.position.set(hx, floorY + 1.85, 0.5);
    bodyGroup.add(topRail);

    for (let pz = -halfL + 2.5; pz <= halfL - 1.2; pz += 2.2) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 1.8, 8),
        chromeMat,
      );
      pole.position.set(hx, floorY + 1.0, pz);
      bodyGroup.add(pole);
    }
  }

  // Interior Cabin Warm Ceiling Light
  const interiorLight = new THREE.PointLight(0xfff1d6, 1.6, 12, 1.5);
  interiorLight.position.set(0, roofY - 0.3, -0.5);
  bodyGroup.add(interiorLight);

  // Seated Passenger Meshes Pool (dynamically revealed as passengers board!)
  const shirtPalette = [0x3b82f6, 0xef4444, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xe2e8f0, 0xec4899];
  const passengerMeshes: THREE.Group[] = seatPositions.map((pos, idx) => {
    const pax = createSeatedPassenger(shirtPalette[idx % shirtPalette.length]);
    pax.position.set(pos.x, pos.y, pos.z);
    pax.visible = false;
    bodyGroup.add(pax);
    return pax;
  });

  // Camera Anchors
  const cockpitCameraAnchor = new THREE.Object3D();
  cockpitCameraAnchor.position.set(driverX, floorY + 1.46, driverZ + 0.02);
  bodyGroup.add(cockpitCameraAnchor);

  const cabinCameraAnchor = new THREE.Object3D();
  cabinCameraAnchor.position.set(0, floorY + 1.58, halfL - 1.2);
  bodyGroup.add(cabinCameraAnchor);

  const hoodCameraAnchor = new THREE.Object3D();
  hoodCameraAnchor.position.set(0, floorY + 1.42, -halfL - 0.15);
  bodyGroup.add(hoodCameraAnchor);

  const roofCameraAnchor = new THREE.Object3D();
  roofCameraAnchor.position.set(0, roofY + 0.95, 0.2);
  bodyGroup.add(roofCameraAnchor);

  // 11. Steerable Front & Dual Rear Wheels
  const frontZ = -wheelbase * 0.52;
  const rearZ = wheelbase * 0.48;
  const wheelX = halfW - 0.18;

  const frontWheelPivots: THREE.Group[] = [];
  const allWheelMeshes: THREE.Group[] = [];
  const rimMeshes: THREE.Mesh[] = [];

  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * wheelX, wheelRadius, frontZ);
    const { group: fw, rimMesh } = createWheelAssembly(
      wheelRadius,
      0.34,
      customization.wheelStyle,
    );
    pivot.add(fw);
    root.add(pivot);
    frontWheelPivots.push(pivot);
    allWheelMeshes.push(fw);
    rimMeshes.push(rimMesh);

    const { group: rw, rimMesh: rearRim } = createWheelAssembly(
      wheelRadius,
      0.42,
      customization.wheelStyle,
    );
    rw.position.set(side * (wheelX - 0.04), wheelRadius, rearZ);
    root.add(rw);
    allWheelMeshes.push(rw);
    rimMeshes.push(rearRim);
  }

  // Live customization updater
  const applyCustomization = (cust: BusCustomization, aniso: number) => {
    const nextLivery = createBusLiveryTexture(
      cust.primaryColor,
      cust.accentColor,
      cust.livery,
      aniso,
    );
    liveryTex.dispose();
    liveryTex = nextLivery;
    paintMat.map = liveryTex;
    paintMat.needsUpdate = true;

    seatMat.color.set(cust.interiorColor);

    const nextLed = createLedSignTexture(cust.ledSignText, cust.ledSignColor, aniso);
    ledTex.dispose();
    ledTex = nextLed;
    ledMat.map = ledTex;
    ledMat.needsUpdate = true;

    const rimColor =
      cust.wheelStyle === 'chrome'
        ? 0xe2e8f0
        : cust.wheelStyle === 'alloy'
          ? 0x94a3b8
          : cust.wheelStyle === 'sport'
            ? 0x1e293b
            : 0x475569;
    const rimMetal = cust.wheelStyle === 'chrome' ? 0.96 : cust.wheelStyle === 'alloy' ? 0.8 : 0.55;
    const rimRough = cust.wheelStyle === 'chrome' ? 0.12 : cust.wheelStyle === 'alloy' ? 0.28 : 0.48;
    for (const rm of rimMeshes) {
      const mat = rm.material as THREE.MeshStandardMaterial;
      mat.color.setHex(rimColor);
      mat.metalness = rimMetal;
      mat.roughness = rimRough;
    }
  };

  const dispose = () => {
    liveryTex.dispose();
    ledTex.dispose();
    dashDisplayTex.dispose();
    shadowMat.map?.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  };

  const updateLedSign = (text: string, color: string, aniso: number) => {
    const nextLed = createLedSignTexture(text, color, aniso);
    ledTex.dispose();
    ledTex = nextLed;
    ledMat.map = ledTex;
    ledMat.needsUpdate = true;
  };

  return {
    root,
    bodyGroup,
    steeringWheel,
    frontWheelPivots,
    allWheelMeshes,
    doorLeftLeaf,
    doorRightLeaf,
    wipers,
    headlightSpots,
    headlightMat,
    brakeLightMat,
    leftBlinkerMat,
    rightBlinkerMat,
    interiorLight,
    cockpitCameraAnchor,
    cabinCameraAnchor,
    hoodCameraAnchor,
    roofCameraAnchor,
    speedNeedle,
    rpmNeedle,
    passengerMeshes,
    applyCustomization,
    updateLedSign,
    dispose,
  };
}
