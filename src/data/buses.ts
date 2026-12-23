import {
  BusCustomization,
  BusSpec,
  BusUpgrades,
  CareerState,
  LiveryPattern,
  MissionDef,
  RankDef,
  UpgradeCategory,
  UpgradeTier,
  WeatherType,
  WheelStyle,
} from '../types/game';

export const BUS_CATALOG: BusSpec[] = [
  {
    id: 'metro-sprinter',
    name: 'Metro Sprinter 35',
    category: 'Urban Transit',
    description:
      'Nimble low-floor city transit coach starting at 300 km/h base speed with quick acceleration and agile cornering.',
    price: 0,
    baseSpeedKmh: 300,
    baseTorque: 2.10,
    baseBraking: 1.85,
    baseHandling: 1.30,
    massKg: 10800,
    capacity: 26,
    fareBonus: 1.0,
    defaultPrimary: '#1d4ed8',
    defaultAccent: '#f59e0b',
    defaultInterior: '#334155',
    dimensions: {
      width: 2.55,
      height: 3.15,
      length: 10.6,
      wheelbase: 5.8,
      wheelRadius: 0.52,
    },
  },
  {
    id: 'volt-transit',
    name: 'VoltTransit E-Aero',
    category: 'Electric Rapid',
    description:
      'Zero-emission electric rapid bus reaching up to 400 km/h top speed with instant electric motor torque and regenerative braking.',
    price: 4200,
    baseSpeedKmh: 400,
    baseTorque: 2.65,
    baseBraking: 2.00,
    baseHandling: 1.25,
    massKg: 12900,
    capacity: 34,
    fareBonus: 1.25,
    defaultPrimary: '#0f766e',
    defaultAccent: '#38bdf8',
    defaultInterior: '#1e293b',
    isElectric: true,
    dimensions: {
      width: 2.6,
      height: 3.2,
      length: 12.2,
      wheelbase: 6.7,
      wheelRadius: 0.54,
      isArticulatedStyle: true,
    },
  },
  {
    id: 'euroliner-gt',
    name: 'EuroLiner GT Coach',
    category: 'Intercity Highway',
    description:
      'High-speed highway touring cruiser built for blistering straight-line top speeds up to 500 km/h and plush long-distance comfort.',
    price: 9800,
    baseSpeedKmh: 500,
    baseTorque: 3.00,
    baseBraking: 2.20,
    baseHandling: 1.15,
    massKg: 15600,
    capacity: 44,
    fareBonus: 1.5,
    defaultPrimary: '#b91c1c',
    defaultAccent: '#fbbf24',
    defaultInterior: '#475569',
    dimensions: {
      width: 2.65,
      height: 3.65,
      length: 13.4,
      wheelbase: 7.4,
      wheelRadius: 0.56,
    },
  },
  {
    id: 'apex-double',
    name: 'Apex Grand Double-Decker',
    category: 'Flagship Double-Decker',
    description:
      'Towering multi-passenger metropolis flagship capable of an incredible 600 km/h top speed with massive ticket payouts.',
    price: 18500,
    baseSpeedKmh: 600,
    baseTorque: 3.50,
    baseBraking: 2.50,
    baseHandling: 1.05,
    massKg: 19400,
    capacity: 68,
    fareBonus: 1.9,
    defaultPrimary: '#991b1b',
    defaultAccent: '#f8fafc',
    defaultInterior: '#3f3f46',
    dimensions: {
      width: 2.65,
      height: 4.55,
      length: 12.8,
      wheelbase: 6.9,
      wheelRadius: 0.56,
      isDoubleDecker: true,
    },
  },
];

export const UPGRADE_CATALOG: Record<
  UpgradeCategory,
  { label: string; description: string; tiers: UpgradeTier[] }
> = {
  engine: {
    label: 'Engine & Turbocharger',
    description: 'Boosts top speed and hill-climbing horsepower.',
    tiers: [
      { level: 0, name: 'Stock Inline-6', detail: 'Factory output', cost: 0, multiplier: 1.0 },
      { level: 1, name: 'Stage 1 ECU Tune', detail: '+18% top speed', cost: 650, multiplier: 1.18 },
      { level: 2, name: 'Twin-Scroll Turbo', detail: '+36% top speed', cost: 1450, multiplier: 1.36 },
      { level: 3, name: 'Apex V8 Supercharged', detail: '+55% top speed', cost: 2900, multiplier: 1.55 },
    ],
  },
  transmission: {
    label: 'Gearbox & Drivetrain',
    description: 'Improves launch acceleration and throttle response.',
    tiers: [
      { level: 0, name: 'Standard 6-Speed', detail: 'Baseline launch', cost: 0, multiplier: 1.0 },
      { level: 1, name: 'Short-Ratio Fleet', detail: '+22% torque', cost: 550, multiplier: 1.22 },
      { level: 2, name: 'Dual-Clutch Transit', detail: '+42% torque', cost: 1300, multiplier: 1.42 },
      { level: 3, name: 'Pro Electro-Hydraulic', detail: '+65% torque', cost: 2600, multiplier: 1.65 },
    ],
  },
  brakes: {
    label: 'Air & Carbon Brakes',
    description: 'Shortens stopping distance even on slick roads.',
    tiers: [
      { level: 0, name: 'Factory Drum Air', detail: 'Standard stopping', cost: 0, multiplier: 1.0 },
      { level: 1, name: 'Ventilated Discs', detail: '+18% brake force', cost: 480, multiplier: 1.18 },
      { level: 2, name: 'ABS Heavy Calipers', detail: '+36% brake force', cost: 1100, multiplier: 1.36 },
      { level: 3, name: 'Carbon-Ceramic Pro', detail: '+58% brake force', cost: 2200, multiplier: 1.58 },
    ],
  },
  suspension: {
    label: 'Tires & Air Suspension',
    description: 'Sharper steering, higher rain/snow grip, less body roll.',
    tiers: [
      { level: 0, name: 'City All-Season', detail: 'Standard grip', cost: 0, multiplier: 1.0 },
      { level: 1, name: 'Hydro-Groove Radials', detail: '+16% wet/corner grip', cost: 520, multiplier: 1.16 },
      { level: 2, name: 'Active Pneumatic Ride', detail: '+32% grip & stability', cost: 1250, multiplier: 1.32 },
      { level: 3, name: 'Track-Spec Bus Chassis', detail: '+50% grip & zero roll', cost: 2450, multiplier: 1.5 },
    ],
  },
  cabin: {
    label: 'Cabin Comfort & Fare Gear',
    description: 'Increases passenger capacity and ticket fare tips.',
    tiers: [
      { level: 0, name: 'Standard Vinyl Seats', detail: 'Base fare rate', cost: 0, multiplier: 1.0 },
      { level: 1, name: 'Wi-Fi & USB Ports', detail: '+20% fares, +4 seats', cost: 600, multiplier: 1.2 },
      { level: 2, name: 'Plush Recliner Cabin', detail: '+45% fares, +8 seats', cost: 1400, multiplier: 1.45 },
      { level: 3, name: 'First-Class Panorama', detail: '+75% fares, +14 seats', cost: 2800, multiplier: 1.75 },
    ],
  },
};

export const PAINT_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Metro Cobalt', hex: '#1d4ed8' },
  { name: 'Crimson Express', hex: '#b91c1c' },
  { name: 'Emerald Transit', hex: '#047857' },
  { name: 'Amber Gold', hex: '#d97706' },
  { name: 'Obsidian Stealth', hex: '#1e293b' },
  { name: 'Glacier White', hex: '#e2e8f0' },
  { name: 'Teal Electric', hex: '#0f766e' },
  { name: 'Royal Plum', hex: '#6d28d9' },
  { name: 'Copper Bronze', hex: '#9a3412' },
  { name: 'Sky Cyan', hex: '#0284c7' },
];

export const ACCENT_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Signal Amber', hex: '#f59e0b' },
  { name: 'Arctic White', hex: '#f8fafc' },
  { name: 'Electric Cyan', hex: '#38bdf8' },
  { name: 'Safety Lime', hex: '#84cc16' },
  { name: 'Racing Red', hex: '#ef4444' },
  { name: 'Carbon Black', hex: '#0f172a' },
];

export const LIVERY_OPTIONS: { id: LiveryPattern; label: string }[] = [
  { id: 'solid', label: 'Clean Gloss' },
  { id: 'stripe', label: 'Racing Stripe' },
  { id: 'chevron', label: 'Transit Chevron' },
  { id: 'two-tone', label: 'Executive Two-Tone' },
];

export const WHEEL_STYLE_OPTIONS: { id: WheelStyle; label: string; cost: number }[] = [
  { id: 'steel', label: 'Heavy Steel', cost: 0 },
  { id: 'alloy', label: 'Brushed Alloy', cost: 350 },
  { id: 'chrome', label: 'Mirror Chrome', cost: 700 },
  { id: 'sport', label: 'Obsidian Sport', cost: 950 },
];

export const WEATHER_OPTIONS: { id: WeatherType; label: string; gripLabel: string }[] = [
  { id: 'clear', label: 'Sunny Day', gripLabel: '100% Grip' },
  { id: 'sunset', label: 'Golden Dusk', gripLabel: '98% Grip' },
  { id: 'rain', label: 'Heavy Rain', gripLabel: '74% Grip' },
  { id: 'fog', label: 'Dense Fog', gripLabel: '88% Grip' },
  { id: 'snow', label: 'Winter Snow', gripLabel: '62% Grip' },
  { id: 'night', label: 'Night Shift', gripLabel: '92% Grip' },
];

export function createDefaultUpgrades(): BusUpgrades {
  return {
    engine: 0,
    transmission: 0,
    brakes: 0,
    suspension: 0,
    cabin: 0,
  };
}

export function createDefaultCustomization(bus: BusSpec): BusCustomization {
  return {
    primaryColor: bus.defaultPrimary,
    accentColor: bus.defaultAccent,
    interiorColor: bus.defaultInterior,
    livery: 'stripe',
    wheelStyle: 'alloy',
    ledSignText: 'EXPRESS 101 · DOWNTOWN',
    ledSignColor: '#f59e0b',
  };
}

export const MISSIONS_CATALOG: MissionDef[] = [
  {
    id: 'first-riders',
    title: 'Morning Commute',
    description: 'Board and serve 10 passengers across city stops.',
    target: 10,
    metric: 'passengers',
    rewardCash: 450,
  },
  {
    id: 'city-navigator',
    title: 'Route Veteran',
    description: 'Complete 6 passenger stop exchanges.',
    target: 6,
    metric: 'stops',
    rewardCash: 750,
  },
  {
    id: 'road-warrior',
    title: 'Highway Endurance',
    description: 'Drive 5.0 km across the metropolis.',
    target: 5,
    metric: 'distance',
    rewardCash: 900,
  },
  {
    id: 'safe-hands',
    title: 'Smooth Operator',
    description: 'Reach a 5-stop safe driving streak without crashes.',
    target: 5,
    metric: 'streak',
    rewardCash: 1200,
  },
  {
    id: 'fleet-expansion',
    title: 'Fleet Expansion',
    description: 'Own at least 2 buses in your transit fleet.',
    target: 2,
    metric: 'buses',
    rewardCash: 1600,
  },
  {
    id: 'metro-legend',
    title: 'Metropolis Express',
    description: 'Serve 60 total passengers across the city.',
    target: 60,
    metric: 'passengers',
    rewardCash: 2500,
  },
  {
    id: 'night-owl',
    title: 'Night Shift Master',
    description: 'Complete 10 passenger exchanges while driving.',
    target: 10,
    metric: 'stops',
    rewardCash: 1800,
  },
  {
    id: 'speed-demon',
    title: 'Hyper Velocity',
    description: 'Break the 350 km/h top speed milestone.',
    target: 350,
    metric: 'streak', // uses custom metric fallback or reward
    rewardCash: 2200,
  },
  {
    id: 'marathon-driver',
    title: 'Metropolis Marathon',
    description: 'Accumulate 25.0 km of total driving distance.',
    target: 25,
    metric: 'distance',
    rewardCash: 3500,
  },
  {
    id: 'fleet-monarch',
    title: 'Full Fleet Monopoly',
    description: 'Own all 4 luxury transit buses in the catalog.',
    target: 4,
    metric: 'buses',
    rewardCash: 5000,
  },
  {
    id: 'express-captain',
    title: 'Express Captain',
    description: 'Serve 120 total passengers across your transit network.',
    target: 120,
    metric: 'passengers',
    rewardCash: 4200,
  },
  {
    id: 'perfect-streak',
    title: 'Unstoppable Streak',
    description: 'Maintain a 15-stop safe driving streak without accidents.',
    target: 15,
    metric: 'streak',
    rewardCash: 3800,
  },
  {
    id: 'centurion-stops',
    title: 'Centurion Stops',
    description: 'Complete 50 passenger stop exchanges.',
    target: 50,
    metric: 'stops',
    rewardCash: 4500,
  },
  {
    id: 'hyper-distance',
    title: 'Trans-Metropolitan',
    description: 'Drive 50.0 km across city and highway roads.',
    target: 50,
    metric: 'distance',
    rewardCash: 6000,
  },
  {
    id: 'grand-fleet',
    title: 'Transit Tycoon',
    description: 'Amass over $25,000 in career bank and cash wealth.',
    target: 25,
    metric: 'stops',
    rewardCash: 7500,
  },
  {
    id: 'ultimate-legend',
    title: 'Supreme Transit Legend',
    description: 'Serve 250 total passengers across all bus routes.',
    target: 250,
    metric: 'passengers',
    rewardCash: 10000,
  },
];

export const DRIVER_RANKS: RankDef[] = [
  { level: 1, title: 'Rookie Driver', minXp: 0, fareBonusPct: 0 },
  { level: 2, title: 'City Operator', minXp: 250, fareBonusPct: 8 },
  { level: 3, title: 'Senior Captain', minXp: 700, fareBonusPct: 16 },
  { level: 4, title: 'Express Master', minXp: 1500, fareBonusPct: 26 },
  { level: 5, title: 'Metropolis Legend', minXp: 3000, fareBonusPct: 40 },
];

export function getDriverRank(xp: number): {
  current: RankDef;
  next: RankDef | null;
  progressPct: number;
} {
  let current = DRIVER_RANKS[0];
  for (const r of DRIVER_RANKS) {
    if (xp >= r.minXp) current = r;
  }
  const idx = DRIVER_RANKS.indexOf(current);
  const next = idx < DRIVER_RANKS.length - 1 ? DRIVER_RANKS[idx + 1] : null;
  const progressPct = next
    ? Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
    : 100;
  return { current, next, progressPct };
}

export function createInitialCareerState(): CareerState {
  const upgradesByBus: Record<string, BusUpgrades> = {};
  const customizationByBus: Record<string, BusCustomization> = {};
  for (const bus of BUS_CATALOG) {
    upgradesByBus[bus.id] = createDefaultUpgrades();
    customizationByBus[bus.id] = createDefaultCustomization(bus);
  }
  return {
    cash: 1500,
    bankBalance: 2500,
    transfers: [],
    xp: 0,
    totalFaresEarned: 0,
    totalExpensesPaid: 0,
    totalPassengersServed: 0,
    totalStopsCompleted: 0,
    onTimeArrivals: 0,
    distanceKm: 0,
    topSpeedRecordKmh: 0,
    bestStreak: 0,
    hasTollPass: false,
    hasInsurance: false,
    lastInterestClaimAt: Date.now(),
    claimedMissionIds: [],
    ownedBusIds: ['metro-sprinter'],
    activeBusId: 'metro-sprinter',
    upgradesByBus,
    customizationByBus,
    savedFuelPercent: 100,
    savedHullPercent: 100,
    savedComfortPercent: 96,
    savedPassengersOnBoard: 0,
    savedDriveMode: 'normal',
    savedWiperMode: 'auto',
    savedHeadlightMode: 'off',
    savedClimateMode: 'cool',
    savedSpeedLimiterKmh: 0,
    savedInteriorLightsOn: true,
    savedHornTone: 'air',
    savedRadioOn: false,
    savedWeather: 'clear',
    savedMuted: false,
    savedVoiceEnabled: true,
    savedCameraMode: 'chase',
    savedRearMirrorOpen: false,
    lastSavedAt: Date.now(),
  };
}
