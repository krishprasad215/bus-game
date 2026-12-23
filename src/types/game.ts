export type WeatherType =
  | 'clear'
  | 'sunset'
  | 'rain'
  | 'fog'
  | 'snow'
  | 'night';

export type CameraMode =
  | 'chase'
  | 'cockpit'
  | 'cabin'
  | 'hood'
  | 'roof'
  | 'aerial'
  | 'orbit';

export type LiveryPattern = 'solid' | 'stripe' | 'chevron' | 'two-tone';

export type WheelStyle = 'steel' | 'alloy' | 'chrome' | 'sport';

export type UpgradeCategory =
  | 'engine'
  | 'transmission'
  | 'brakes'
  | 'suspension'
  | 'cabin';

export type SpeedLimitMode = 0 | 200 | 400 | 500 | 600;

export type DriveMode = 'eco' | 'normal' | 'sport';

export type WiperMode = 'auto' | 'on' | 'off';

export type HeadlightMode = 'off' | 'low' | 'high';

export type ClimateMode = 'cool' | 'eco' | 'off';

export type HornTone = 'air' | 'chime';

export interface RankDef {
  level: number;
  title: string;
  minXp: number;
  fareBonusPct: number;
}

export interface BusDimensions {
  width: number;
  height: number;
  length: number;
  wheelbase: number;
  wheelRadius: number;
  isDoubleDecker?: boolean;
  isArticulatedStyle?: boolean;
}

export interface BusSpec {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  baseSpeedKmh: number;
  baseTorque: number;
  baseBraking: number;
  baseHandling: number;
  massKg: number;
  capacity: number;
  fareBonus: number;
  defaultPrimary: string;
  defaultAccent: string;
  defaultInterior: string;
  dimensions: BusDimensions;
  isElectric?: boolean;
}

export interface UpgradeTier {
  level: number;
  name: string;
  detail: string;
  cost: number;
  multiplier: number;
}

export interface BusCustomization {
  primaryColor: string;
  accentColor: string;
  interiorColor: string;
  livery: LiveryPattern;
  wheelStyle: WheelStyle;
  ledSignText: string;
  ledSignColor: string;
}

export interface BusUpgrades {
  engine: number;
  transmission: number;
  brakes: number;
  suspension: number;
  cabin: number;
}

export interface BusStopInfo {
  id: string;
  name: string;
  district: string;
  x: number;
  z: number;
  heading: number;
  waitingCount: number;
}

export interface FuelStationInfo {
  id: string;
  name: string;
  x: number;
  z: number;
}

export interface MinimapVehicle {
  x: number;
  z: number;
  heading: number;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  target: number;
  metric: 'passengers' | 'distance' | 'stops' | 'buses' | 'streak';
  rewardCash: number;
}

export interface MoneyTransferRecord {
  id: string;
  direction: 'deposit' | 'withdraw' | 'send' | 'receive';
  counterparty: string;
  amount: number;
  note: string;
  timestamp: number;
}

export interface HudTelemetry {
  speedKmh: number;
  rpmRatio: number;
  gear: 'D' | 'N' | 'R' | 'P';
  steeringAngle: number;
  doorsOpen: boolean;
  headlightsOn: boolean;
  headlightMode: HeadlightMode;
  interiorLightsOn: boolean;
  leftBlinker: boolean;
  rightBlinker: boolean;
  hazardLightsOn: boolean;
  handbrake: boolean;
  kneeling: boolean;
  turboActive: boolean;
  nitroPercent: number;
  driveMode: DriveMode;
  wiperMode: WiperMode;
  climateMode: ClimateMode;
  speedLimiterKmh: SpeedLimitMode;
  fuelPercent: number;
  fuelPercentExact: number;
  fuelBurnLPer100Km: number;
  tankCapacityLiters: number;
  hullPercent: number;
  comfortPercent: number;
  safeStreak: number;
  tripKm: number;
  reverseObstacleDist: number | null;
  rearTrafficCount: number;
  scheduleTimeLeftSec: number;
  scheduleOnTime: boolean;
  passengersOnBoard: number;
  maxPassengers: number;
  destinationStopId: string;
  busX: number;
  busZ: number;
  busHeading: number;
  nearestStop: BusStopInfo | null;
  nearestStopDist: number;
  nearestFuelStation: FuelStationInfo | null;
  nearestFuelDist: number;
  nextDestinationStop: BusStopInfo | null;
  nextDestinationDist: number;
  nextDestinationBearingDeg: number;
  boardingStatus: 'none' | 'approaching' | 'ready' | 'boarding' | 'complete';
  statusNotice: string | null;
  minimapTraffic: MinimapVehicle[];
  stops: BusStopInfo[];
  fuelStations: FuelStationInfo[];
}

export interface CareerState {
  cash: number;
  bankBalance: number;
  transfers: MoneyTransferRecord[];
  xp: number;
  totalFaresEarned: number;
  totalExpensesPaid: number;
  totalPassengersServed: number;
  totalStopsCompleted: number;
  onTimeArrivals: number;
  distanceKm: number;
  topSpeedRecordKmh: number;
  bestStreak: number;
  hasTollPass: boolean;
  hasInsurance: boolean;
  lastInterestClaimAt: number;
  claimedMissionIds: string[];
  ownedBusIds: string[];
  activeBusId: string;
  upgradesByBus: Record<string, BusUpgrades>;
  customizationByBus: Record<string, BusCustomization>;
  savedFuelPercent: number;
  savedHullPercent: number;
  savedComfortPercent?: number;
  savedPassengersOnBoard?: number;
  savedDestinationStopId?: string;
  savedDriveMode?: DriveMode;
  savedWiperMode?: WiperMode;
  savedHeadlightMode?: HeadlightMode;
  savedClimateMode?: ClimateMode;
  savedSpeedLimiterKmh?: SpeedLimitMode;
  savedInteriorLightsOn?: boolean;
  savedHornTone?: HornTone;
  savedRadioOn?: boolean;
  savedBusPos?: {
    x: number;
    z: number;
    heading: number;
  };
  savedWeather?: WeatherType;
  savedMuted?: boolean;
  savedVoiceEnabled?: boolean;
  savedCameraMode?: CameraMode;
  savedRearMirrorOpen?: boolean;
  lastSavedAt?: number;
}

export interface ControlInputState {
  steer: number;
  throttle: number;
  brake: number;
}
