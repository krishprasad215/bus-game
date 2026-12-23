import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BUS_CATALOG,
  UPGRADE_CATALOG,
} from '../data/buses';
import {
  BusCustomization,
  BusSpec,
  BusUpgrades,
  CameraMode,
  ClimateMode,
  ControlInputState,
  DriveMode,
  HeadlightMode,
  HudTelemetry,
  SpeedLimitMode,
  WeatherType,
  WiperMode,
} from '../types/game';
import { BusAudioEngine } from '../utils/audio';
import { buildBusModel, BuiltBus } from './busBuilder';
import { DynamicTrafficSystem } from './trafficSystem';
import { WeatherSystem } from './weatherSystem';
import { buildWorld, BuiltWorld, WORLD_HALF_EXTENT } from './worldBuilder';

// Pre-allocated math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();

export interface SimCallbacks {
  onTelemetry: (telemetry: HudTelemetry) => void;
  onEarnFare: (amount: number, passengersServed: number, xpGain?: number) => void;
  onFineOrCost: (amount: number) => void;
  onStopCompleted: (streak: number, onTime: boolean) => void;
  onDistanceDelta: (kmDelta: number) => void;
  onTopSpeedRecord?: (kmh: number) => void;
}

export class BusSimEngine {
  private container: HTMLElement;
  private callbacks: SimCallbacks;
  private audio: BusAudioEngine;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private maxAniso: number;

  private world: BuiltWorld;
  private traffic: DynamicTrafficSystem;
  private weather: WeatherSystem;
  private currentBus: BuiltBus;
  private currentBusSpec: BusSpec;
  private currentUpgrades: BusUpgrades;
  private currentCustomization: BusCustomization;

  // Physics & Vehicle State
  private busX = 4.6;
  private busZ = -85;
  private busHeading = 0; // 0 = facing -Z (North)
  private busSpeed = 0; // m/s (forward positive, reverse negative)
  private steerNorm = 0; // -1..1 current smoothed wheel angle
  private bodyPitch = 0;
  private bodyRoll = 0;
  private kneelAnim = 0; // 0..1 air suspension kneel
  private wheelSpin = 0;
  private doorAnim = 0; // 0 = closed, 1 = open
  private wiperPhase = 0;
  private blinkerTimer = 0;
  private collisionCooldown = 0;
  private speedCamCooldown = 0;
  private tollCooldown = 0;

  // Interactive Controls (100% Manual Driving)
  private input: ControlInputState = { steer: 0, throttle: 0, brake: 0 };
  private doorsOpen = false;
  private headlightMode: HeadlightMode = 'off';
  private climateMode: ClimateMode = 'cool';
  private interiorLightsOn = true;
  private leftBlinker = false;
  private rightBlinker = false;
  private hazardLightsOn = false;
  private handbrake = false;
  private kneeling = false;
  private speedLimiterKmh: SpeedLimitMode = 0;
  private turboActive = true;
  private nitroPercent = 100;
  private driveMode: DriveMode = 'normal';
  private wiperMode: WiperMode = 'auto';
  private voiceAnnouncements = true;
  private cameraMode: CameraMode = 'chase';
  private cameraZoom = 1.0;
  private garagePreviewActive = false;
  private orbitAngle = 0.65;

  // Career Perks Synced From React
  private hasTollPass = false;
  private hasInsurance = false;
  private rankFareBonusPct = 0;

  // Simulation Systems (Fuel, Hull, Comfort, Streak, Trip & Records)
  private fuelPercent = 100;
  private hullPercent = 100;
  private comfortPercent = 96;
  private safeStreak = 0;
  private fuelBurnLPer100Km = 0;
  private tripKm = 0;
  private topSpeedRecordKmh = 0;
  private lastAnnouncedRecordKmh = 45;

  // Passenger & Route State
  private passengersOnBoard = 0;
  private destinationStopIndex = 0;
  private scheduleTimeLeftSec = 65;
  private lastStopId = '';
  private servedActiveStop = false;
  private boardingTimer = 0;
  private statusNotice: string | null = null;
  private statusTimer = 0;

  // Loop management
  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;
  private hudEmitAccum = 0;
  private camPos = new THREE.Vector3(4.6, 5.5, -70);
  private camLook = new THREE.Vector3(4.6, 2.0, -90);

  constructor(
    container: HTMLElement,
    initialBusId: string,
    initialUpgrades: BusUpgrades,
    initialCustomization: BusCustomization,
    initialWeather: WeatherType,
    audio: BusAudioEngine,
    callbacks: SimCallbacks,
    initialState?: {
      fuelPercent?: number;
      hullPercent?: number;
      comfortPercent?: number;
      passengersOnBoard?: number;
      destinationStopId?: string;
      busX?: number;
      busZ?: number;
      busHeading?: number;
      driveMode?: DriveMode;
      wiperMode?: WiperMode;
      headlightMode?: HeadlightMode;
      climateMode?: ClimateMode;
      speedLimiterKmh?: SpeedLimitMode;
      interiorLightsOn?: boolean;
      cameraMode?: CameraMode;
      topSpeedRecordKmh?: number;
    },
  ) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;

    if (initialState) {
      if (typeof initialState.fuelPercent === 'number') {
        this.fuelPercent = THREE.MathUtils.clamp(initialState.fuelPercent, 0, 100);
      }
      if (typeof initialState.hullPercent === 'number') {
        this.hullPercent = THREE.MathUtils.clamp(initialState.hullPercent, 0, 100);
      }
      if (typeof initialState.comfortPercent === 'number') {
        this.comfortPercent = THREE.MathUtils.clamp(initialState.comfortPercent, 20, 100);
      }
      if (typeof initialState.passengersOnBoard === 'number') {
        this.passengersOnBoard = Math.max(0, initialState.passengersOnBoard);
      }
      if (
        typeof initialState.busX === 'number' &&
        typeof initialState.busZ === 'number' &&
        Math.abs(initialState.busX) <= WORLD_HALF_EXTENT &&
        Math.abs(initialState.busZ) <= WORLD_HALF_EXTENT
      ) {
        this.busX = initialState.busX;
        this.busZ = initialState.busZ;
      }
      if (typeof initialState.busHeading === 'number') {
        this.busHeading = initialState.busHeading;
      }
      if (initialState.driveMode) this.driveMode = initialState.driveMode;
      if (initialState.wiperMode) this.wiperMode = initialState.wiperMode;
      if (initialState.headlightMode) this.headlightMode = initialState.headlightMode;
      if (initialState.climateMode) this.climateMode = initialState.climateMode;
      if (initialState.speedLimiterKmh !== undefined) {
        this.speedLimiterKmh = initialState.speedLimiterKmh;
      }
      if (typeof initialState.interiorLightsOn === 'boolean') {
        this.interiorLightsOn = initialState.interiorLightsOn;
      }
      if (initialState.cameraMode) this.cameraMode = initialState.cameraMode;
      if (typeof initialState.topSpeedRecordKmh === 'number') {
        this.topSpeedRecordKmh = initialState.topSpeedRecordKmh;
        this.lastAnnouncedRecordKmh = Math.max(45, initialState.topSpeedRecordKmh);
      }
    }

    // 1. Software WebGL Detection (Strict GPU renderer probe)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer Configuration
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // 3. Scene & Procedural Studio Environment
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.2, 2800);

    // 4. Warm/Cool 3-Point Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x475569, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 2.1);
    this.sunLight.position.set(140, 220, 110);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 520;
    const d = 140;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 5. Build World, Traffic, Weather, and Player Bus
    this.world = buildWorld(this.maxAniso);
    this.scene.add(this.world.root);

    this.traffic = new DynamicTrafficSystem(52);
    this.scene.add(this.traffic.root);

    this.weather = new WeatherSystem(this.scene);
    this.weather.applyWeather(
      initialWeather,
      this.scene,
      this.sunLight,
      this.hemiLight,
      this.world.roadMat,
    );
    if (initialWeather === 'night' && this.headlightMode === 'off') {
      this.headlightMode = 'low';
    }

    if (initialState?.destinationStopId) {
      const savedIdx = this.world.busStops.findIndex(
        (s) => s.info.id === initialState.destinationStopId,
      );
      if (savedIdx >= 0) {
        this.destinationStopIndex = savedIdx;
        const stop = this.world.busStops[savedIdx].info;
        const dist = Math.hypot(this.busX - stop.x, this.busZ - stop.z);
        this.scheduleTimeLeftSec = Math.max(30, Math.round(dist / 16) + 20);
      }
    }

    this.currentBusSpec =
      BUS_CATALOG.find((b) => b.id === initialBusId) || BUS_CATALOG[0];
    this.currentUpgrades = { ...initialUpgrades };
    this.currentCustomization = { ...initialCustomization };

    this.currentBus = buildBusModel(
      this.currentBusSpec,
      this.currentCustomization,
      this.maxAniso,
      this.isSoftwareGl,
    );
    this.passengersOnBoard = Math.min(this.passengersOnBoard, this.getMaxPassengers());
    this.currentBus.root.position.set(this.busX, 0, this.busZ);
    this.currentBus.root.rotation.y = this.busHeading;
    this.scene.add(this.currentBus.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.container.addEventListener('wheel', this.handleWheel, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.startLoop();
  }

  private handleWheel = (e: WheelEvent) => {
    if (this.disposed) return;
    this.cameraZoom = THREE.MathUtils.clamp(this.cameraZoom + e.deltaY * 0.0008, 0.65, 1.85);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setControlInput(next: Partial<ControlInputState>) {
    if (next.steer !== undefined) this.input.steer = THREE.MathUtils.clamp(next.steer, -1, 1);
    if (next.throttle !== undefined) this.input.throttle = THREE.MathUtils.clamp(next.throttle, 0, 1);
    if (next.brake !== undefined) this.input.brake = THREE.MathUtils.clamp(next.brake, 0, 1);
  }

  public toggleDoors() {
    if (Math.abs(this.busSpeed) > 2.2) {
      this.pushNotice('Slow down under 8 km/h to open passenger doors.');
      return;
    }
    this.doorsOpen = !this.doorsOpen;
    this.audio.playAirBrakeHiss();
  }

  public toggleHeadlights() {
    const order: HeadlightMode[] = ['off', 'low', 'high'];
    this.headlightMode = order[(order.indexOf(this.headlightMode) + 1) % order.length];
    this.pushNotice(
      this.headlightMode === 'off'
        ? 'Headlights: OFF'
        : this.headlightMode === 'low'
          ? 'Headlights: LOW BEAM'
          : 'Headlights: HIGH BEAM (Long Range)',
    );
  }

  public cycleClimateMode() {
    const order: ClimateMode[] = ['cool', 'eco', 'off'];
    this.climateMode = order[(order.indexOf(this.climateMode) + 1) % order.length];
    this.pushNotice(
      this.climateMode === 'cool'
        ? 'Cabin AC: COOL (+Comfort & +10% Fare Bonus)'
        : this.climateMode === 'eco'
          ? 'Cabin AC: ECO Ventilation'
          : 'Cabin AC: OFF',
    );
  }

  public toggleBlinker(side: 'left' | 'right') {
    this.hazardLightsOn = false;
    if (side === 'left') {
      this.leftBlinker = !this.leftBlinker;
      if (this.leftBlinker) this.rightBlinker = false;
    } else {
      this.rightBlinker = !this.rightBlinker;
      if (this.rightBlinker) this.leftBlinker = false;
    }
  }

  public toggleHazards() {
    this.hazardLightsOn = !this.hazardLightsOn;
    if (this.hazardLightsOn) {
      this.leftBlinker = false;
      this.rightBlinker = false;
    }
  }

  public toggleInteriorLights() {
    this.interiorLightsOn = !this.interiorLightsOn;
  }

  public toggleKneel() {
    if (Math.abs(this.busSpeed) > 2.0) {
      this.pushNotice('Stop the bus to engage air-suspension kneeling.');
      return;
    }
    this.kneeling = !this.kneeling;
    this.audio.playAirBrakeHiss();
  }

  public cycleSpeedLimiter() {
    const modes: SpeedLimitMode[] = [0, 200, 400, 500, 600];
    const next = modes[(modes.indexOf(this.speedLimiterKmh) + 1) % modes.length];
    this.speedLimiterKmh = next;
    this.pushNotice(
      next === 0 ? 'Speed Limiter turned OFF (Max 600 km/h).' : `Speed Limiter set to ${next} km/h.`,
    );
  }

  public toggleTurbo() {
    this.turboActive = !this.turboActive;
    this.nitroPercent = 100;
    this.pushNotice(
      this.turboActive
        ? 'Nitro Turbo Boost ON (Unlimited — No Timer)!'
        : 'Nitro Turbo Boost OFF.',
    );
  }

  public cycleDriveMode() {
    const order: DriveMode[] = ['eco', 'normal', 'sport'];
    const next = order[(order.indexOf(this.driveMode) + 1) % order.length];
    this.driveMode = next;
    this.pushNotice(
      next === 'eco'
        ? 'Drive Mode: ECO (Saves 35% Petrol)'
        : next === 'sport'
          ? 'Drive Mode: SPORT (+22% Launch Power)'
          : 'Drive Mode: NORMAL (Balanced)',
    );
  }

  public cycleWiperMode() {
    const order: WiperMode[] = ['auto', 'on', 'off'];
    const next = order[(order.indexOf(this.wiperMode) + 1) % order.length];
    this.wiperMode = next;
    this.pushNotice(`Windshield Wipers: ${next.toUpperCase()}`);
  }

  public triggerHornReaction() {
    this.traffic.reactToHorn(this.busX, this.busZ, this.busHeading);
  }

  public setCareerPerks(perks: {
    hasTollPass: boolean;
    hasInsurance: boolean;
    rankFareBonusPct: number;
  }) {
    this.hasTollPass = perks.hasTollPass;
    this.hasInsurance = perks.hasInsurance;
    this.rankFareBonusPct = perks.rankFareBonusPct;
  }

  public towToNearestFuelDepot(): boolean {
    let nearest = this.world.fuelStations[0];
    let minD = Infinity;
    for (const fs of this.world.fuelStations) {
      const d = Math.hypot(this.busX - fs.x, this.busZ - fs.z);
      if (d < minD) {
        minD = d;
        nearest = fs;
      }
    }
    if (!nearest) return false;
    this.busX = nearest.x + 6;
    this.busZ = nearest.z;
    this.busHeading = 0;
    this.busSpeed = 0;
    this.handbrake = true;
    this.audio.playRefuelChime();
    this.pushNotice(`Towed to ${nearest.name}. Ready to refuel!`);
    return true;
  }

  public dispatchJumpToStop(stopId: string): boolean {
    const idx = this.world.busStops.findIndex((s) => s.info.id === stopId);
    if (idx < 0) return false;
    const stop = this.world.busStops[idx].info;
    // Place bus cleanly in the roadside lane beside the stop pad
    const padX = stop.x - 4.6 * Math.cos(stop.heading);
    const padZ = stop.z + 4.6 * Math.sin(stop.heading);
    this.busX = padX + Math.sin(stop.heading) * 10;
    this.busZ = padZ + Math.cos(stop.heading) * 10;
    this.busHeading = stop.heading;
    this.busSpeed = 0;
    this.handbrake = true;
    this.destinationStopIndex = idx;
    this.servedActiveStop = false;
    this.respawnStopPassengers(idx);
    this.scheduleTimeLeftSec = 45;
    this.currentBus.updateLedSign(
      `AT: ${stop.name.toUpperCase()}`,
      this.currentCustomization.ledSignColor,
      this.maxAniso,
    );
    this.audio.playRefuelChime();
    this.pushNotice(`Dispatched to ${stop.name} (-$75 Express Dispatch).`);
    return true;
  }

  public setVoiceAnnouncements(enabled: boolean) {
    this.voiceAnnouncements = enabled;
  }

  private respawnStopPassengers(stopIndex: number) {
    const stop = this.world.busStops[stopIndex];
    if (!stop) return;
    for (const pax of stop.passengers) {
      pax.active = true;
    }
    stop.info.waitingCount = stop.passengers.length;
  }

  private advanceToNextStation(excludeStopId?: string) {
    if (this.world.busStops.length === 0) return;
    let nextIdx = (this.destinationStopIndex + 1) % this.world.busStops.length;
    if (
      excludeStopId &&
      this.world.busStops[nextIdx]?.info.id === excludeStopId &&
      this.world.busStops.length > 1
    ) {
      nextIdx = (nextIdx + 1) % this.world.busStops.length;
    }
    this.destinationStopIndex = nextIdx;
    this.servedActiveStop = false;
    this.respawnStopPassengers(nextIdx);
    const nextStop = this.world.busStops[nextIdx].info;
    const nextDist = Math.hypot(this.busX - nextStop.x, this.busZ - nextStop.z);
    this.scheduleTimeLeftSec = Math.max(35, Math.round(nextDist / 26) + 20);
    this.currentBus.updateLedSign(
      `NEXT: ${nextStop.name.toUpperCase()}`,
      this.currentCustomization.ledSignColor,
      this.maxAniso,
    );
    this.pushNotice(`Next Station: ${nextStop.name} (${Math.round(nextDist)}m)`);
    if (this.voiceAnnouncements) {
      this.audio.announceStop(nextStop.name);
    }
  }

  public setDestinationStop(stopId: string) {
    const idx = this.world.busStops.findIndex((s) => s.info.id === stopId);
    if (idx >= 0) {
      this.destinationStopIndex = idx;
      this.servedActiveStop = false;
      this.respawnStopPassengers(idx);
      const stop = this.world.busStops[idx].info;
      const dist = Math.hypot(this.busX - stop.x, this.busZ - stop.z);
      this.scheduleTimeLeftSec = Math.max(35, Math.round(dist / 26) + 20);
      this.currentBus.updateLedSign(
        `TO: ${stop.name.toUpperCase()}`,
        this.currentCustomization.ledSignColor,
        this.maxAniso,
      );
      this.pushNotice(`GPS Route set to ${stop.name} (${this.scheduleTimeLeftSec}s schedule).`);
      if (this.voiceAnnouncements) {
        this.audio.announceStop(stop.name);
      }
    }
  }

  public refuelBus(cost: number, addPercent = 100): boolean {
    if (this.fuelPercent >= 99) return false;
    this.fuelPercent = Math.min(100, this.fuelPercent + addPercent);
    this.audio.playRefuelChime();
    this.pushNotice(
      addPercent >= 99
        ? `Petrol tank topped up to 100% (-$${cost}).`
        : `Emergency petrol +${addPercent}% added (-$${cost}).`,
    );
    return true;
  }

  public repairBus(cost: number): boolean {
    if (this.hullPercent >= 99) return false;
    this.hullPercent = 100;
    this.audio.playRefuelChime();
    this.pushNotice(`Chassis & bodywork restored to 100% (-$${cost}).`);
    return true;
  }

  public toggleHandbrake() {
    this.handbrake = !this.handbrake;
    this.audio.playAirBrakeHiss();
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
  }

  public setGaragePreview(active: boolean) {
    this.garagePreviewActive = active;
  }

  public setWeather(w: WeatherType) {
    this.weather.applyWeather(
      w,
      this.scene,
      this.sunLight,
      this.hemiLight,
      this.world.roadMat,
    );
    if (w === 'night' && this.headlightMode === 'off') {
      this.headlightMode = 'low';
    }
  }

  public updateBusConfiguration(
    busId: string,
    upgrades: BusUpgrades,
    customization: BusCustomization,
  ) {
    this.currentUpgrades = { ...upgrades };
    this.currentCustomization = { ...customization };

    if (busId !== this.currentBusSpec.id) {
      this.currentBusSpec =
        BUS_CATALOG.find((b) => b.id === busId) || BUS_CATALOG[0];
      this.scene.remove(this.currentBus.root);
      this.currentBus.dispose();
      this.currentBus = buildBusModel(
        this.currentBusSpec,
        this.currentCustomization,
        this.maxAniso,
        this.isSoftwareGl,
      );
      this.currentBus.root.position.set(this.busX, 0, this.busZ);
      this.currentBus.root.rotation.y = this.busHeading;
      this.scene.add(this.currentBus.root);
      this.passengersOnBoard = Math.min(this.passengersOnBoard, this.getMaxPassengers());
    } else {
      this.currentBus.applyCustomization(this.currentCustomization, this.maxAniso);
    }
  }

  public resetBusPosition() {
    this.busX = 4.6;
    this.busZ = -85;
    this.busHeading = 0;
    this.busSpeed = 0;
    this.handbrake = false;
    this.pushNotice('Returned bus to Central Transit Depot.');
  }

  private pushNotice(msg: string) {
    this.statusNotice = msg;
    this.statusTimer = 3.2;
  }

  private getMaxPassengers(): number {
    const cabinBonus = [0, 4, 8, 14][this.currentUpgrades.cabin] || 0;
    return this.currentBusSpec.capacity + cabinBonus;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      this.elapsed += dt;

      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stepSimulation(dt: number) {
    if (this.statusTimer > 0) {
      this.statusTimer -= dt;
      if (this.statusTimer <= 0) this.statusNotice = null;
    }
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    this.speedCamCooldown = Math.max(0, this.speedCamCooldown - dt);
    this.tollCooldown = Math.max(0, this.tollCooldown - dt);
    if (!this.garagePreviewActive) {
      this.scheduleTimeLeftSec = Math.max(0, this.scheduleTimeLeftSec - dt);
    }

    // 1. Extract Upgrade Multipliers
    const engineMult = UPGRADE_CATALOG.engine.tiers[this.currentUpgrades.engine].multiplier;
    const transMult =
      UPGRADE_CATALOG.transmission.tiers[this.currentUpgrades.transmission].multiplier;
    const brakeMult = UPGRADE_CATALOG.brakes.tiers[this.currentUpgrades.brakes].multiplier;
    const suspMult =
      UPGRADE_CATALOG.suspension.tiers[this.currentUpgrades.suspension].multiplier;
    const cabinFareMult =
      UPGRADE_CATALOG.cabin.tiers[this.currentUpgrades.cabin].multiplier;

    const effectiveGrip = THREE.MathUtils.clamp(
      this.weather.gripFactor * (0.85 + suspMult * 0.15),
      0.55,
      1.15,
    );

    // 2. High-Performance Heavy Bus Physics (with Nitro Reserve, Drive Modes, Hull, Fuel & Speed Limiter)
    const damageCap = this.hullPercent < 35 ? 0.72 : 1.0;
    const fuelCap = this.fuelPercent <= 0.1 ? 0.28 : 1.0;
    const modeSpeedMult =
      this.driveMode === 'eco' ? 0.72 : this.driveMode === 'sport' ? 1.0 : 1.0;
    const modeAccelMult =
      this.driveMode === 'eco' ? 0.82 : this.driveMode === 'sport' ? 1.28 : 1.0;
    const modeFuelMult =
      this.driveMode === 'eco' ? 0.6 : this.driveMode === 'sport' ? 1.2 : 1.0;

    // Unlimited Nitro Boost (No timer / no depletion)
    this.nitroPercent = 100;

    const turboAccelMult = this.turboActive ? 1.38 : 1.0;
    const rawCapKmh =
      this.driveMode === 'eco' ? 210 : this.currentBusSpec.baseSpeedKmh;
    let maxSpeedMps =
      (rawCapKmh / 3.6) *
      damageCap *
      fuelCap;
    if (this.speedLimiterKmh > 0) {
      maxSpeedMps = Math.min(maxSpeedMps, this.speedLimiterKmh / 3.6);
    }

    const maxReverseMps = 16.0;
    const accelForce =
      18.5 *
      this.currentBusSpec.baseTorque *
      engineMult *
      transMult *
      modeAccelMult *
      turboAccelMult;
    const brakeForce = 32.0 * this.currentBusSpec.baseBraking * brakeMult * effectiveGrip;

    // Auto-close doors & raise kneeling suspension if player drives
    if (this.doorsOpen && Math.abs(this.busSpeed) > 2.6) {
      this.doorsOpen = false;
    }
    if (this.kneeling && Math.abs(this.busSpeed) > 2.2) {
      this.kneeling = false;
    }

    // Pure 100% Manual Throttle (No auto-driving)
    const effectiveThrottle = this.input.throttle;

    let targetPitch = 0;
    const canDrive = !this.doorsOpen && !this.handbrake && !this.garagePreviewActive;

    if (canDrive) {
      if (effectiveThrottle > 0.02) {
        if (this.busSpeed < -0.5) {
          this.busSpeed += brakeForce * effectiveThrottle * dt;
        } else {
          const speedRatio = Math.max(0, this.busSpeed / maxSpeedMps);
          const torqueCurve = Math.max(0.32, 1 - speedRatio * 0.62);
          this.busSpeed += accelForce * torqueCurve * effectiveThrottle * dt;
          targetPitch = -0.032 * effectiveThrottle;
        }
      }
      if (this.input.brake > 0.02) {
        if (this.busSpeed > 0.35) {
          this.busSpeed = Math.max(0, this.busSpeed - brakeForce * this.input.brake * dt);
          targetPitch = 0.038 * this.input.brake;
          // Harsh braking slightly reduces passenger comfort
          if (this.input.brake > 0.85 && this.busSpeed > 18) {
            this.comfortPercent = Math.max(25, this.comfortPercent - 3.2 * dt);
          }
        } else {
          // Reverse gear
          this.busSpeed = Math.max(
            -maxReverseMps,
            this.busSpeed - accelForce * 0.62 * this.input.brake * dt,
          );
          targetPitch = 0.015 * this.input.brake;
        }
      }
    } else if (this.handbrake || this.doorsOpen) {
      // Strong parking brake arrest
      const stopDecel = 26 * dt;
      if (Math.abs(this.busSpeed) <= stopDecel) this.busSpeed = 0;
      else this.busSpeed -= Math.sign(this.busSpeed) * stopDecel;
    }

    // Live Petrol / Battery consumption (balanced high-range tank) & L/100km metric
    const acDrain = this.climateMode === 'cool' ? 0.001 : this.climateMode === 'eco' ? 0.0004 : 0;
    const fuelDrain =
      ((0.0035 + effectiveThrottle * 0.042 + Math.abs(this.busSpeed) * 0.00095) *
        modeFuelMult +
        acDrain) *
      dt;
    this.fuelPercent = Math.max(0, this.fuelPercent - fuelDrain);

    const tankLiters = this.currentBusSpec.isElectric ? 320 : 240;
    const speedKmhForEcon = Math.abs(this.busSpeed) * 3.6;
    const instantLPer100 =
      speedKmhForEcon > 4
        ? THREE.MathUtils.clamp(
            (8.5 + effectiveThrottle * 13.5 + (speedKmhForEcon / 300) * 14) * modeFuelMult,
            5,
            38,
          )
        : 0;
    this.fuelBurnLPer100Km = THREE.MathUtils.damp(
      this.fuelBurnLPer100Km,
      instantLPer100,
      5,
      dt,
    );

    // Natural aerodynamic + rolling resistance drag
    const drag = (0.3 + 0.006 * Math.abs(this.busSpeed)) * dt;
    if (effectiveThrottle < 0.02 && this.input.brake < 0.02) {
      if (Math.abs(this.busSpeed) <= drag) this.busSpeed = 0;
      else this.busSpeed -= Math.sign(this.busSpeed) * drag;
    }
    this.busSpeed = THREE.MathUtils.clamp(this.busSpeed, -maxReverseMps, maxSpeedMps);

    // Steering & Ackermann Wheelbase Physics
    const targetSteer = this.garagePreviewActive ? 0 : this.input.steer;
    const steerSmooth = 1 - Math.exp(-9 * dt);
    this.steerNorm += (targetSteer - this.steerNorm) * steerSmooth;

    const maxSteerAngle = 0.44 * this.currentBusSpec.baseHandling;
    // Speed-sensitive steering reduction at highway speeds
    const speedSteerFactor = 1 / (1 + Math.abs(this.busSpeed) * 0.032);
    const frontWheelAngle = -this.steerNorm * maxSteerAngle * speedSteerFactor;

    if (Math.abs(this.busSpeed) > 0.06) {
      const wheelbase = this.currentBusSpec.dimensions.wheelbase;
      const angularVel =
        (this.busSpeed / wheelbase) * Math.tan(frontWheelAngle) * Math.min(1, effectiveGrip + 0.12);
      this.busHeading += angularVel * dt;
    }

    // Integrate Position
    const prevX = this.busX;
    const prevZ = this.busZ;
    const fwdX = -Math.sin(this.busHeading);
    const fwdZ = -Math.cos(this.busHeading);
    this.busX += fwdX * this.busSpeed * dt;
    this.busZ += fwdZ * this.busSpeed * dt;

    // World Boundary Clamp
    if (Math.abs(this.busX) > WORLD_HALF_EXTENT) {
      this.busX = Math.sign(this.busX) * WORLD_HALF_EXTENT;
      this.busSpeed *= -0.25;
    }
    if (Math.abs(this.busZ) > WORLD_HALF_EXTENT) {
      this.busZ = Math.sign(this.busZ) * WORLD_HALF_EXTENT;
      this.busSpeed *= -0.25;
    }

    // 3. Collision Detection (Buildings & AI Traffic)
    const busRadius = this.currentBusSpec.dimensions.width * 0.55;
    for (const c of this.world.colliders) {
      const closestX = THREE.MathUtils.clamp(this.busX, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(this.busZ, c.minZ, c.maxZ);
      const dx = this.busX - closestX;
      const dz = this.busZ - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < busRadius * busRadius) {
        const dist = Math.sqrt(distSq) || 0.01;
        const push = busRadius - dist + 0.05;
        this.busX += (dx / dist) * push;
        this.busZ += (dz / dist) * push;
        if (Math.abs(this.busSpeed) > 3 && this.collisionCooldown <= 0) {
          this.audio.playCollisionThud();
          this.collisionCooldown = 0.7;
          const rawDmg = Math.min(18, Math.round(Math.abs(this.busSpeed) * 0.75));
          const impactDmg = this.hasInsurance ? Math.max(2, Math.round(rawDmg * 0.4)) : rawDmg;
          this.hullPercent = Math.max(0, this.hullPercent - impactDmg);
          this.comfortPercent = Math.max(20, this.comfortPercent - (this.hasInsurance ? 5 : 12));
          if (!this.hasInsurance || impactDmg >= 7) {
            this.safeStreak = 0;
          }
          this.pushNotice(
            `Curb impact (-${impactDmg}% hull${this.hasInsurance ? ' · Insured' : ''}).`,
          );
        }
        this.busSpeed *= -0.28;
      }
    }

    for (const car of this.traffic.agents) {
      const dx = this.busX - car.x;
      const dz = this.busZ - car.z;
      const minSep = busRadius + car.width * 0.65;
      const dSq = dx * dx + dz * dz;
      if (dSq < minSep * minSep && dSq > 0.001) {
        const dist = Math.sqrt(dSq);
        const push = minSep - dist;
        this.busX += (dx / dist) * push * 0.65;
        this.busZ += (dz / dist) * push * 0.65;
        car.x -= (dx / dist) * push * 0.35;
        car.z -= (dz / dist) * push * 0.35;
        car.speed = 0;
        if (Math.abs(this.busSpeed) > 4 && this.collisionCooldown <= 0) {
          this.audio.playCollisionThud();
          this.collisionCooldown = 0.9;
          const rawDmg = Math.min(20, Math.round(Math.abs(this.busSpeed) * 0.85));
          const impactDmg = this.hasInsurance ? Math.max(3, Math.round(rawDmg * 0.4)) : rawDmg;
          this.hullPercent = Math.max(0, this.hullPercent - impactDmg);
          this.comfortPercent = Math.max(20, this.comfortPercent - (this.hasInsurance ? 6 : 15));
          if (!this.hasInsurance || impactDmg >= 8) {
            this.safeStreak = 0;
          }
          this.pushNotice(
            `Traffic collision (-${impactDmg}% hull${this.hasInsurance ? ' · Insured' : ''})!`,
          );
        }
        this.busSpeed *= 0.35;
      }
    }

    // Track distance traveled, Trip Odometer, & AC-assisted passenger comfort recovery
    const stepDistM = Math.hypot(this.busX - prevX, this.busZ - prevZ);
    if (stepDistM > 0.001) {
      const stepKm = stepDistM / 1000;
      this.tripKm += stepKm;
      this.callbacks.onDistanceDelta(stepKm);
      if (this.collisionCooldown <= 0 && Math.abs(this.busSpeed) > 3) {
        const comfortGain =
          this.climateMode === 'cool' ? 2.2 : this.climateMode === 'eco' ? 1.2 : 0.45;
        this.comfortPercent = Math.min(100, this.comfortPercent + comfortGain * dt);
      }
    }

    // 4. Animate Bus Body Suspension, Kneeling, Wheels, Steering Wheel, Doors, Lights & Wipers
    const rollScale = 1 / suspMult;
    this.kneelAnim = THREE.MathUtils.damp(this.kneelAnim, this.kneeling ? 1 : 0, 7, dt);
    const targetRoll =
      -this.steerNorm * (Math.abs(this.busSpeed) / 22) * 0.045 * rollScale -
      this.kneelAnim * 0.045;
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch * rollScale, 7, dt);
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 7, dt);

    this.currentBus.root.position.set(this.busX, 0, this.busZ);
    this.currentBus.root.rotation.y = this.busHeading;
    this.currentBus.bodyGroup.position.y = -this.kneelAnim * 0.22;
    this.currentBus.bodyGroup.rotation.x = this.bodyPitch;
    this.currentBus.bodyGroup.rotation.z = this.bodyRoll;

    // Steer front wheels + spin all wheels + rotate cockpit steering wheel
    for (const p of this.currentBus.frontWheelPivots) {
      p.rotation.y = frontWheelAngle;
    }
    this.wheelSpin += (this.busSpeed / this.currentBusSpec.dimensions.wheelRadius) * dt;
    for (const w of this.currentBus.allWheelMeshes) {
      w.rotation.x = -this.wheelSpin;
    }
    this.currentBus.steeringWheel.rotation.z = -this.steerNorm * 2.2;

    // Dashboard gauge needles & Top Speed Record tracker
    const speedKmh = Math.abs(this.busSpeed) * 3.6;
    const roundedKmh = Math.round(speedKmh);
    if (roundedKmh > this.topSpeedRecordKmh) {
      this.topSpeedRecordKmh = roundedKmh;
      this.callbacks.onTopSpeedRecord?.(roundedKmh);
      if (roundedKmh >= this.lastAnnouncedRecordKmh + 10) {
        this.lastAnnouncedRecordKmh = roundedKmh;
        this.pushNotice(`New Top Speed Record: ${roundedKmh} km/h!`);
      }
    }
    const speedRatio = THREE.MathUtils.clamp(speedKmh / 300, 0, 1);
    const rpmRatio =
      effectiveThrottle > 0.05
        ? THREE.MathUtils.clamp(0.22 + ((speedRatio * 3.2) % 1) * 0.72, 0.15, 0.98)
        : 0.15 + speedRatio * 0.3;
    this.currentBus.speedNeedle.rotation.z = 1.9 - speedRatio * 3.8;
    this.currentBus.rpmNeedle.rotation.z = 1.9 - rpmRatio * 3.8;

    // Speed Camera Enforcement Check (260+ km/h highway extreme limit)
    if (speedKmh > 260 && this.speedCamCooldown <= 0) {
      for (const cam of this.world.speedCameras) {
        if (Math.hypot(this.busX - cam.x, this.busZ - cam.z) < 22) {
          this.speedCamCooldown = 8.0;
          this.safeStreak = 0;
          this.comfortPercent = Math.max(25, this.comfortPercent - 8);
          this.callbacks.onFineOrCost(65);
          this.audio.playSpeedCameraClick();
          this.pushNotice(`Speed Camera Flash! ${Math.round(speedKmh)} km/h in 250 zone (-$65 fine).`);
          break;
        }
      }
    }

    // Express Toll Gate Checkhouses
    if (this.tollCooldown <= 0 && Math.abs(this.busSpeed) > 1.5) {
      for (const tg of this.world.tollGates) {
        if (Math.hypot(this.busX - tg.x, this.busZ - tg.z) < 16) {
          this.tollCooldown = 10.0;
          if (this.hasTollPass) {
            this.audio.playRefuelChime();
            this.pushNotice(`${tg.name}: Express Toll Pass Free (+15 XP)!`);
          } else {
            this.callbacks.onFineOrCost(tg.fee);
            this.audio.playFareChime();
            this.pushNotice(`${tg.name}: -$${tg.fee} Toll Paid.`);
          }
          break;
        }
      }
    }

    // Door folding animation
    this.doorAnim = THREE.MathUtils.damp(this.doorAnim, this.doorsOpen ? 1 : 0, 9, dt);
    const doorZBase = -this.currentBusSpec.dimensions.length * 0.5 + 1.85;
    const halfW = this.currentBusSpec.dimensions.width * 0.5;
    this.currentBus.doorLeftLeaf.position.z = doorZBase - 0.3 - this.doorAnim * 0.52;
    this.currentBus.doorRightLeaf.position.z = doorZBase + 0.3 + this.doorAnim * 0.52;
    this.currentBus.doorLeftLeaf.position.x = halfW - 0.05 + this.doorAnim * 0.14;
    this.currentBus.doorRightLeaf.position.x = halfW - 0.05 + this.doorAnim * 0.14;

    // Windshield wipers (Auto in Rain/Snow, Manual On/Off)
    const wipersActive =
      this.wiperMode === 'on' || (this.wiperMode === 'auto' && this.weather.isPrecipitating);
    if (wipersActive) {
      this.wiperPhase += dt * 4.4;
      const swing = Math.sin(this.wiperPhase) * 0.68;
      for (const w of this.currentBus.wipers) {
        w.rotation.z = swing;
      }
    } else {
      for (const w of this.currentBus.wipers) {
        w.rotation.z = THREE.MathUtils.damp(w.rotation.z, -0.7, 6, dt);
      }
    }

    // Headlights (3-stage Off / Low / High), Interior Lights, Brake lights, Hazards & Blinkers
    this.currentBus.headlightMat.emissiveIntensity =
      this.headlightMode === 'high' ? 3.5 : this.headlightMode === 'low' ? 2.2 : 0.15;
    for (const spot of this.currentBus.headlightSpots) {
      if (this.headlightMode === 'off') {
        spot.intensity = 0;
      } else if (this.headlightMode === 'low') {
        spot.intensity = this.weather.isNight ? 52 : 20;
        spot.distance = 75;
      } else {
        spot.intensity = this.weather.isNight ? 105 : 40;
        spot.distance = 135;
      }
    }
    this.currentBus.interiorLight.intensity = this.interiorLightsOn
      ? this.weather.isNight
        ? 2.8
        : 0.9
      : 0;
    const isBraking = this.input.brake > 0.08 || this.handbrake || Math.abs(this.busSpeed) < 0.2;
    this.currentBus.brakeLightMat.emissiveIntensity = isBraking ? 2.3 : 0.35;

    this.blinkerTimer += dt * 5.2;
    const blinkOn = Math.sin(this.blinkerTimer) > 0;
    this.currentBus.leftBlinkerMat.emissiveIntensity =
      (this.leftBlinker || this.hazardLightsOn) && blinkOn ? 2.6 : 0.08;
    this.currentBus.rightBlinkerMat.emissiveIntensity =
      (this.rightBlinker || this.hazardLightsOn) && blinkOn ? 2.6 : 0.08;

    // Update seated passenger meshes inside the bus
    for (let i = 0; i < this.currentBus.passengerMeshes.length; i++) {
      this.currentBus.passengerMeshes[i].visible = i < this.passengersOnBoard;
    }

    // 5. Update World, Traffic, Weather, and Shadow Sun Follow (preserves weather sun angle)
    const [sunOffX, sunOffY, sunOffZ] = this.weather.getSunOffset();
    this.sunLight.position.set(this.busX + sunOffX, sunOffY, this.busZ + sunOffZ);
    this.sunLight.target.position.set(this.busX, 0, this.busZ);

    const destStopInfo = this.world.busStops[this.destinationStopIndex]?.info || null;
    this.world.updateWorld(
      this.elapsed,
      this.busX,
      this.busZ,
      this.weather.isNight,
      destStopInfo,
    );
    this.traffic.update(dt, this.busX, this.busZ, this.world.getSignalState);
    this.weather.update(dt, this.busX, this.busZ, this.elapsed);

    // 6. Fuel Station & Active Single-Station Proximity + Auto-Next Station
    let nearestFuel = this.world.fuelStations[0];
    let nearestFuelDist = Infinity;
    for (const fs of this.world.fuelStations) {
      const fd = Math.hypot(this.busX - fs.x, this.busZ - fs.z);
      if (fd < nearestFuelDist) {
        nearestFuelDist = fd;
        nearestFuel = fs;
      }
    }

    const nearestStop =
      this.world.busStops[this.destinationStopIndex] || this.world.busStops[0];
    const nearestDist = Math.hypot(
      this.busX - nearestStop.info.x,
      this.busZ - nearestStop.info.z,
    );

    if (this.servedActiveStop && nearestDist > 22) {
      this.advanceToNextStation(nearestStop.info.id);
    }

    let boardingStatus: HudTelemetry['boardingStatus'] = 'none';
    if (nearestDist < 42) {
      boardingStatus = 'approaching';
    }
    if (nearestDist < 16.5 && speedKmh < 8) {
      if (!this.doorsOpen) {
        boardingStatus = 'ready';
      } else {
        boardingStatus = 'boarding';
        this.boardingTimer += dt;
        const boardInterval = this.kneeling ? 0.22 : 0.36;
        if (this.boardingTimer >= boardInterval) {
          this.boardingTimer = 0;
          let didExchange = false;

          // Alight passengers if arriving from a previous stop with passengers aboard
          if (
            this.passengersOnBoard > 0 &&
            nearestStop.info.id !== this.lastStopId
          ) {
            const dropCount = Math.max(1, Math.ceil(this.passengersOnBoard * 0.45));
            this.passengersOnBoard -= dropCount;
            const comfortBonus = this.comfortPercent >= 85 ? 1.25 : 1.0;
            const climateBonus = this.climateMode === 'cool' ? 1.1 : 1.0;
            this.safeStreak += 1;
            const streakBonus = 1 + Math.min(0.4, this.safeStreak * 0.05);
            const onTime = this.scheduleTimeLeftSec > 0;
            const scheduleMult = onTime ? 1.35 : 1.0;
            const rankMult = 1 + this.rankFareBonusPct / 100;
            const fare = Math.round(
              dropCount *
                32 *
                this.currentBusSpec.fareBonus *
                cabinFareMult *
                comfortBonus *
                climateBonus *
                streakBonus *
                scheduleMult *
                rankMult,
            );
            const xpGain = dropCount * 12 + (onTime ? 35 : 10);
            this.callbacks.onEarnFare(fare, dropCount, xpGain);
            this.callbacks.onStopCompleted(this.safeStreak, onTime);
            this.audio.playFareChime();
            this.pushNotice(
              `+$${fare} earned (${onTime ? 'On-Time +35%' : 'arrived'} · +${xpGain} XP) at ${nearestStop.info.name}.`,
            );
            didExchange = true;
            this.servedActiveStop = true;
            this.lastStopId = nearestStop.info.id;
          }

          // Board waiting passengers from the active station
          const maxPax = this.getMaxPassengers();
          const waitingPax = nearestStop.passengers.find((p) => p.active);
          if (waitingPax && this.passengersOnBoard < maxPax) {
            waitingPax.active = false;
            nearestStop.info.waitingCount = Math.max(
              0,
              nearestStop.info.waitingCount - 1,
            );
            this.passengersOnBoard += 1;
            this.servedActiveStop = true;
            this.lastStopId = nearestStop.info.id;
            const rankMult = 1 + this.rankFareBonusPct / 100;
            const ticket = Math.round(
              14 * this.currentBusSpec.fareBonus * cabinFareMult * rankMult,
            );
            this.callbacks.onEarnFare(ticket, 1, 8);
            this.audio.playFareChime();
            didExchange = true;
          }

          // Once all passengers at this station have boarded/alighted, automatically advance to next station!
          if (!didExchange && this.servedActiveStop) {
            boardingStatus = 'complete';
            this.advanceToNextStation(nearestStop.info.id);
          }
        }
      }
    } else {
      this.boardingTimer = 0.22;
    }

    // 7. Audio Engine Update
    this.audio.updateEngine(
      speedRatio,
      effectiveThrottle,
      Boolean(this.currentBusSpec.isElectric),
      this.weather.currentWeather === 'rain',
    );

    // 8. Smooth Camera Choreography (Chase, Cockpit, Cabin, Hood, Roof, Aerial, Orbit)
    const activeCamMode: CameraMode = this.garagePreviewActive
      ? 'orbit'
      : this.cameraMode;

    if (activeCamMode === 'cockpit') {
      this.currentBus.cockpitCameraAnchor.getWorldPosition(_v1);
      this.camera.position.copy(_v1);
      _v2.set(_v1.x + fwdX * 30, _v1.y - 0.8, _v1.z + fwdZ * 30);
      this.camera.lookAt(_v2);
      if (Math.abs(this.camera.fov - 72) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72, 6, dt);
        this.camera.updateProjectionMatrix();
      }
    } else if (activeCamMode === 'cabin') {
      this.currentBus.cabinCameraAnchor.getWorldPosition(_v1);
      this.camera.position.copy(_v1);
      _v2.set(_v1.x + fwdX * 26, _v1.y - 0.35, _v1.z + fwdZ * 26);
      this.camera.lookAt(_v2);
      if (Math.abs(this.camera.fov - 76) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 76, 6, dt);
        this.camera.updateProjectionMatrix();
      }
    } else if (activeCamMode === 'hood') {
      this.currentBus.hoodCameraAnchor.getWorldPosition(_v1);
      this.camera.position.copy(_v1);
      _v2.set(_v1.x + fwdX * 32, _v1.y - 0.5, _v1.z + fwdZ * 32);
      this.camera.lookAt(_v2);
      const targetFov = 64 + speedRatio * 10;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    } else if (activeCamMode === 'roof') {
      this.currentBus.roofCameraAnchor.getWorldPosition(_v1);
      this.camera.position.copy(_v1);
      _v2.set(_v1.x + fwdX * 36, _v1.y - 1.6, _v1.z + fwdZ * 36);
      this.camera.lookAt(_v2);
    } else if (activeCamMode === 'aerial') {
      _v1.set(this.busX - fwdX * 14, 42, this.busZ - fwdZ * 14);
      this.camPos.lerp(_v1, 1 - Math.exp(-6 * dt));
      _v2.set(this.busX + fwdX * 10, 0, this.busZ + fwdZ * 10);
      this.camLook.lerp(_v2, 1 - Math.exp(-8 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (activeCamMode === 'orbit') {
      this.orbitAngle += dt * 0.42;
      const dist = this.currentBusSpec.dimensions.length * 1.15 * this.cameraZoom;
      _v1.set(
        this.busX + Math.sin(this.orbitAngle) * dist,
        (this.currentBusSpec.dimensions.height * 0.95 + 1.2) * Math.min(1.3, this.cameraZoom),
        this.busZ + Math.cos(this.orbitAngle) * dist,
      );
      this.camPos.lerp(_v1, 1 - Math.exp(-6 * dt));
      _v2.set(this.busX, this.currentBusSpec.dimensions.height * 0.45, this.busZ);
      this.camLook.lerp(_v2, 1 - Math.exp(-8 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else {
      // Smooth Third-Person Chase Camera (supports mouse wheel zoom)
      const camBack = (this.currentBusSpec.dimensions.length * 0.95 + 5.8) * this.cameraZoom;
      const camUp = (this.currentBusSpec.dimensions.height + 2.2) * Math.min(1.35, Math.max(0.75, this.cameraZoom));
      _v1.set(
        this.busX - fwdX * camBack,
        camUp,
        this.busZ - fwdZ * camBack,
      );
      const smoothPos = 1 - Math.exp(-7.5 * dt);
      this.camPos.lerp(_v1, smoothPos);

      _v2.set(
        this.busX + fwdX * 8,
        this.currentBusSpec.dimensions.height * 0.55,
        this.busZ + fwdZ * 8,
      );
      this.camLook.lerp(_v2, 1 - Math.exp(-10 * dt));

      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      const targetFov = 60 + speedRatio * 9;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
        this.camera.updateProjectionMatrix();
      }
    }

    // Silence unused _v3/_q1 lint warning while keeping pre-allocated scratchpool
    _v3.set(0, 0, 0);
    _q1.identity();

    // 9. Emit Telemetry to React HUD at ~20Hz
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      const destStop = this.world.busStops[this.destinationStopIndex];
      const destDist = destStop
        ? Math.hypot(this.busX - destStop.info.x, this.busZ - destStop.info.z)
        : 0;

      // Bearing relative to bus forward direction (-180..180 deg)
      let relBearingDeg = 0;
      if (destStop) {
        const worldAngle = Math.atan2(destStop.info.x - this.busX, -(destStop.info.z - this.busZ));
        let diff = THREE.MathUtils.radToDeg(worldAngle + this.busHeading);
        while (diff > 180) diff -= 360;
        while (diff < -180) diff += 360;
        relBearingDeg = Math.round(diff);
      }

      const gear: HudTelemetry['gear'] = this.handbrake
        ? 'P'
        : this.busSpeed < -0.25
          ? 'R'
          : this.busSpeed > 0.25 || effectiveThrottle > 0.05
            ? 'D'
            : 'N';

      // Reverse Radar & Digital Rear Mirror traffic calculation
      let reverseObstacleDist: number | null = null;
      let rearTrafficCount = 0;
      const rearX = this.busX - fwdX * (this.currentBusSpec.dimensions.length * 0.5);
      const rearZ = this.busZ - fwdZ * (this.currentBusSpec.dimensions.length * 0.5);
      let minRearDist = 28;
      for (const car of this.traffic.agents) {
        const dx = car.x - rearX;
        const dz = car.z - rearZ;
        const proj = dx * -fwdX + dz * -fwdZ;
        const side = Math.abs(-dx * -fwdZ + dz * -fwdX);
        if (proj > 0 && proj < 35 && side < 6.0) {
          rearTrafficCount += 1;
        }
        if (proj > 0 && proj < minRearDist && side < 3.2) {
          minRearDist = proj;
        }
      }
      if (gear === 'R' || this.input.brake > 0.2) {
        for (const c of this.world.colliders) {
          const cx = THREE.MathUtils.clamp(rearX, c.minX, c.maxX);
          const cz = THREE.MathUtils.clamp(rearZ, c.minZ, c.maxZ);
          const d = Math.hypot(rearX - cx, rearZ - cz);
          if (d < minRearDist) minRearDist = d;
        }
        if (minRearDist < 24) {
          reverseObstacleDist = Math.round(minRearDist * 10) / 10;
        }
      }

      this.callbacks.onTelemetry({
        speedKmh: Math.round(speedKmh),
        rpmRatio,
        gear,
        steeringAngle: this.steerNorm,
        doorsOpen: this.doorsOpen,
        headlightsOn: this.headlightMode !== 'off',
        headlightMode: this.headlightMode,
        climateMode: this.climateMode,
        interiorLightsOn: this.interiorLightsOn,
        leftBlinker: this.leftBlinker,
        rightBlinker: this.rightBlinker,
        hazardLightsOn: this.hazardLightsOn,
        handbrake: this.handbrake,
        kneeling: this.kneeling,
        turboActive: this.turboActive,
        nitroPercent: Math.round(this.nitroPercent),
        driveMode: this.driveMode,
        wiperMode: this.wiperMode,
        speedLimiterKmh: this.speedLimiterKmh,
        fuelPercent: Math.round(this.fuelPercent),
        fuelPercentExact: Math.round(this.fuelPercent * 10) / 10,
        fuelBurnLPer100Km: Math.round(this.fuelBurnLPer100Km * 10) / 10,
        tankCapacityLiters: tankLiters,
        hullPercent: Math.round(this.hullPercent),
        comfortPercent: Math.round(this.comfortPercent),
        safeStreak: this.safeStreak,
        tripKm: Math.round(this.tripKm * 100) / 100,
        reverseObstacleDist,
        rearTrafficCount,
        scheduleTimeLeftSec: Math.round(this.scheduleTimeLeftSec),
        scheduleOnTime: this.scheduleTimeLeftSec > 0,
        passengersOnBoard: this.passengersOnBoard,
        maxPassengers: this.getMaxPassengers(),
        busX: this.busX,
        busZ: this.busZ,
        busHeading: this.busHeading,
        nearestStop: nearestStop.info,
        nearestStopDist: Math.round(nearestDist),
        nearestFuelStation: nearestFuel,
        nearestFuelDist: Math.round(nearestFuelDist),
        destinationStopId: destStop ? destStop.info.id : '',
        nextDestinationStop: destStop ? destStop.info : null,
        nextDestinationDist: Math.round(destDist),
        nextDestinationBearingDeg: relBearingDeg,
        boardingStatus,
        statusNotice: this.statusNotice,
        minimapTraffic: this.traffic.getMinimapTraffic(),
        stops: this.world.busStops.map((s) => ({ ...s.info })),
        fuelStations: this.world.fuelStations,
      });
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.container.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.currentBus.dispose();
    this.world.dispose();
    this.traffic.dispose();
    this.weather.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
