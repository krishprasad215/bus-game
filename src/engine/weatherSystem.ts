import * as THREE from 'three';
import { WeatherType } from '../types/game';

interface WeatherPreset {
  skyHex: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  gripFactor: number;
  roadRoughness: number;
  isNight: boolean;
  precipType: 'none' | 'rain' | 'snow';
}

const PRESETS: Record<WeatherType, WeatherPreset> = {
  clear: {
    skyHex: 0x87bce8,
    fogDensity: 0.00065,
    sunColor: 0xfff5e4,
    sunIntensity: 2.1,
    sunPos: [140, 220, 110],
    hemiSky: 0x93c5fd,
    hemiGround: 0x475569,
    hemiIntensity: 0.85,
    gripFactor: 1.0,
    roadRoughness: 0.72,
    isNight: false,
    precipType: 'none',
  },
  sunset: {
    skyHex: 0xd97757,
    fogDensity: 0.00085,
    sunColor: 0xfb923c,
    sunIntensity: 1.9,
    sunPos: [-220, 65, 160],
    hemiSky: 0xfdba74,
    hemiGround: 0x334155,
    hemiIntensity: 0.75,
    gripFactor: 0.98,
    roadRoughness: 0.68,
    isNight: false,
    precipType: 'none',
  },
  rain: {
    skyHex: 0x475569,
    fogDensity: 0.0028,
    sunColor: 0xcbd5e1,
    sunIntensity: 1.0,
    sunPos: [80, 180, 80],
    hemiSky: 0x94a3b8,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.72,
    gripFactor: 0.74,
    roadRoughness: 0.22, // Slick glossy wet asphalt!
    isNight: false,
    precipType: 'rain',
  },
  fog: {
    skyHex: 0x94a3b8,
    fogDensity: 0.0072,
    sunColor: 0xe2e8f0,
    sunIntensity: 0.95,
    sunPos: [90, 140, 90],
    hemiSky: 0xcbd5e1,
    hemiGround: 0x475569,
    hemiIntensity: 0.8,
    gripFactor: 0.88,
    roadRoughness: 0.58,
    isNight: false,
    precipType: 'none',
  },
  snow: {
    skyHex: 0xbcd0e4,
    fogDensity: 0.0036,
    sunColor: 0xf1f5f9,
    sunIntensity: 1.35,
    sunPos: [100, 170, 90],
    hemiSky: 0xe2e8f0,
    hemiGround: 0x64748b,
    hemiIntensity: 0.95,
    gripFactor: 0.62,
    roadRoughness: 0.4,
    isNight: false,
    precipType: 'snow',
  },
  night: {
    skyHex: 0x090f1e,
    fogDensity: 0.0022,
    sunColor: 0x93c5fd,
    sunIntensity: 0.55,
    sunPos: [-90, 190, -100],
    hemiSky: 0x1e293b,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.55,
    gripFactor: 0.92,
    roadRoughness: 0.62,
    isNight: true,
    precipType: 'none',
  },
};

export class WeatherSystem {
  public currentWeather: WeatherType = 'clear';
  public gripFactor = 1.0;
  public isNight = false;
  public isPrecipitating = false;
  private sunOffset: [number, number, number] = [140, 220, 110];

  private precipPoints: THREE.Points;
  private precipGeo: THREE.BufferGeometry;
  private precipMat: THREE.PointsMaterial;
  private precipCount = 2000;
  private precipBox = 72;

  constructor(scene: THREE.Scene) {
    this.precipGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(this.precipCount * 3);
    for (let i = 0; i < this.precipCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * this.precipBox;
      positions[i * 3 + 1] = Math.random() * 28;
      positions[i * 3 + 2] = (Math.random() - 0.5) * this.precipBox;
    }
    this.precipGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this.precipMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.22,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });

    this.precipPoints = new THREE.Points(this.precipGeo, this.precipMat);
    this.precipPoints.visible = false;
    this.precipPoints.frustumCulled = false;
    scene.add(this.precipPoints);
  }

  public applyWeather(
    weather: WeatherType,
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    roadMat: THREE.MeshStandardMaterial,
  ) {
    this.currentWeather = weather;
    const p = PRESETS[weather];
    this.gripFactor = p.gripFactor;
    this.isNight = p.isNight;
    this.isPrecipitating = p.precipType !== 'none';
    this.sunOffset = [...p.sunPos];

    scene.background = new THREE.Color(p.skyHex);
    scene.fog = new THREE.FogExp2(p.skyHex, p.fogDensity);

    sunLight.color.setHex(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);

    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;

    roadMat.roughness = p.roadRoughness;
    roadMat.metalness = weather === 'rain' ? 0.35 : 0.08;

    if (p.precipType === 'rain') {
      this.precipPoints.visible = true;
      this.precipMat.color.setHex(0xbae6fd);
      this.precipMat.size = 0.22;
      this.precipMat.opacity = 0.65;
    } else if (p.precipType === 'snow') {
      this.precipPoints.visible = true;
      this.precipMat.color.setHex(0xf8fafc);
      this.precipMat.size = 0.34;
      this.precipMat.opacity = 0.85;
    } else {
      this.precipPoints.visible = false;
    }
  }

  public update(dt: number, centerX: number, centerZ: number, timeSec: number) {
    if (!this.precipPoints.visible) return;

    this.precipPoints.position.set(centerX, 0, centerZ);
    const posAttr = this.precipGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const isRain = this.currentWeather === 'rain';
    const fallSpeed = isRain ? 34 : 5.5;
    const windDrift = isRain ? 2.5 : Math.sin(timeSec * 1.3) * 2.2;

    for (let i = 0; i < this.precipCount; i++) {
      const idx = i * 3;
      arr[idx + 1] -= fallSpeed * dt;
      arr[idx] += windDrift * dt;
      if (arr[idx + 1] < 0) {
        arr[idx + 1] = 28;
        arr[idx] = (Math.random() - 0.5) * this.precipBox;
        arr[idx + 2] = (Math.random() - 0.5) * this.precipBox;
      }
    }
    posAttr.needsUpdate = true;
  }

  public getSunOffset(): [number, number, number] {
    return this.sunOffset;
  }

  public dispose() {
    this.precipGeo.dispose();
    this.precipMat.dispose();
  }
}
