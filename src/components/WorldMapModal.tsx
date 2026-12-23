import React from 'react';
import { ArrowRight, Fuel, MapPin, Navigation, Send, Timer, Users, X } from 'lucide-react';
import { ROAD_COORDS, WORLD_HALF_EXTENT } from '../engine/worldBuilder';
import { HudTelemetry } from '../types/game';
import { computeRoadRoute, sampleRouteArrows } from '../utils/routePath';

interface WorldMapModalProps {
  telemetry: HudTelemetry;
  cash: number;
  onClose: () => void;
  onSelectDestination: (stopId: string) => void;
  onDispatchJump: (stopId: string) => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  telemetry,
  cash,
  onClose,
  onDispatchJump,
}) => {
  // Map -WORLD_HALF_EXTENT..+WORLD_HALF_EXTENT world coords to 0..100%
  const toPct = (coord: number) =>
    ((coord + WORLD_HALF_EXTENT) / (WORLD_HALF_EXTENT * 2)) * 100;

  const activeStop = telemetry.nextDestinationStop || telemetry.stops[0] || null;
  const activeDist = activeStop
    ? Math.round(Math.hypot(telemetry.busX - activeStop.x, telemetry.busZ - activeStop.z))
    : 0;

  const routePoints = activeStop
    ? computeRoadRoute(telemetry.busX, telemetry.busZ, activeStop.x, activeStop.z)
    : [];
  const routeArrows = sampleRouteArrows(routePoints, 210);
  const polylinePoints = routePoints
    .map((pt) => `${toPct(pt.x).toFixed(2)},${toPct(pt.z).toFixed(2)}`)
    .join(' ');

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Metropolis Active Route Map · 4.8 km × 4.8 km
            </h2>
            <p className="text-xs text-slate-400">
              Follow the arrow route along city roads to the active station. Next station auto-selects after service.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Close Map</span>
          </button>
        </div>

        {/* Interactive Grid & Single Active Station + Arrow Route */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_290px]">
          <div className="relative aspect-square w-full max-h-[540px] bg-slate-900 overflow-hidden border-b md:border-b-0 md:border-r border-white/10">
            {/* Road Grid Lines */}
            {ROAD_COORDS.map((c) => {
              const pct = toPct(c);
              return (
                <React.Fragment key={c}>
                  <div
                    className="absolute top-[5%] bottom-[5%] w-1.5 -translate-x-1/2 bg-slate-700"
                    style={{ left: `${pct}%` }}
                  />
                  <div
                    className="absolute left-[5%] right-[5%] h-1.5 -translate-y-1/2 bg-slate-700"
                    style={{ top: `${pct}%` }}
                  />
                </React.Fragment>
              );
            })}

            {/* Ocean Shoreline Strip on East Edge */}
            <div className="absolute top-0 bottom-0 right-0 w-[4%] bg-sky-900/60" />

            {/* Road-Grid Arrow Route Overlay */}
            {activeStop && routePoints.length >= 2 && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              >
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.45"
                />
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="0.7"
                  strokeDasharray="1.8 1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {routeArrows.map((arrow, idx) => {
                  const deg = (arrow.angleRad * 180) / Math.PI;
                  const ax = toPct(arrow.x);
                  const az = toPct(arrow.z);
                  return (
                    <g
                      key={idx}
                      transform={`translate(${ax.toFixed(2)}, ${az.toFixed(2)}) rotate(${deg.toFixed(1)})`}
                    >
                      <polygon
                        points="-1.15,-0.85 1.45,0 -1.15,0.85 -0.6,0"
                        fill="#fef08a"
                        stroke="#0f172a"
                        strokeWidth="0.24"
                        strokeLinejoin="round"
                      />
                    </g>
                  );
                })}
              </svg>
            )}

            {/* AI Traffic Dots */}
            {telemetry.minimapTraffic.map((car, idx) => (
              <div
                key={idx}
                className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-400/75"
                style={{ left: `${toPct(car.x)}%`, top: `${toPct(car.z)}%` }}
              />
            ))}

            {/* Fuel & Service Depots */}
            {telemetry.fuelStations.map((fs) => (
              <div
                key={fs.id}
                title={fs.name}
                className="absolute z-15 -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded bg-emerald-500 text-slate-950 shadow"
                style={{ left: `${toPct(fs.x)}%`, top: `${toPct(fs.z)}%` }}
              >
                <Fuel className="h-3 w-3" />
              </div>
            ))}

            {/* Single Active Bus Stop */}
            {activeStop && (
              <div
                title={`${activeStop.name} (${activeStop.waitingCount} waiting)`}
                className="absolute z-20 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-md border-2 border-amber-200 bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-slate-950 shadow-lg"
                style={{ left: `${toPct(activeStop.x)}%`, top: `${toPct(activeStop.z)}%` }}
              >
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="whitespace-nowrap">{activeStop.name}</span>
              </div>
            )}

            {/* Player Bus Marker */}
            <div
              className="absolute z-30 -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-slate-950 shadow-lg"
              style={{
                left: `${toPct(telemetry.busX)}%`,
                top: `${toPct(telemetry.busZ)}%`,
                transform: `translate(-50%, -50%) rotate(${-telemetry.busHeading}rad)`,
              }}
              title="Your Bus"
            >
              <Navigation className="h-3.5 w-3.5 fill-current" />
            </div>
          </div>

          {/* Right Sidebar: Single Active Destination Card */}
          <div className="flex max-h-[540px] flex-col justify-between p-4">
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Active Station Target
              </div>

              {activeStop ? (
                <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 p-3.5 space-y-3">
                  <div>
                    <div className="flex items-center gap-2 text-base font-bold text-white">
                      <MapPin className="h-4 w-4 text-amber-400 shrink-0" />
                      <span>{activeStop.name}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {activeStop.district} District
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg border border-white/10 bg-slate-900/90 p-2">
                      <div className="text-[10px] text-slate-400">Route Distance</div>
                      <div className="mt-0.5 font-telemetry text-sm font-bold text-amber-400">
                        {activeDist}m
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-900/90 p-2">
                      <div className="text-[10px] text-slate-400">Waiting Pax</div>
                      <div className="mt-0.5 flex items-center gap-1 font-telemetry text-sm font-bold text-sky-300">
                        <Users className="h-3.5 w-3.5" />
                        <span>{activeStop.waitingCount}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/90 px-2.5 py-2 text-xs">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <Timer className="h-3.5 w-3.5 text-emerald-400" />
                      Schedule Timer
                    </span>
                    <span
                      className={`font-telemetry font-bold ${
                        telemetry.scheduleTimeLeftSec > 12
                          ? 'text-emerald-400'
                          : telemetry.scheduleTimeLeftSec > 0
                            ? 'text-amber-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {telemetry.scheduleTimeLeftSec > 0
                        ? `${telemetry.scheduleTimeLeftSec}s Left`
                        : 'Overtime'}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={cash < 75}
                    onClick={() => {
                      onDispatchJump(activeStop.id);
                      onClose();
                    }}
                    title="Fast-travel bus near this station (-$75)"
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 font-telemetry text-xs font-bold text-white hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Express Dispatch (-$75)</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-xs text-slate-400">
                  No active station assigned.
                </div>
              )}

              <div className="rounded-lg border border-white/10 bg-slate-900/70 p-3 space-y-1.5 text-xs text-slate-300">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <ArrowRight className="h-3.5 w-3.5 text-amber-400" />
                  <span>Auto-Next Dispatch</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Only one station is active at a time. Stop in the bay, open doors (E) to board or drop passengers, and your next station unlocks automatically.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3 border-t border-white/10 pt-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 inline-block" /> Your Bus
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-amber-500 inline-block" /> Active Station
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-emerald-400 inline-block" /> Petrol Pump
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
