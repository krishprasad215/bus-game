import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Camera,
  CloudRain,
  Compass,
  DoorOpen,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Fuel,
  Lightbulb,
  Map,
  Megaphone,
  Music,
  RotateCcw,
  Save,
  Snowflake,
  Timer,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { getDriverRank, WEATHER_OPTIONS } from '../data/buses';
import {
  CameraMode,
  CareerState,
  ControlInputState,
  HornTone,
  HudTelemetry,
  WeatherType,
} from '../types/game';
import { Minimap } from './Minimap';

interface HUDProps {
  telemetry: HudTelemetry;
  career: CareerState;
  weather: WeatherType;
  cameraMode: CameraMode;
  muted: boolean;
  voiceEnabled: boolean;
  radioOn: boolean;
  hornTone: HornTone;
  topSpeedRecordKmh: number;
  keyboardSteer: number;
  keyboardThrottle: number;
  keyboardBrake: number;
  onJoystickChange: (steer: number) => void;
  onPedalChange: (partial: Partial<ControlInputState>) => void;
  onToggleDoors: () => void;
  onToggleLights: () => void;
  onCycleClimate: () => void;
  onToggleInteriorLights: () => void;
  onToggleBlinker: (side: 'left' | 'right') => void;
  onToggleHazards: () => void;
  onToggleHandbrake: () => void;
  onToggleKneel: () => void;
  onCycleSpeedLimiter: () => void;
  onToggleTurbo: () => void;
  onCycleDriveMode: () => void;
  onCycleWiperMode: () => void;
  onToggleRadio: () => void;
  onToggleHornTone: () => void;
  onHornChange: (active: boolean) => void;
  onCycleCamera: () => void;
  onSelectWeather: (w: WeatherType) => void;
  onToggleMute: () => void;
  onToggleVoice: () => void;
  onOpenMap: () => void;
  onOpenTransfer: () => void;
  onOpenGarage: () => void;
  onResetBus: () => void;
  onRefuel: () => void;
  onEmergencyRefuel: () => void;
  onTowToFuel: () => void;
  onRepair: () => void;
  onManualSave: () => void;
  rearMirrorOpen: boolean;
  onToggleRearMirror: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  telemetry,
  career,
  weather,
  cameraMode,
  muted,
  voiceEnabled,
  radioOn,
  hornTone,
  topSpeedRecordKmh,
  keyboardSteer,
  keyboardThrottle,
  keyboardBrake,
  onJoystickChange,
  onPedalChange,
  onToggleDoors,
  onToggleLights,
  onCycleClimate,
  onToggleInteriorLights,
  onToggleBlinker,
  onToggleHazards,
  onToggleHandbrake,
  onToggleKneel,
  onCycleSpeedLimiter,
  onToggleTurbo,
  onCycleDriveMode,
  onCycleWiperMode,
  onToggleRadio,
  onToggleHornTone,
  onHornChange,
  onCycleCamera,
  onSelectWeather,
  onToggleMute,
  onToggleVoice,
  onOpenMap,
  onOpenTransfer,
  onOpenGarage,
  onResetBus,
  onRefuel,
  onEmergencyRefuel,
  onTowToFuel,
  onRepair,
  onManualSave,
  rearMirrorOpen,
  onToggleRearMirror,
}) => {
  const [hudHidden, setHudHidden] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [touchSteerBtn, setTouchSteerBtn] = useState<-1 | 0 | 1>(0);
  const [touchThrottle, setTouchThrottle] = useState(false);
  const [touchBrake, setTouchBrake] = useState(false);
  const joyPadRef = useRef<HTMLDivElement | null>(null);
  const joyActiveRef = useRef(false);

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    joyActiveRef.current = true;
    updateJoystickFromPointer(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyActiveRef.current) return;
    updateJoystickFromPointer(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = () => {
    joyActiveRef.current = false;
    setJoyKnob({ x: 0, y: 0 });
    onJoystickChange(0);
  };

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const pad = joyPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystickChange(dx / maxR);
  };

  const displayKnobX = joyActiveRef.current
    ? joyKnob.x
    : (touchSteerBtn !== 0 ? touchSteerBtn : keyboardSteer) * 44;
  const activeSteerDir = touchSteerBtn !== 0 ? touchSteerBtn : keyboardSteer;
  const effectiveThrottle = touchThrottle ? 1 : keyboardThrottle;
  const effectiveBrake = touchBrake ? 1 : keyboardBrake;

  const currentWeatherObj =
    WEATHER_OPTIONS.find((w) => w.id === weather) || WEATHER_OPTIONS[0];
  const cameraLabels: Record<CameraMode, string> = {
    chase: 'Chase Cam',
    cockpit: 'Cockpit View',
    cabin: 'Passenger Cabin',
    hood: 'Bumper Cam',
    roof: 'Roof Cam',
    aerial: 'Aerial View',
    orbit: 'Orbit View',
  };

  const atFuelDepot = telemetry.nearestFuelDist < 22 && telemetry.speedKmh < 10;
  const refuelCost = Math.max(15, Math.round((100 - telemetry.fuelPercent) * 0.6));
  const repairCost = Math.max(25, Math.round((100 - telemetry.hullPercent) * 1.4));
  const rankInfo = getDriverRank(career.xp || 0);
  const fuelExact = telemetry.fuelPercentExact ?? telemetry.fuelPercent;
  const tankCap = telemetry.tankCapacityLiters || 240;
  const fuelLiters = Math.round((fuelExact / 100) * tankCap * 10) / 10;
  const fuelBarColor =
    fuelExact <= 18
      ? 'bg-red-500'
      : fuelExact <= 40
        ? 'bg-amber-400'
        : 'bg-emerald-400';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Brand + Live Stats + Compact Petrol Meter + Minimap */}
        <div className="flex flex-col gap-2.5">
          <div className="pointer-events-auto flex flex-col gap-1.5 rounded-lg border border-white/15 bg-slate-950/90 px-4 py-2.5 shadow-lg">
            <div className="flex items-center gap-4">
              <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                MetroTransit 3D
              </span>
              <div className="hidden lg:flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap">
                <span className="font-telemetry text-emerald-400 font-semibold">
                  Cash ${career.cash.toLocaleString()}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-telemetry text-sky-400 font-semibold">
                  Bank ${career.bankBalance.toLocaleString()}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-medium">
                  Lvl {rankInfo.current.level} {rankInfo.current.title}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-telemetry">
                  {telemetry.passengersOnBoard}/{telemetry.maxPassengers} Pax
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-telemetry ${
                    telemetry.hullPercent < 40 ? 'text-amber-400 font-bold' : 'text-slate-300'
                  }`}
                >
                  Hull {telemetry.hullPercent}%
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-telemetry text-sky-300">
                  Comfort {telemetry.comfortPercent}%
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-telemetry text-slate-300">
                  Trip {telemetry.tripKm.toFixed(2)}km
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-telemetry text-amber-300">
                  Top {topSpeedRecordKmh} km/h
                </span>
                {telemetry.safeStreak > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-telemetry text-amber-400">
                      Streak {telemetry.safeStreak}x
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Always-Visible Live Petrol Indicator Strip + Consumption */}
            <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
              <div className="flex items-center gap-1 shrink-0">
                <Fuel
                  className={`h-3.5 w-3.5 ${
                    fuelExact <= 18
                      ? 'text-red-400'
                      : fuelExact <= 40
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                />
                <span className="font-semibold text-slate-300">Petrol</span>
              </div>
              <div className="h-2 flex-1 min-w-[85px] overflow-hidden rounded bg-slate-800">
                <div
                  className={`h-full transition-[width] duration-100 ${fuelBarColor}`}
                  style={{ width: `${Math.max(0, Math.min(100, fuelExact))}%` }}
                />
              </div>
              <span
                className={`font-telemetry font-bold shrink-0 ${
                  fuelExact <= 18
                    ? 'text-red-400'
                    : fuelExact <= 40
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                }`}
              >
                {fuelExact.toFixed(1)}% · {fuelLiters.toFixed(1)}L
              </span>
              <span className="font-telemetry text-slate-400 shrink-0">
                {telemetry.fuelBurnLPer100Km > 0
                  ? `${telemetry.fuelBurnLPer100Km.toFixed(1)} L/100km`
                  : 'Idle'}
              </span>
              {fuelExact <= 25 && (
                <button
                  type="button"
                  onClick={onEmergencyRefuel}
                  disabled={career.cash < 35}
                  className="shrink-0 rounded bg-red-500 px-2 py-0.5 font-telemetry text-[10px] font-bold text-white hover:bg-red-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                >
                  Low Petrol · +30% ($35)
                </button>
              )}
              {fuelExact <= 8 && (
                <button
                  type="button"
                  onClick={onTowToFuel}
                  disabled={career.cash < 50}
                  className="shrink-0 rounded bg-amber-500 px-2 py-0.5 font-telemetry text-[10px] font-bold text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                >
                  Tow to Pump ($50)
                </button>
              )}
            </div>
          </div>

          {!hudHidden && (
            <div className="hidden sm:flex flex-col gap-1.5 w-fit">
              <Minimap telemetry={telemetry} onOpenMap={onOpenMap} />
              <button
                type="button"
                onClick={onOpenMap}
                className="pointer-events-auto flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/90 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-900 cursor-pointer"
              >
                <Map className="h-3.5 w-3.5 text-sky-400" />
                <span>Route Map (M)</span>
              </button>
            </div>
          )}
        </div>

        {/* Center Alerts: GPS Bearing + Schedule Timer, Digital Rear Mirror, Fuel Bay, Stop Boarding */}
        <div className="flex flex-col items-center gap-2 max-w-md">
          {/* GPS Compass + Route Schedule Timer */}
          {!hudHidden && telemetry.nextDestinationStop && (
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-white/15 bg-slate-950/90 px-3.5 py-1.5 text-xs text-slate-200 shadow-lg">
              <Compass
                className="h-4 w-4 text-amber-400 transition-transform duration-100"
                style={{ transform: `rotate(${telemetry.nextDestinationBearingDeg}deg)` }}
              />
              <span className="font-medium truncate max-w-[165px]">
                {telemetry.nextDestinationStop.name}
              </span>
              <span className="font-telemetry text-amber-400">
                {telemetry.nextDestinationDist}m
              </span>
              <span aria-hidden="true" className="text-slate-600">|</span>
              <span
                className={`flex items-center gap-1 font-telemetry font-semibold ${
                  telemetry.scheduleTimeLeftSec > 12
                    ? 'text-emerald-400'
                    : telemetry.scheduleTimeLeftSec > 0
                      ? 'text-amber-300'
                      : 'text-slate-400'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                {telemetry.scheduleTimeLeftSec > 0
                  ? `${telemetry.scheduleTimeLeftSec}s On-Time`
                  : 'Late'}
              </span>
            </div>
          )}

          {/* Digital Rear-View Mirror / Reverse Sensor */}
          {!hudHidden && (rearMirrorOpen || telemetry.gear === 'R') && (
            <div className="rounded-lg border border-sky-400/40 bg-slate-950/95 px-4 py-1.5 text-xs text-slate-200 shadow-lg">
              <span className="font-semibold text-sky-300">Rear Mirror: </span>
              <span className="font-telemetry">
                {telemetry.rearTrafficCount} cars behind ·{' '}
              </span>
              <span
                className={`font-telemetry font-bold ${
                  telemetry.reverseObstacleDist !== null && telemetry.reverseObstacleDist < 8
                    ? 'text-red-400'
                    : 'text-emerald-400'
                }`}
              >
                {telemetry.reverseObstacleDist !== null
                  ? `${telemetry.reverseObstacleDist.toFixed(1)}m obstacle`
                  : 'Clear behind'}
              </span>
            </div>
          )}

          {/* Fuel & Repair Depot Bay Prompt */}
          {!hudHidden && atFuelDepot && telemetry.nearestFuelStation && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-emerald-400/40 bg-slate-950/95 px-4 py-2 text-xs shadow-xl">
              <span className="font-semibold text-emerald-300">
                {telemetry.nearestFuelStation.name}
              </span>
              {telemetry.fuelPercent < 99 && (
                <button
                  type="button"
                  onClick={onRefuel}
                  disabled={career.cash < refuelCost}
                  className="flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 font-telemetry text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                >
                  <Fuel className="h-3 w-3" />
                  Refuel ${refuelCost}
                </button>
              )}
              {telemetry.hullPercent < 99 && (
                <button
                  type="button"
                  onClick={onRepair}
                  disabled={career.cash < repairCost}
                  className="flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 font-telemetry text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                >
                  <Wrench className="h-3 w-3" />
                  Repair ${repairCost}
                </button>
              )}
            </div>
          )}

          {/* Stop Proximity & Boarding Alert */}
          {!hudHidden && telemetry.boardingStatus !== 'none' && telemetry.nearestStop && (
            <div className="pointer-events-auto rounded-lg border border-sky-400/35 bg-slate-950/92 px-4 py-2 text-center shadow-lg">
              <div className="text-xs font-semibold text-sky-300">
                {telemetry.nearestStop.name} · {telemetry.nearestStop.waitingCount} Waiting
              </div>
              <div className="mt-0.5 text-xs text-slate-200">
                {telemetry.boardingStatus === 'approaching' &&
                  `Pull into bay (${telemetry.nearestStopDist}m) and brake to load`}
                {telemetry.boardingStatus === 'ready' &&
                  'Stopped in bay — Press Doors (E) to board (Kneel Z for faster boarding)'}
                {telemetry.boardingStatus === 'boarding' &&
                  'Doors open — Boarding & collecting ticket fares'}
                {telemetry.boardingStatus === 'complete' &&
                  'All passengers seated — Close doors (E) and depart'}
              </div>
            </div>
          )}

          {!hudHidden && telemetry.statusNotice && (
            <div className="rounded-lg border border-amber-400/35 bg-slate-950/92 px-3.5 py-1.5 text-xs font-medium text-amber-300 shadow-lg">
              {telemetry.statusNotice}
            </div>
          )}
        </div>

        {/* Top-Right Action Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setWeatherOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/90 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CloudRain className="h-3.5 w-3.5 text-sky-400" />
              <span>{currentWeatherObj.label}</span>
            </button>
            {weatherOpen && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-lg border border-white/15 bg-slate-950/95 p-1.5 shadow-xl">
                {WEATHER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSelectWeather(opt.id);
                      setWeatherOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                      weather === opt.id
                        ? 'bg-sky-600 text-white font-semibold'
                        : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="font-telemetry text-[11px] opacity-80">
                      {opt.gripLabel}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onCycleCamera}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/90 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5 text-amber-400" />
            <span>{cameraLabels[cameraMode]}</span>
          </button>

          <button
            type="button"
            onClick={onOpenTransfer}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-600/90 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Money Transfer</span>
          </button>

          <button
            type="button"
            onClick={onOpenGarage}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Bus &amp; Gear Shop</span>
          </button>

          <button
            type="button"
            onClick={onManualSave}
            title="Auto-save is active (click to save snapshot immediately)"
            className="flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-slate-950/90 px-2.5 py-2 text-xs font-medium text-emerald-300 hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Auto-Save</span>
          </button>

          <button
            type="button"
            onClick={onToggleVoice}
            title={voiceEnabled ? 'Next-stop announcements ON' : 'Next-stop announcements OFF'}
            className={`flex items-center justify-center rounded-lg border p-2 transition-colors cursor-pointer ${
              voiceEnabled
                ? 'border-sky-400/50 bg-slate-950/90 text-sky-300'
                : 'border-white/15 bg-slate-950/90 text-slate-400'
            }`}
          >
            <Megaphone className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center justify-center rounded-lg border border-white/15 bg-slate-950/90 p-2 text-slate-200 hover:bg-slate-900 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onResetBus}
            title="Reset bus to Central Depot"
            className="flex items-center justify-center rounded-lg border border-white/15 bg-slate-950/90 p-2 text-slate-200 hover:bg-slate-900 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setHudHidden((v) => !v)}
            title={hudHidden ? 'Show driving controls' : 'Hide driving controls'}
            className="flex items-center justify-center rounded-lg border border-white/15 bg-slate-950/90 p-2 text-slate-200 hover:bg-slate-900 transition-colors cursor-pointer"
          >
            {hudHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Bottom Controls Row */}
      {!hudHidden && (
        <div className="flex items-end justify-between gap-4">
          {/* Bottom-Left: On-Screen Analog Steering Joystick + Left/Right Arrow Buttons */}
          <div className="pointer-events-auto flex flex-col items-center gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTouchSteerBtn(-1);
                  onJoystickChange(-1);
                }}
                onPointerUp={() => {
                  setTouchSteerBtn(0);
                  onJoystickChange(0);
                }}
                onPointerCancel={() => {
                  setTouchSteerBtn(0);
                  onJoystickChange(0);
                }}
                className={`flex h-14 w-14 items-center justify-center rounded-xl border-2 text-lg font-bold transition-transform duration-75 touch-none cursor-pointer ${
                  activeSteerDir < -0.1
                    ? 'scale-95 border-sky-400 bg-sky-600 text-white'
                    : 'border-white/20 bg-slate-950/90 text-slate-200 hover:border-sky-400/60'
                }`}
                aria-label="Steer Left"
              >
                ←
              </button>

              <div
                ref={joyPadRef}
                onPointerDown={handleJoyPointerDown}
                onPointerMove={handleJoyPointerMove}
                onPointerUp={handleJoyPointerUp}
                onPointerCancel={handleJoyPointerUp}
                className="relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full border-2 border-white/20 bg-slate-950/88 shadow-xl cursor-grab active:cursor-grabbing touch-none"
              >
                <div className="pointer-events-none absolute inset-x-4 h-px bg-white/15" />
                <div className="pointer-events-none absolute inset-y-4 w-px bg-white/10" />
                <span className="pointer-events-none absolute left-2 text-[10px] font-bold text-slate-400">
                  L
                </span>
                <span className="pointer-events-none absolute right-2 text-[10px] font-bold text-slate-400">
                  R
                </span>

                <div
                  style={{
                    transform: `translate3d(${displayKnobX}px, ${joyActiveRef.current ? joyKnob.y * 0.45 : 0}px, 0)`,
                  }}
                  className="pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 border-sky-400 bg-slate-800 shadow-lg"
                >
                  <div className="h-4 w-4 rounded-full bg-sky-400/80" />
                </div>
              </div>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTouchSteerBtn(1);
                  onJoystickChange(1);
                }}
                onPointerUp={() => {
                  setTouchSteerBtn(0);
                  onJoystickChange(0);
                }}
                onPointerCancel={() => {
                  setTouchSteerBtn(0);
                  onJoystickChange(0);
                }}
                className={`flex h-14 w-14 items-center justify-center rounded-xl border-2 text-lg font-bold transition-transform duration-75 touch-none cursor-pointer ${
                  activeSteerDir > 0.1
                    ? 'scale-95 border-sky-400 bg-sky-600 text-white'
                    : 'border-white/20 bg-slate-950/90 text-slate-200 hover:border-sky-400/60'
                }`}
                aria-label="Steer Right"
              >
                →
              </button>
            </div>
            <span className="text-[11px] font-medium text-slate-300">
              Steer · ← / → Arrow Keys or Joystick
            </span>
          </div>

          {/* Bottom-Center: Compact Telemetry Cluster with Live Petrol Gauge */}
          <div className="pointer-events-auto hidden md:flex items-center gap-4 rounded-xl border border-white/15 bg-slate-950/90 px-5 py-3 shadow-xl">
            <div className="flex items-baseline gap-2">
              <span className="font-telemetry text-4xl font-bold text-white">
                {telemetry.speedKmh}
              </span>
              <div className="flex flex-col leading-tight">
                <span className="text-xs font-medium text-slate-400">km/h</span>
                {telemetry.turboActive && (
                  <span className="text-[10px] font-bold text-amber-400">TURBO</span>
                )}
              </div>
            </div>

            <div className="h-8 w-px bg-white/15" />

            <div className="flex flex-col items-center">
              <span className="text-[10px] text-slate-400">Gear</span>
              <span
                className={`font-telemetry text-lg font-bold ${
                  telemetry.gear === 'R'
                    ? 'text-red-400'
                    : telemetry.gear === 'P'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                }`}
              >
                {telemetry.gear}
              </span>
            </div>

            <div className="h-8 w-px bg-white/15" />

            <div className="flex flex-col gap-1 w-20">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>RPM</span>
                <span className="font-telemetry">{Math.round(telemetry.rpmRatio * 100)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${Math.round(telemetry.rpmRatio * 100)}%` }}
                />
              </div>
            </div>

            <div className="h-8 w-px bg-white/15" />

            <div className="flex flex-col gap-1 w-24">
              <div className="flex justify-between text-[10px]">
                <span className="text-slate-400">Petrol</span>
                <span
                  className={`font-telemetry font-bold ${
                    fuelExact <= 18
                      ? 'text-red-400'
                      : fuelExact <= 40
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                  }`}
                >
                  {fuelExact.toFixed(1)}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
                <div
                  className={`h-full transition-[width] duration-100 ${fuelBarColor}`}
                  style={{ width: `${Math.max(0, Math.min(100, fuelExact))}%` }}
                />
              </div>
            </div>

            <div className="h-8 w-px bg-white/15" />

            <div className="flex flex-col gap-1 w-20">
              <div className="flex justify-between text-[10px]">
                <span className="text-slate-400">Nitro</span>
                <span
                  className={`font-telemetry font-bold ${
                    telemetry.turboActive ? 'text-amber-400' : 'text-slate-400'
                  }`}
                >
                  {telemetry.turboActive ? 'ON ∞' : 'OFF'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
                <div
                  className={`h-full transition-[width] duration-100 ${
                    telemetry.turboActive ? 'bg-amber-400' : 'bg-slate-600'
                  }`}
                  style={{ width: `${telemetry.nitroPercent}%` }}
                />
              </div>
            </div>

            <div className="h-8 w-px bg-white/15" />

            <div className="flex flex-col text-[11px] text-slate-300">
              <span className="font-semibold uppercase text-sky-300">
                {telemetry.driveMode} Mode
              </span>
              <span className="font-telemetry text-slate-400">
                Pump {telemetry.nearestFuelDist}m
              </span>
            </div>
          </div>

          {/* Bottom-Right: Vehicle Systems + Pedals */}
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            {/* Driver Aux Row 1: Nitro Turbo, Drive Mode, AC Climate, Wipers, Radio, Mirror, Limiter, Kneel, Cabin, Hazards */}
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={onToggleTurbo}
                title="Unlimited Nitro Boost — No Timer (T)"
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  telemetry.turboActive
                    ? 'border-amber-300 bg-amber-500 text-slate-950'
                    : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Zap className="h-3 w-3" />
                <span>Nitro</span>
              </button>

              <button
                type="button"
                onClick={onCycleDriveMode}
                title="Drive Mode: Eco / Normal / Sport (F)"
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold uppercase transition-colors cursor-pointer ${
                  telemetry.driveMode === 'eco'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : telemetry.driveMode === 'sport'
                      ? 'border-red-400 bg-red-500/20 text-red-300'
                      : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
              >
                {telemetry.driveMode}
              </button>

              <button
                type="button"
                onClick={onCycleClimate}
                title="Cabin AC Climate: Cool (+10% Fare) / Eco / Off (G)"
                className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  telemetry.climateMode === 'cool'
                    ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                    : telemetry.climateMode === 'eco'
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/15 bg-slate-950/90 text-slate-400 hover:bg-slate-900'
                }`}
              >
                <Snowflake className="h-3 w-3" />
                <span className="capitalize">AC {telemetry.climateMode}</span>
              </button>

              <button
                type="button"
                onClick={onCycleWiperMode}
                title="Windshield Wipers: Auto / On / Off (V)"
                className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  telemetry.wiperMode === 'on'
                    ? 'border-sky-400 bg-sky-600 text-white'
                    : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Wind className="h-3 w-3" />
                <span className="capitalize">{telemetry.wiperMode}</span>
              </button>

              <button
                type="button"
                onClick={onToggleRadio}
                title="City Transit Radio (U)"
                className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  radioOn
                    ? 'border-violet-400 bg-violet-500/25 text-violet-200'
                    : 'border-white/15 bg-slate-950/90 text-slate-300 hover:bg-slate-900'
                }`}
              >
                <Music className="h-3 w-3" />
                <span>Radio</span>
              </button>

              <button
                type="button"
                onClick={onToggleRearMirror}
                title="Toggle Digital Rear Mirror (B)"
                className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  rearMirrorOpen
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
              >
                <FlipHorizontal2 className="h-3 w-3" />
                <span>Mirror</span>
              </button>

              <button
                type="button"
                onClick={onCycleSpeedLimiter}
                title="Speed Limiter Mode"
                className={`rounded-lg border px-2.5 py-1.5 font-telemetry text-[11px] font-semibold transition-colors cursor-pointer ${
                  telemetry.speedLimiterKmh > 0
                    ? 'border-sky-400 bg-sky-600 text-white'
                    : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
              >
                {telemetry.speedLimiterKmh > 0
                  ? `Lim ${telemetry.speedLimiterKmh}`
                  : 'Lim Off'}
              </button>

              <button
                type="button"
                onClick={onToggleKneel}
                title="Air Suspension Kneel (Z)"
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  telemetry.kneeling
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
              >
                Kneel
              </button>

              <button
                type="button"
                onClick={onToggleInteriorLights}
                title="Interior Cabin Lights (I)"
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  telemetry.interiorLightsOn
                    ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                    : 'border-white/15 bg-slate-950/90 text-slate-400 hover:bg-slate-900'
                }`}
              >
                Cabin
              </button>

              <button
                type="button"
                onClick={onToggleHazards}
                title="Hazard Warning Flashers (X)"
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  telemetry.hazardLightsOn
                    ? 'border-red-400 bg-red-600 text-white'
                    : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
              >
                Hazard
              </button>
            </div>

            {/* Utility Switch Row 2: Blinkers, 3-Stage Lights, Horn + Tone, Park, Doors */}
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => onToggleBlinker('left')}
                className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  telemetry.leftBlinker
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
                title="Left Turn Signal (Q)"
              >
                &lt;
              </button>
              <button
                type="button"
                onClick={() => onToggleBlinker('right')}
                className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  telemetry.rightBlinker
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
                title="Right Turn Signal (R)"
              >
                &gt;
              </button>
              <button
                type="button"
                onClick={onToggleLights}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  telemetry.headlightMode === 'high'
                    ? 'border-amber-300 bg-amber-400 text-slate-950 font-bold'
                    : telemetry.headlightMode === 'low'
                      ? 'border-yellow-400 bg-yellow-300/90 text-slate-950 font-bold'
                      : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
                title="Headlights: Off / Low Beam / High Beam (L)"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>
                  {telemetry.headlightMode === 'high'
                    ? 'High'
                    : telemetry.headlightMode === 'low'
                      ? 'Low'
                      : 'Lights'}
                </span>
              </button>
              <div className="flex items-center">
                <button
                  type="button"
                  onPointerDown={() => onHornChange(true)}
                  onPointerUp={() => onHornChange(false)}
                  onPointerLeave={() => onHornChange(false)}
                  className="rounded-l-lg border border-white/15 bg-slate-950/90 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-900 active:bg-amber-500 active:text-slate-950 transition-colors cursor-pointer"
                  title="Sound Horn (H)"
                >
                  Horn
                </button>
                <button
                  type="button"
                  onClick={onToggleHornTone}
                  className="rounded-r-lg border-y border-r border-white/15 bg-slate-900 px-2 py-2 text-[10px] font-bold uppercase text-amber-300 hover:bg-slate-800 cursor-pointer"
                  title="Switch Horn Tone: Air Horn vs Metro Chime"
                >
                  {hornTone}
                </button>
              </div>
              <button
                type="button"
                onClick={onToggleHandbrake}
                className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  telemetry.handbrake
                    ? 'border-red-400 bg-red-600 text-white'
                    : 'border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900'
                }`}
                title="Parking Brake (Space)"
              >
                Park
              </button>
              <button
                type="button"
                onClick={onToggleDoors}
                className={`flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  telemetry.doorsOpen
                    ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                    : 'border-sky-400/40 bg-sky-600/90 text-white hover:bg-sky-500'
                }`}
                title="Open / Close Doors (E)"
              >
                <DoorOpen className="h-3.5 w-3.5" />
                <span>{telemetry.doorsOpen ? 'Close Doors' : 'Open Doors'}</span>
              </button>
            </div>

            {/* Tactile Brake/Reverse & Accelerator Pedals */}
            <div className="flex items-end gap-3">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTouchBrake(true);
                  onPedalChange({ brake: 1 });
                }}
                onPointerUp={() => {
                  setTouchBrake(false);
                  onPedalChange({ brake: 0 });
                }}
                onPointerCancel={() => {
                  setTouchBrake(false);
                  onPedalChange({ brake: 0 });
                }}
                className={`flex h-24 w-20 flex-col items-center justify-between rounded-xl border-2 p-2.5 transition-transform duration-75 touch-none cursor-pointer ${
                  effectiveBrake > 0.1
                    ? 'scale-95 border-red-400 bg-red-600/90 text-white'
                    : 'border-white/20 bg-slate-950/90 text-slate-200 hover:border-red-400/60'
                }`}
              >
                <span className="text-[11px] font-bold tracking-wide">BRAKE</span>
                <div className="flex w-full flex-col gap-1">
                  <div className="h-1.5 w-full rounded bg-white/20" />
                  <div className="h-1.5 w-full rounded bg-white/20" />
                  <div className="h-1.5 w-full rounded bg-white/20" />
                </div>
                <span className="text-[10px] text-slate-300">↓ / S Rev</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTouchThrottle(true);
                  onPedalChange({ throttle: 1 });
                }}
                onPointerUp={() => {
                  setTouchThrottle(false);
                  onPedalChange({ throttle: 0 });
                }}
                onPointerCancel={() => {
                  setTouchThrottle(false);
                  onPedalChange({ throttle: 0 });
                }}
                className={`flex h-32 w-20 flex-col items-center justify-between rounded-xl border-2 p-2.5 transition-transform duration-75 touch-none cursor-pointer ${
                  effectiveThrottle > 0.1
                    ? 'scale-95 border-emerald-400 bg-emerald-600/90 text-white'
                    : 'border-white/20 bg-slate-950/90 text-slate-200 hover:border-emerald-400/60'
                }`}
              >
                <span className="text-[11px] font-bold tracking-wide">GAS</span>
                <div className="flex w-full flex-col gap-1.5">
                  <div className="h-1.5 w-full rounded bg-white/25" />
                  <div className="h-1.5 w-full rounded bg-white/25" />
                  <div className="h-1.5 w-full rounded bg-white/25" />
                  <div className="h-1.5 w-full rounded bg-white/25" />
                </div>
                <span className="text-[10px] text-slate-300">↑ / W Gas</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
