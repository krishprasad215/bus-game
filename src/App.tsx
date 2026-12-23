import { useCallback, useEffect, useRef, useState } from 'react';
import { GarageShopModal } from './components/GarageShopModal';
import { HUD } from './components/HUD';
import { MoneyTransferModal, TransferActionMode } from './components/MoneyTransferModal';
import { WorldMapModal } from './components/WorldMapModal';
import {
  BUS_CATALOG,
  createDefaultCustomization,
  createDefaultUpgrades,
  createInitialCareerState,
  getDriverRank,
  UPGRADE_CATALOG,
} from './data/buses';
import { BusSimEngine } from './engine/BusSimEngine';
import {
  BusCustomization,
  CameraMode,
  CareerState,
  ClimateMode,
  ControlInputState,
  DriveMode,
  HeadlightMode,
  HornTone,
  HudTelemetry,
  MoneyTransferRecord,
  SpeedLimitMode,
  UpgradeCategory,
  WeatherType,
  WiperMode,
} from './types/game';
import { BusAudioEngine } from './utils/audio';

const STORAGE_KEY = 'metrotransit_3d_career_v1';

function loadCareerState(): CareerState {
  const fallback = createInitialCareerState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CareerState>;
    const validLimiters: SpeedLimitMode[] = [0, 200, 400, 500, 600];
    return {
      ...fallback,
      ...parsed,
      savedSpeedLimiterKmh: validLimiters.includes(parsed.savedSpeedLimiterKmh as SpeedLimitMode)
        ? (parsed.savedSpeedLimiterKmh as SpeedLimitMode)
        : 0,
      bankBalance:
        typeof parsed.bankBalance === 'number'
          ? parsed.bankBalance
          : fallback.bankBalance,
      transfers: Array.isArray(parsed.transfers) ? parsed.transfers : [],
      savedFuelPercent:
        typeof parsed.savedFuelPercent === 'number'
          ? parsed.savedFuelPercent
          : fallback.savedFuelPercent,
      savedHullPercent:
        typeof parsed.savedHullPercent === 'number'
          ? parsed.savedHullPercent
          : fallback.savedHullPercent,
      claimedMissionIds: Array.isArray(parsed.claimedMissionIds)
        ? parsed.claimedMissionIds
        : [],
      ownedBusIds:
        Array.isArray(parsed.ownedBusIds) && parsed.ownedBusIds.length > 0
          ? parsed.ownedBusIds
          : fallback.ownedBusIds,
      upgradesByBus: {
        ...fallback.upgradesByBus,
        ...(parsed.upgradesByBus || {}),
      },
      customizationByBus: {
        ...fallback.customizationByBus,
        ...(parsed.customizationByBus || {}),
      },
    };
  } catch {
    return fallback;
  }
}

const INITIAL_TELEMETRY: HudTelemetry = {
  speedKmh: 0,
  rpmRatio: 0.15,
  gear: 'N',
  steeringAngle: 0,
  doorsOpen: false,
  headlightsOn: false,
  headlightMode: 'off',
  climateMode: 'cool',
  interiorLightsOn: true,
  leftBlinker: false,
  rightBlinker: false,
  hazardLightsOn: false,
  handbrake: false,
  kneeling: false,
  turboActive: true,
  nitroPercent: 100,
  driveMode: 'normal',
  wiperMode: 'auto',
  speedLimiterKmh: 0,
  fuelPercent: 100,
  fuelPercentExact: 100,
  fuelBurnLPer100Km: 0,
  tankCapacityLiters: 240,
  hullPercent: 100,
  comfortPercent: 96,
  safeStreak: 0,
  tripKm: 0,
  reverseObstacleDist: null,
  rearTrafficCount: 0,
  scheduleTimeLeftSec: 65,
  scheduleOnTime: true,
  passengersOnBoard: 0,
  maxPassengers: 26,
  busX: 4.6,
  busZ: -85,
  busHeading: 0,
  nearestStop: null,
  nearestStopDist: 0,
  nearestFuelStation: null,
  nearestFuelDist: 220,
  destinationStopId: '',
  nextDestinationStop: null,
  nextDestinationDist: 0,
  nextDestinationBearingDeg: 0,
  boardingStatus: 'none',
  statusNotice: null,
  minimapTraffic: [],
  stops: [],
  fuelStations: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BusSimEngine | null>(null);
  const audioRef = useRef<BusAudioEngine | null>(null);

  const [career, setCareer] = useState<CareerState>(loadCareerState);
  const careerRef = useRef<CareerState>(career);
  careerRef.current = career;

  const liveVehicleRef = useRef<{
    fuelPercentExact: number;
    hullPercent: number;
    comfortPercent: number;
    passengersOnBoard: number;
    destinationStopId: string;
    busX: number;
    busZ: number;
    busHeading: number;
    driveMode: DriveMode;
    wiperMode: WiperMode;
    headlightMode: HeadlightMode;
    climateMode: ClimateMode;
    speedLimiterKmh: SpeedLimitMode;
    interiorLightsOn: boolean;
  }>({
    fuelPercentExact: career.savedFuelPercent ?? 100,
    hullPercent: career.savedHullPercent ?? 100,
    comfortPercent: career.savedComfortPercent ?? 96,
    passengersOnBoard: career.savedPassengersOnBoard ?? 0,
    destinationStopId: career.savedDestinationStopId ?? '',
    busX: career.savedBusPos?.x ?? 4.6,
    busZ: career.savedBusPos?.z ?? -85,
    busHeading: career.savedBusPos?.heading ?? 0,
    driveMode: career.savedDriveMode ?? 'normal',
    wiperMode: career.savedWiperMode ?? 'auto',
    headlightMode: career.savedHeadlightMode ?? 'off',
    climateMode: career.savedClimateMode ?? 'cool',
    speedLimiterKmh: career.savedSpeedLimiterKmh ?? 0,
    interiorLightsOn: career.savedInteriorLightsOn ?? true,
  });

  const [telemetry, setTelemetry] = useState<HudTelemetry>(() => ({
    ...INITIAL_TELEMETRY,
    fuelPercent: Math.round(career.savedFuelPercent ?? 100),
    fuelPercentExact: career.savedFuelPercent ?? 100,
    hullPercent: Math.round(career.savedHullPercent ?? 100),
    comfortPercent: Math.round(career.savedComfortPercent ?? 96),
    passengersOnBoard: career.savedPassengersOnBoard ?? 0,
    driveMode: career.savedDriveMode ?? 'normal',
    wiperMode: career.savedWiperMode ?? 'auto',
    headlightMode: career.savedHeadlightMode ?? 'off',
    headlightsOn: (career.savedHeadlightMode ?? 'off') !== 'off',
    climateMode: career.savedClimateMode ?? 'cool',
    speedLimiterKmh: career.savedSpeedLimiterKmh ?? 0,
    interiorLightsOn: career.savedInteriorLightsOn ?? true,
    busX: career.savedBusPos?.x ?? 4.6,
    busZ: career.savedBusPos?.z ?? -85,
    busHeading: career.savedBusPos?.heading ?? 0,
  }));
  const [weather, setWeather] = useState<WeatherType>(() => career.savedWeather || 'clear');
  const [cameraMode, setCameraMode] = useState<CameraMode>(() => career.savedCameraMode || 'chase');
  const [muted, setMuted] = useState<boolean>(() => Boolean(career.savedMuted));
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() =>
    career.savedVoiceEnabled !== undefined ? career.savedVoiceEnabled : true,
  );
  const [hornTone, setHornTone] = useState<HornTone>(() => career.savedHornTone || 'air');
  const hornToneRef = useRef<HornTone>(hornTone);
  hornToneRef.current = hornTone;

  const [radioOn, setRadioOn] = useState<boolean>(() => Boolean(career.savedRadioOn));
  const [garageOpen, setGarageOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [rearMirrorOpen, setRearMirrorOpen] = useState<boolean>(() => Boolean(career.savedRearMirrorOpen));
  const modalOpenRef = useRef({ garage: false, map: false, transfer: false });
  modalOpenRef.current = { garage: garageOpen, map: mapOpen, transfer: transferOpen };

  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Separate refs for joystick/pedals & keyboard so they combine cleanly
  const pointerInputRef = useRef<ControlInputState>({
    steer: 0,
    throttle: 0,
    brake: 0,
  });
  const keyStateRef = useRef<Record<string, boolean>>({});
  const [keyboardInputView, setKeyboardInputView] = useState({
    steer: 0,
    throttle: 0,
    brake: 0,
  });

  const persistSnapshotToStorage = useCallback((stateOverride?: CareerState) => {
    try {
      const base = stateOverride || careerRef.current;
      const v = liveVehicleRef.current;
      const payload: CareerState = {
        ...base,
        savedFuelPercent: v.fuelPercentExact,
        savedHullPercent: v.hullPercent,
        savedComfortPercent: v.comfortPercent,
        savedPassengersOnBoard: v.passengersOnBoard,
        savedDestinationStopId: v.destinationStopId,
        savedDriveMode: v.driveMode,
        savedWiperMode: v.wiperMode,
        savedHeadlightMode: v.headlightMode,
        savedClimateMode: v.climateMode,
        savedSpeedLimiterKmh: v.speedLimiterKmh,
        savedInteriorLightsOn: v.interiorLightsOn,
        savedBusPos: {
          x: v.busX,
          z: v.busZ,
          heading: v.busHeading,
        },
        lastSavedAt: Date.now(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota
    }
  }, []);

  // Persist career changes immediately
  useEffect(() => {
    persistSnapshotToStorage(career);
  }, [career, persistSnapshotToStorage]);

  // Continuous 1s auto-save + pagehide / unload / visibilitychange flush
  useEffect(() => {
    const interval = window.setInterval(() => {
      persistSnapshotToStorage();
    }, 1000);
    const onUnload = () => persistSnapshotToStorage();
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') persistSnapshotToStorage();
    };
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('pagehide', onUnload);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('pagehide', onUnload);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [persistSnapshotToStorage]);

  const syncCombinedInput = useCallback(() => {
    const k = keyStateRef.current;
    const keySteer =
      (k['KeyD'] || k['ArrowRight'] ? 1 : 0) -
      (k['KeyA'] || k['ArrowLeft'] ? 1 : 0);
    const keyThrottle = k['KeyW'] || k['ArrowUp'] ? 1 : 0;
    const keyBrake = k['KeyS'] || k['ArrowDown'] ? 1 : 0;

    setKeyboardInputView({
      steer: keySteer,
      throttle: keyThrottle,
      brake: keyBrake,
    });

    const p = pointerInputRef.current;
    engineRef.current?.setControlInput({
      steer: Math.abs(p.steer) > 0.02 ? p.steer : keySteer,
      throttle: Math.max(p.throttle, keyThrottle),
      brake: Math.max(p.brake, keyBrake),
    });
  }, []);

  // Initialize Three.js WebGL Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const audio = new BusAudioEngine();
    audioRef.current = audio;

    const initialCareer = loadCareerState();
    audio.setMuted(Boolean(initialCareer.savedMuted));
    if (initialCareer.savedRadioOn) {
      audio.setRadio(true);
    }
    const initBus =
      BUS_CATALOG.find((b) => b.id === initialCareer.activeBusId) || BUS_CATALOG[0];

    try {
      const engine = new BusSimEngine(
        mount,
        initBus.id,
        initialCareer.upgradesByBus[initBus.id] || createDefaultUpgrades(),
        initialCareer.customizationByBus[initBus.id] || createDefaultCustomization(initBus),
        initialCareer.savedWeather || 'clear',
        audio,
        {
          onTelemetry: (t) => {
            liveVehicleRef.current = {
              fuelPercentExact: t.fuelPercentExact,
              hullPercent: t.hullPercent,
              comfortPercent: t.comfortPercent,
              passengersOnBoard: t.passengersOnBoard,
              destinationStopId: t.destinationStopId,
              busX: t.busX,
              busZ: t.busZ,
              busHeading: t.busHeading,
              driveMode: t.driveMode,
              wiperMode: t.wiperMode,
              headlightMode: t.headlightMode,
              climateMode: t.climateMode,
              speedLimiterKmh: t.speedLimiterKmh,
              interiorLightsOn: t.interiorLightsOn,
            };
            setTelemetry(t);
          },
          onEarnFare: (amount, pax, xpGain = 5) => {
            setCareer((prev) => ({
              ...prev,
              cash: prev.cash + amount,
              xp: (prev.xp || 0) + xpGain,
              totalFaresEarned: prev.totalFaresEarned + amount,
              totalPassengersServed: prev.totalPassengersServed + pax,
            }));
          },
          onFineOrCost: (amount) => {
            setCareer((prev) => ({
              ...prev,
              cash: Math.max(0, prev.cash - amount),
              totalExpensesPaid: (prev.totalExpensesPaid || 0) + amount,
            }));
          },
          onStopCompleted: (streak, onTime) => {
            setCareer((prev) => ({
              ...prev,
              totalStopsCompleted: prev.totalStopsCompleted + 1,
              onTimeArrivals: (prev.onTimeArrivals || 0) + (onTime ? 1 : 0),
              bestStreak: Math.max(prev.bestStreak, streak),
            }));
          },
          onDistanceDelta: (kmDelta) => {
            setCareer((prev) => ({
              ...prev,
              distanceKm: prev.distanceKm + kmDelta,
              xp:
                Math.floor((prev.distanceKm + kmDelta) * 25) >
                Math.floor((prev.distanceKm || 0) * 25)
                  ? (prev.xp || 0) + 1
                  : prev.xp || 0,
            }));
          },
          onTopSpeedRecord: (kmh) => {
            setCareer((prev) =>
              kmh > (prev.topSpeedRecordKmh || 0)
                ? { ...prev, topSpeedRecordKmh: kmh }
                : prev,
            );
          },
        },
        {
          fuelPercent: initialCareer.savedFuelPercent,
          hullPercent: initialCareer.savedHullPercent,
          comfortPercent: initialCareer.savedComfortPercent,
          passengersOnBoard: initialCareer.savedPassengersOnBoard,
          destinationStopId: initialCareer.savedDestinationStopId,
          busX: initialCareer.savedBusPos?.x,
          busZ: initialCareer.savedBusPos?.z,
          busHeading: initialCareer.savedBusPos?.heading,
          driveMode: initialCareer.savedDriveMode,
          wiperMode: initialCareer.savedWiperMode,
          headlightMode: initialCareer.savedHeadlightMode,
          climateMode: initialCareer.savedClimateMode,
          speedLimiterKmh: initialCareer.savedSpeedLimiterKmh,
          interiorLightsOn: initialCareer.savedInteriorLightsOn,
          cameraMode: initialCareer.savedCameraMode,
          topSpeedRecordKmh: initialCareer.topSpeedRecordKmh,
        },
      );
      engine.setVoiceAnnouncements(
        initialCareer.savedVoiceEnabled !== undefined
          ? initialCareer.savedVoiceEnabled
          : true,
      );
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    return () => {
      persistSnapshotToStorage();
      engineRef.current?.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, [persistSnapshotToStorage]);

  // Sync active bus upgrades, customization & career perks to 3D engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const busId = career.activeBusId;
    const bus = BUS_CATALOG.find((b) => b.id === busId) || BUS_CATALOG[0];
    engine.updateBusConfiguration(
      bus.id,
      career.upgradesByBus[bus.id] || createDefaultUpgrades(),
      career.customizationByBus[bus.id] || createDefaultCustomization(bus),
    );
    const rank = getDriverRank(career.xp || 0);
    engine.setCareerPerks({
      hasTollPass: Boolean(career.hasTollPass),
      hasInsurance: Boolean(career.hasInsurance),
      rankFareBonusPct: rank.current.fareBonusPct,
    });
  }, [
    career.activeBusId,
    career.upgradesByBus,
    career.customizationByBus,
    career.hasTollPass,
    career.hasInsurance,
    career.xp,
  ]);

  // Keyboard Listeners (Arrow Keys / WASD / Space / E / C / L / G / U / H / Q / R)
  useEffect(() => {
    const normalizeCode = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        return e.key;
      }
      return e.code;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        return;
      }

      const code = normalizeCode(e);
      if (code === 'Escape') {
        if (modalOpenRef.current.garage) {
          setGarageOpen(false);
          engineRef.current?.setGaragePreview(false);
        }
        if (modalOpenRef.current.transfer) setTransferOpen(false);
        if (modalOpenRef.current.map) setMapOpen(false);
        return;
      }

      const anyModalOpen =
        modalOpenRef.current.garage ||
        modalOpenRef.current.transfer ||
        modalOpenRef.current.map;

      if (code === 'KeyM' && !modalOpenRef.current.garage && !modalOpenRef.current.transfer) {
        if (!e.repeat) setMapOpen((v) => !v);
        return;
      }

      // Guard driving & vehicle hotkeys when a modal is open
      if (anyModalOpen) {
        return;
      }

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
        if (activeTag === 'BUTTON') {
          (document.activeElement as HTMLElement).blur();
        }
      }

      audioRef.current?.unlock();
      if (e.repeat) return;

      keyStateRef.current[code] = true;

      if (code === 'KeyE') engineRef.current?.toggleDoors();
      else if (code === 'KeyL') engineRef.current?.toggleHeadlights();
      else if (code === 'KeyG') engineRef.current?.cycleClimateMode();
      else if (code === 'KeyI') engineRef.current?.toggleInteriorLights();
      else if (code === 'KeyQ') engineRef.current?.toggleBlinker('left');
      else if (code === 'KeyR') engineRef.current?.toggleBlinker('right');
      else if (code === 'KeyX') engineRef.current?.toggleHazards();
      else if (code === 'KeyZ') engineRef.current?.toggleKneel();
      else if (code === 'KeyT') engineRef.current?.toggleTurbo();
      else if (code === 'KeyF') engineRef.current?.cycleDriveMode();
      else if (code === 'KeyV') engineRef.current?.cycleWiperMode();
      else if (code === 'KeyU') {
        setRadioOn((prev) => {
          const next = !prev;
          audioRef.current?.setRadio(next);
          setCareer((c) => ({ ...c, savedRadioOn: next }));
          return next;
        });
      } else if (code === 'KeyB') {
        setRearMirrorOpen((prev) => {
          const next = !prev;
          setCareer((c) => ({ ...c, savedRearMirrorOpen: next }));
          return next;
        });
      } else if (code === 'Space') {
        engineRef.current?.toggleHandbrake();
      } else if (code === 'KeyH') {
        audioRef.current?.setHorn(true, hornToneRef.current);
        engineRef.current?.triggerHornReaction();
      } else if (code === 'KeyC') {
        setCameraMode((prev) => {
          const order: CameraMode[] = ['chase', 'cockpit', 'cabin', 'hood', 'roof', 'aerial'];
          const next = order[(order.indexOf(prev) + 1) % order.length];
          engineRef.current?.setCameraMode(next);
          setCareer((c) => ({ ...c, savedCameraMode: next }));
          return next;
        });
      }

      syncCombinedInput();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = normalizeCode(e);
      keyStateRef.current[code] = false;
      if (code === 'KeyH') {
        audioRef.current?.setHorn(false, hornToneRef.current);
      }
      syncCombinedInput();
    };

    const onBlur = () => {
      keyStateRef.current = {};
      audioRef.current?.setHorn(false, hornToneRef.current);
      syncCombinedInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [syncCombinedInput]);

  // Clear active driving keys whenever a modal opens so gas/steer never sticks
  useEffect(() => {
    if (garageOpen || transferOpen || mapOpen) {
      keyStateRef.current = {};
      audioRef.current?.setHorn(false, hornToneRef.current);
      syncCombinedInput();
    }
  }, [garageOpen, transferOpen, mapOpen, syncCombinedInput]);

  const handleJoystickChange = useCallback(
    (steer: number) => {
      audioRef.current?.unlock();
      pointerInputRef.current.steer = steer;
      syncCombinedInput();
    },
    [syncCombinedInput],
  );

  const handlePedalChange = useCallback(
    (partial: Partial<ControlInputState>) => {
      audioRef.current?.unlock();
      pointerInputRef.current = { ...pointerInputRef.current, ...partial };
      syncCombinedInput();
    },
    [syncCombinedInput],
  );

  const handleCycleCamera = () => {
    const order: CameraMode[] = ['chase', 'cockpit', 'cabin', 'hood', 'roof', 'aerial'];
    const next = order[(order.indexOf(cameraMode) + 1) % order.length];
    setCameraMode(next);
    engineRef.current?.setCameraMode(next);
    setCareer((prev) => ({ ...prev, savedCameraMode: next }));
  };

  const handleSelectWeather = (w: WeatherType) => {
    setWeather(w);
    engineRef.current?.setWeather(w);
    setCareer((prev) => ({ ...prev, savedWeather: w }));
  };

  const handleToggleMute = () => {
    audioRef.current?.unlock();
    const next = !muted;
    setMuted(next);
    audioRef.current?.setMuted(next);
    setCareer((prev) => ({ ...prev, savedMuted: next }));
  };

  const handleToggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    engineRef.current?.setVoiceAnnouncements(next);
    setCareer((prev) => ({ ...prev, savedVoiceEnabled: next }));
  };

  const handleToggleRadio = () => {
    audioRef.current?.unlock();
    const next = !radioOn;
    setRadioOn(next);
    audioRef.current?.setRadio(next);
    setCareer((prev) => ({ ...prev, savedRadioOn: next }));
  };

  const handleToggleHornTone = () => {
    const next: HornTone = hornTone === 'air' ? 'chime' : 'air';
    setHornTone(next);
    setCareer((prev) => ({ ...prev, savedHornTone: next }));
  };

  const handleToggleRearMirror = () => {
    const next = !rearMirrorOpen;
    setRearMirrorOpen(next);
    setCareer((prev) => ({ ...prev, savedRearMirrorOpen: next }));
  };

  const handleDispatchJump = (stopId: string) => {
    const cost = 75;
    if (careerRef.current.cash < cost) return;
    if (engineRef.current?.dispatchJumpToStop(stopId)) {
      setCareer((prev) => ({
        ...prev,
        cash: prev.cash - cost,
        totalExpensesPaid: (prev.totalExpensesPaid || 0) + cost,
      }));
    }
  };

  const handleRefuel = () => {
    const cost = Math.max(15, Math.round((100 - telemetry.fuelPercent) * 0.6));
    if (career.cash < cost) return;
    if (engineRef.current?.refuelBus(cost, 100)) {
      liveVehicleRef.current.fuelPercentExact = 100;
      setCareer((prev) => ({
        ...prev,
        cash: prev.cash - cost,
        totalExpensesPaid: (prev.totalExpensesPaid || 0) + cost,
        savedFuelPercent: 100,
      }));
    }
  };

  const handleEmergencyRefuel = () => {
    const cost = 35;
    if (career.cash < cost) return;
    if (engineRef.current?.refuelBus(cost, 30)) {
      const nextFuel = Math.min(100, liveVehicleRef.current.fuelPercentExact + 30);
      liveVehicleRef.current.fuelPercentExact = nextFuel;
      setCareer((prev) => ({
        ...prev,
        cash: prev.cash - cost,
        totalExpensesPaid: (prev.totalExpensesPaid || 0) + cost,
        savedFuelPercent: nextFuel,
      }));
    }
  };

  const handleTowToFuel = () => {
    const cost = 50;
    if (career.cash < cost) return;
    if (engineRef.current?.towToNearestFuelDepot()) {
      setCareer((prev) => ({
        ...prev,
        cash: prev.cash - cost,
        totalExpensesPaid: (prev.totalExpensesPaid || 0) + cost,
      }));
    }
  };

  const handleRepair = () => {
    const cost = Math.max(25, Math.round((100 - telemetry.hullPercent) * 1.4));
    if (career.cash < cost) return;
    if (engineRef.current?.repairBus(cost)) {
      liveVehicleRef.current.hullPercent = 100;
      setCareer((prev) => ({
        ...prev,
        cash: prev.cash - cost,
        totalExpensesPaid: (prev.totalExpensesPaid || 0) + cost,
        savedHullPercent: 100,
      }));
    }
  };

  const handleClaimBankInterest = (): boolean => {
    const current = careerRef.current;
    const now = Date.now();
    const cooldownMs = 120_000; // 2 minutes
    if (current.bankBalance < 100) return false;
    if (now - (current.lastInterestClaimAt || 0) < cooldownMs) return false;
    const yieldAmt = Math.max(5, Math.round(current.bankBalance * 0.05));
    const record: MoneyTransferRecord = {
      id: `${now}-yield`,
      direction: 'receive',
      counterparty: 'Transit Bank Yield (+5%)',
      amount: yieldAmt,
      note: 'Vault Interest Credit',
      timestamp: now,
    };
    setCareer((prev) => ({
      ...prev,
      bankBalance: prev.bankBalance + yieldAmt,
      lastInterestClaimAt: now,
      transfers: [record, ...prev.transfers].slice(0, 50),
    }));
    audioRef.current?.playRefuelChime();
    return true;
  };

  const handleBuyFleetPass = (passType: 'toll' | 'insurance'): boolean => {
    const current = careerRef.current;
    const cost = passType === 'toll' ? 450 : 600;
    if (current.cash < cost) return false;
    if (passType === 'toll' && current.hasTollPass) return false;
    if (passType === 'insurance' && current.hasInsurance) return false;
    const record: MoneyTransferRecord = {
      id: `${Date.now()}-${passType}`,
      direction: 'send',
      counterparty: passType === 'toll' ? 'Express Toll Pass' : 'Collision Insurance',
      amount: cost,
      note: 'Permanent Fleet Pass',
      timestamp: Date.now(),
    };
    setCareer((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      totalExpensesPaid: (prev.totalExpensesPaid || 0) + cost,
      hasTollPass: passType === 'toll' ? true : prev.hasTollPass,
      hasInsurance: passType === 'insurance' ? true : prev.hasInsurance,
      transfers: [record, ...prev.transfers].slice(0, 50),
    }));
    audioRef.current?.playRefuelChime();
    return true;
  };

  const handleManualSave = () => {
    persistSnapshotToStorage();
    audioRef.current?.playRefuelChime();
    setSaveBanner('All progress, petrol, and wallet data saved!');
    window.setTimeout(() => setSaveBanner(null), 2600);
  };

  const handleExecuteTransfer = (
    mode: TransferActionMode,
    amount: number,
    recipient: string,
    note: string,
    sourceAccount: 'cash' | 'bank' = 'cash',
  ): boolean => {
    if (amount <= 0) return false;
    const current = careerRef.current;
    if (mode === 'deposit' && current.cash < amount) return false;
    if (mode === 'withdraw' && current.bankBalance < amount) return false;
    if (mode === 'send') {
      if (sourceAccount === 'cash' && current.cash < amount) return false;
      if (sourceAccount === 'bank' && current.bankBalance < amount) return false;
    }

    const record: MoneyTransferRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      direction: mode === 'deposit' ? 'deposit' : mode === 'withdraw' ? 'withdraw' : 'send',
      counterparty: recipient,
      amount,
      note:
        note ||
        (mode === 'deposit'
          ? 'Pocket Cash → Bank'
          : mode === 'withdraw'
            ? 'Bank → Pocket Cash'
            : `From ${sourceAccount === 'bank' ? 'Bank' : 'Cash'}`),
      timestamp: Date.now(),
    };

    setCareer((prev) => {
      let nextCash = prev.cash;
      let nextBank = prev.bankBalance;
      if (mode === 'deposit') {
        nextCash -= amount;
        nextBank += amount;
      } else if (mode === 'withdraw') {
        nextBank -= amount;
        nextCash += amount;
      } else if (sourceAccount === 'bank') {
        nextBank -= amount;
      } else {
        nextCash -= amount;
      }
      return {
        ...prev,
        cash: nextCash,
        bankBalance: nextBank,
        transfers: [record, ...prev.transfers].slice(0, 50),
      };
    });
    audioRef.current?.playRefuelChime();
    return true;
  };

  const handleClaimMission = (missionId: string, reward: number) => {
    setCareer((prev) => {
      if (prev.claimedMissionIds.includes(missionId)) return prev;
      return {
        ...prev,
        cash: prev.cash + reward,
        claimedMissionIds: [...prev.claimedMissionIds, missionId],
      };
    });
    audioRef.current?.playRefuelChime();
  };

  const handleOpenGarage = () => {
    audioRef.current?.unlock();
    setGarageOpen(true);
    engineRef.current?.setGaragePreview(true);
  };

  const handleCloseGarage = () => {
    setGarageOpen(false);
    engineRef.current?.setGaragePreview(false);
  };

  const handleBuyBus = (busId: string) => {
    const bus = BUS_CATALOG.find((b) => b.id === busId);
    if (!bus) return;
    setCareer((prev) => {
      if (prev.ownedBusIds.includes(busId) || prev.cash < bus.price) return prev;
      return {
        ...prev,
        cash: prev.cash - bus.price,
        ownedBusIds: [...prev.ownedBusIds, busId],
        activeBusId: busId,
      };
    });
    audioRef.current?.playFareChime();
  };

  const handleSelectBus = (busId: string) => {
    setCareer((prev) => {
      if (!prev.ownedBusIds.includes(busId)) return prev;
      return { ...prev, activeBusId: busId };
    });
  };

  const handleBuyUpgrade = (category: UpgradeCategory) => {
    setCareer((prev) => {
      const busId = prev.activeBusId;
      const currentUpgrades = prev.upgradesByBus[busId] || createDefaultUpgrades();
      const currentLevel = currentUpgrades[category];
      const nextTier = UPGRADE_CATALOG[category].tiers[currentLevel + 1];
      if (!nextTier || prev.cash < nextTier.cost) return prev;

      return {
        ...prev,
        cash: prev.cash - nextTier.cost,
        upgradesByBus: {
          ...prev.upgradesByBus,
          [busId]: {
            ...currentUpgrades,
            [category]: currentLevel + 1,
          },
        },
      };
    });
    audioRef.current?.playFareChime();
  };

  const handleUpdateCustomization = (
    patch: Partial<BusCustomization>,
    cost = 0,
  ) => {
    setCareer((prev) => {
      if (cost > 0 && prev.cash < cost) return prev;
      const busId = prev.activeBusId;
      const bus = BUS_CATALOG.find((b) => b.id === busId) || BUS_CATALOG[0];
      const existing = prev.customizationByBus[busId] || createDefaultCustomization(bus);
      return {
        ...prev,
        cash: prev.cash - cost,
        customizationByBus: {
          ...prev.customizationByBus,
          [busId]: {
            ...existing,
            ...patch,
          },
        },
      };
    });
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="fixed inset-0 h-full w-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950 p-6 text-center">
          <div className="max-w-md rounded-xl border border-white/15 bg-slate-900 p-6">
            <h1 className="font-display text-xl font-bold text-white">
              3D WebGL Renderer Unavailable
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Please enable hardware acceleration or use a WebGL2-capable browser to run MetroTransit 3D.
            </p>
          </div>
        </div>
      )}

      {/* Driving HUD Overlay */}
      {!garageOpen && !webglError && (
        <HUD
          telemetry={telemetry}
          career={career}
          weather={weather}
          cameraMode={cameraMode}
          muted={muted}
          voiceEnabled={voiceEnabled}
          radioOn={radioOn}
          hornTone={hornTone}
          topSpeedRecordKmh={career.topSpeedRecordKmh || 0}
          keyboardSteer={keyboardInputView.steer}
          keyboardThrottle={keyboardInputView.throttle}
          keyboardBrake={keyboardInputView.brake}
          onJoystickChange={handleJoystickChange}
          onPedalChange={handlePedalChange}
          onToggleDoors={() => engineRef.current?.toggleDoors()}
          onToggleLights={() => engineRef.current?.toggleHeadlights()}
          onCycleClimate={() => engineRef.current?.cycleClimateMode()}
          onToggleInteriorLights={() => engineRef.current?.toggleInteriorLights()}
          onToggleBlinker={(s) => engineRef.current?.toggleBlinker(s)}
          onToggleHazards={() => engineRef.current?.toggleHazards()}
          onToggleHandbrake={() => engineRef.current?.toggleHandbrake()}
          onToggleKneel={() => engineRef.current?.toggleKneel()}
          onCycleSpeedLimiter={() => engineRef.current?.cycleSpeedLimiter()}
          onToggleTurbo={() => engineRef.current?.toggleTurbo()}
          onCycleDriveMode={() => engineRef.current?.cycleDriveMode()}
          onCycleWiperMode={() => engineRef.current?.cycleWiperMode()}
          onToggleRadio={handleToggleRadio}
          onToggleHornTone={handleToggleHornTone}
          onHornChange={(active) => {
            audioRef.current?.setHorn(active, hornTone);
            if (active) engineRef.current?.triggerHornReaction();
          }}
          onCycleCamera={handleCycleCamera}
          onSelectWeather={handleSelectWeather}
          onToggleMute={handleToggleMute}
          onToggleVoice={handleToggleVoice}
          onOpenMap={() => setMapOpen(true)}
          onOpenTransfer={() => setTransferOpen(true)}
          onOpenGarage={handleOpenGarage}
          onResetBus={() => engineRef.current?.resetBusPosition()}
          onRefuel={handleRefuel}
          onEmergencyRefuel={handleEmergencyRefuel}
          onTowToFuel={handleTowToFuel}
          onRepair={handleRepair}
          onManualSave={handleManualSave}
          rearMirrorOpen={rearMirrorOpen}
          onToggleRearMirror={handleToggleRearMirror}
        />
      )}

      {saveBanner && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-emerald-400/50 bg-slate-950/95 px-4 py-2 text-xs font-semibold text-emerald-300 shadow-xl">
          {saveBanner}
        </div>
      )}

      {/* Bank & Money Transfer Modal */}
      {transferOpen && !garageOpen && (
        <MoneyTransferModal
          career={career}
          onClose={() => setTransferOpen(false)}
          onExecuteTransfer={handleExecuteTransfer}
          onClaimBankInterest={handleClaimBankInterest}
          onBuyFleetPass={handleBuyFleetPass}
        />
      )}

      {/* Interactive Metropolis Route Map Modal */}
      {mapOpen && !garageOpen && (
        <WorldMapModal
          telemetry={telemetry}
          cash={career.cash}
          onClose={() => setMapOpen(false)}
          onSelectDestination={(stopId) =>
            engineRef.current?.setDestinationStop(stopId)
          }
          onDispatchJump={handleDispatchJump}
        />
      )}

      {/* Dealership, Upgrades, Paint & Service Modal */}
      {garageOpen && (
        <GarageShopModal
          career={career}
          telemetry={telemetry}
          onClose={handleCloseGarage}
          onBuyBus={handleBuyBus}
          onSelectBus={handleSelectBus}
          onBuyUpgrade={handleBuyUpgrade}
          onUpdateCustomization={handleUpdateCustomization}
          onRefuel={handleRefuel}
          onRepair={handleRepair}
          onTowToFuel={handleTowToFuel}
          onClaimMission={handleClaimMission}
        />
      )}
    </main>
  );
}
