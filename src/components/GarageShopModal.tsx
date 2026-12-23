import React, { useState } from 'react';
import { Award, Check, Fuel, Gauge, Paintbrush, Truck, Wrench, X } from 'lucide-react';
import {
  ACCENT_SWATCHES,
  BUS_CATALOG,
  createDefaultCustomization,
  createDefaultUpgrades,
  getDriverRank,
  LIVERY_OPTIONS,
  MISSIONS_CATALOG,
  PAINT_SWATCHES,
  UPGRADE_CATALOG,
  WHEEL_STYLE_OPTIONS,
} from '../data/buses';
import {
  BusCustomization,
  CareerState,
  HudTelemetry,
  LiveryPattern,
  UpgradeCategory,
  WheelStyle,
} from '../types/game';

interface GarageShopModalProps {
  career: CareerState;
  telemetry: HudTelemetry;
  onClose: () => void;
  onBuyBus: (busId: string) => void;
  onSelectBus: (busId: string) => void;
  onBuyUpgrade: (category: UpgradeCategory) => void;
  onUpdateCustomization: (patch: Partial<BusCustomization>, cost?: number) => void;
  onRefuel: () => void;
  onRepair: () => void;
  onTowToFuel: () => void;
  onClaimMission: (missionId: string, reward: number) => void;
}

type ShopTab = 'dealership' | 'upgrades' | 'paint' | 'career';

export const GarageShopModal: React.FC<GarageShopModalProps> = ({
  career,
  telemetry,
  onClose,
  onBuyBus,
  onSelectBus,
  onBuyUpgrade,
  onUpdateCustomization,
  onRefuel,
  onRepair,
  onTowToFuel,
  onClaimMission,
}) => {
  const [tab, setTab] = useState<ShopTab>('dealership');
  const rankInfo = getDriverRank(career.xp || 0);

  const activeBus =
    BUS_CATALOG.find((b) => b.id === career.activeBusId) || BUS_CATALOG[0];
  const activeUpgrades =
    career.upgradesByBus[activeBus.id] || createDefaultUpgrades();
  const activeCustom =
    career.customizationByBus[activeBus.id] ||
    createDefaultCustomization(activeBus);

  const upgradeCategories: UpgradeCategory[] = [
    'engine',
    'transmission',
    'brakes',
    'suspension',
    'cabin',
  ];

  const interiorSwatches = [
    { name: 'Slate Cloth', hex: '#334155' },
    { name: 'Royal Navy', hex: '#1e3a8a' },
    { name: 'Burgundy Velvet', hex: '#7f1d1d' },
    { name: 'Sandstone Tan', hex: '#78350f' },
    { name: 'Charcoal Leather', hex: '#18181b' },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-end p-3 sm:p-5">
      {/* Right-Side Showroom Drawer leaving left/center 3D orbiting bus clearly visible! */}
      <div className="pointer-events-auto flex h-full max-h-[820px] w-full max-w-[540px] flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-950/95 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Bus Dealership &amp; Gear Shop
            </h2>
            <p className="text-xs text-slate-400">
              Active Fleet: {activeBus.name} · Balance:{' '}
              <span className="font-telemetry font-bold text-emerald-400">
                ${career.cash.toLocaleString()}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Back to Drive</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1 border-b border-white/10 bg-slate-900/70 p-2">
          <button
            type="button"
            onClick={() => setTab('dealership')}
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'dealership'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            <span>Buses</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'upgrades'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Gauge className="h-3.5 w-3.5" />
            <span>Upgrades</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('paint')}
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'paint'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Paintbrush className="h-3.5 w-3.5" />
            <span>Paint</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('career')}
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'career'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>Service</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'dealership' &&
            BUS_CATALOG.map((bus) => {
              const owned = career.ownedBusIds.includes(bus.id);
              const isActive = career.activeBusId === bus.id;
              const canAfford = career.cash >= bus.price;

              return (
                <div
                  key={bus.id}
                  className={`rounded-lg border p-4 transition-colors ${
                    isActive
                      ? 'border-amber-400/70 bg-slate-900'
                      : 'border-white/10 bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium text-sky-400">
                        {bus.category}
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        {bus.name}
                      </h3>
                    </div>
                    {isActive ? (
                      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                        Driving
                      </span>
                    ) : owned ? (
                      <button
                        type="button"
                        onClick={() => onSelectBus(bus.id)}
                        className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                      >
                        Select Bus
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyBus(bus.id)}
                        className={`rounded-lg px-3 py-1.5 font-telemetry text-xs font-bold transition-colors ${
                          canAfford
                            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Buy ${bus.price.toLocaleString()}
                      </button>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {bus.description}
                  </p>

                  <div className="mt-3 grid grid-cols-4 gap-2 border-t border-white/10 pt-3 text-xs">
                    <div>
                      <div className="text-[11px] text-slate-400">Top Speed</div>
                      <div className="font-telemetry font-semibold text-white">
                        {bus.baseSpeedKmh} km/h
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Capacity</div>
                      <div className="font-telemetry font-semibold text-white">
                        {bus.capacity} Pax
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Fare Rate</div>
                      <div className="font-telemetry font-semibold text-emerald-400">
                        {bus.fareBonus.toFixed(2)}x
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Mass</div>
                      <div className="font-telemetry font-semibold text-white">
                        {(bus.massKg / 1000).toFixed(1)}t
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

          {tab === 'upgrades' && (
            <div className="space-y-3.5">
              {upgradeCategories.map((cat) => {
                const spec = UPGRADE_CATALOG[cat];
                const currentLevel = activeUpgrades[cat];
                const currentTier = spec.tiers[currentLevel];
                const nextTier = spec.tiers[currentLevel + 1];
                const canAfford = nextTier ? career.cash >= nextTier.cost : false;

                return (
                  <div
                    key={cat}
                    className="rounded-lg border border-white/10 bg-slate-900/70 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          {spec.label}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {spec.description}
                        </p>
                      </div>
                      <span className="font-telemetry text-xs font-semibold text-amber-400">
                        Stage {currentLevel}/3
                      </span>
                    </div>

                    {/* 3-bar progress */}
                    <div className="mt-3 grid grid-cols-3 gap-1.5">
                      {[1, 2, 3].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1.5 rounded ${
                            currentLevel >= lvl ? 'bg-amber-400' : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="text-xs text-slate-300">
                        Installed:{' '}
                        <span className="font-semibold text-white">
                          {currentTier.name}
                        </span>{' '}
                        · {currentTier.detail}
                      </div>

                      {nextTier ? (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyUpgrade(cat)}
                          className={`shrink-0 rounded-lg px-3 py-1.5 font-telemetry text-xs font-bold transition-colors ${
                            canAfford
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          Install ${nextTier.cost.toLocaleString()}
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-400">
                          Maxed Out
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'paint' && (
            <div className="space-y-5">
              {/* Primary Body Paint */}
              <div>
                <h3 className="text-xs font-semibold text-slate-300">
                  Primary Body Paint (Free Custom Coat)
                </h3>
                <div className="mt-2.5 grid grid-cols-5 gap-2">
                  {PAINT_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => onUpdateCustomization({ primaryColor: sw.hex })}
                      className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-[10px] transition-colors cursor-pointer ${
                        activeCustom.primaryColor === sw.hex
                          ? 'border-amber-400 bg-slate-800 text-white'
                          : 'border-white/10 bg-slate-900/60 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <span
                        className="h-6 w-full rounded"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span className="truncate w-full text-center">{sw.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Accent Stripe Color */}
              <div>
                <h3 className="text-xs font-semibold text-slate-300">
                  Livery Accent &amp; Stripe Color
                </h3>
                <div className="mt-2.5 grid grid-cols-6 gap-2">
                  {ACCENT_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => onUpdateCustomization({ accentColor: sw.hex })}
                      className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] cursor-pointer ${
                        activeCustom.accentColor === sw.hex
                          ? 'border-amber-400 bg-slate-800 text-white'
                          : 'border-white/10 bg-slate-900/60 text-slate-300'
                      }`}
                    >
                      <span
                        className="h-5 w-full rounded"
                        style={{ backgroundColor: sw.hex }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Livery Pattern */}
              <div>
                <h3 className="text-xs font-semibold text-slate-300">
                  Livery Graphic Pattern
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {LIVERY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateCustomization({ livery: opt.id as LiveryPattern })
                      }
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        activeCustom.livery === opt.id
                          ? 'border-amber-400 bg-amber-500 text-slate-950 font-bold'
                          : 'border-white/10 bg-slate-900 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Interior Upholstery */}
              <div>
                <h3 className="text-xs font-semibold text-slate-300">
                  Interior Seat Upholstery
                </h3>
                <div className="mt-2 grid grid-cols-5 gap-2">
                  {interiorSwatches.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => onUpdateCustomization({ interiorColor: sw.hex })}
                      className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-[10px] cursor-pointer ${
                        activeCustom.interiorColor === sw.hex
                          ? 'border-amber-400 bg-slate-800 text-white'
                          : 'border-white/10 bg-slate-900/60 text-slate-300'
                      }`}
                    >
                      <span
                        className="h-5 w-full rounded"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span className="truncate w-full text-center">{sw.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Wheel Rims */}
              <div>
                <h3 className="text-xs font-semibold text-slate-300">
                  Wheel Rims &amp; Hardware
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {WHEEL_STYLE_OPTIONS.map((w) => {
                    const active = activeCustom.wheelStyle === w.id;
                    const canAfford = career.cash >= w.cost;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        disabled={!active && !canAfford}
                        onClick={() =>
                          onUpdateCustomization(
                            { wheelStyle: w.id as WheelStyle },
                            active ? 0 : w.cost,
                          )
                        }
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-amber-400 bg-amber-500 text-slate-950 font-bold'
                            : canAfford
                              ? 'border-white/10 bg-slate-900 text-slate-200 hover:bg-slate-800'
                              : 'border-white/5 bg-slate-900/40 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <span>{w.label}</span>
                        <span className="font-telemetry">
                          {active ? 'Equipped' : w.cost === 0 ? 'Free' : `$${w.cost}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Destination LED Sign Text */}
              <div>
                <h3 className="text-xs font-semibold text-slate-300">
                  Roof LED Destination Sign
                </h3>
                <input
                  type="text"
                  maxLength={24}
                  value={activeCustom.ledSignText}
                  onChange={(e) =>
                    onUpdateCustomization({ ledSignText: e.target.value })
                  }
                  className="mt-2 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 font-telemetry text-xs text-amber-400 outline-none focus:border-amber-400"
                  placeholder="EXPRESS 101 · DOWNTOWN"
                />
              </div>
            </div>
          )}

          {tab === 'career' && (
            <div className="space-y-4">
              {/* Driver Rank & XP Bar */}
              <div className="rounded-lg border border-amber-400/30 bg-slate-900/80 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-amber-300 font-semibold">
                      Driver Rank · Level {rankInfo.current.level}
                    </div>
                    <h3 className="font-display text-base font-bold text-white">
                      {rankInfo.current.title}
                    </h3>
                  </div>
                  <span className="font-telemetry text-xs font-bold text-emerald-400">
                    +{rankInfo.current.fareBonusPct}% Rank Fare Bonus
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-2.5">
                  <div className="h-2 flex-1 overflow-hidden rounded bg-slate-800">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${rankInfo.progressPct}%` }}
                    />
                  </div>
                  <span className="font-telemetry text-[11px] text-slate-300">
                    {career.xp || 0}
                    {rankInfo.next ? ` / ${rankInfo.next.minXp} XP` : ' XP (Max)'}
                  </span>
                </div>
              </div>

              {/* Garage Maintenance & Refuel Bay */}
              <div className="rounded-lg border border-white/10 bg-slate-900/75 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    Depot Maintenance &amp; Fuel Bay
                  </h3>
                  <button
                    type="button"
                    disabled={career.cash < 50}
                    onClick={onTowToFuel}
                    className="rounded border border-white/15 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    Tow to Pump ($50)
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-white/10 bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-400">Fuel / Charge</div>
                    <div className="font-telemetry text-lg font-bold text-emerald-400">
                      {telemetry.fuelPercent}%
                    </div>
                    <button
                      type="button"
                      disabled={
                        telemetry.fuelPercent >= 99 ||
                        career.cash <
                          Math.max(15, Math.round((100 - telemetry.fuelPercent) * 0.6))
                      }
                      onClick={onRefuel}
                      className="mt-2 flex w-full items-center justify-center gap-1 rounded bg-emerald-500 px-2.5 py-1.5 font-telemetry text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                    >
                      <Fuel className="h-3.5 w-3.5" />
                      <span>
                        {telemetry.fuelPercent >= 99
                          ? 'Tank Full'
                          : `Fill $${Math.max(15, Math.round((100 - telemetry.fuelPercent) * 0.6))}`}
                      </span>
                    </button>
                  </div>

                  <div className="rounded-lg border border-white/10 bg-slate-950 p-3">
                    <div className="text-[11px] text-slate-400">Hull Condition</div>
                    <div className="font-telemetry text-lg font-bold text-amber-400">
                      {telemetry.hullPercent}%
                    </div>
                    <button
                      type="button"
                      disabled={
                        telemetry.hullPercent >= 99 ||
                        career.cash <
                          Math.max(25, Math.round((100 - telemetry.hullPercent) * 1.4))
                      }
                      onClick={onRepair}
                      className="mt-2 flex w-full items-center justify-center gap-1 rounded bg-amber-500 px-2.5 py-1.5 font-telemetry text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      <span>
                        {telemetry.hullPercent >= 99
                          ? 'Pristine'
                          : `Repair $${Math.max(25, Math.round((100 - telemetry.hullPercent) * 1.4))}`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Driver Career Stats & Shift Finances */}
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-slate-900/60 p-3 text-center">
                <div>
                  <div className="text-[10px] text-slate-400">Fares Earned</div>
                  <div className="font-telemetry text-sm font-bold text-emerald-400">
                    ${career.totalFaresEarned.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Expenses / Fines</div>
                  <div className="font-telemetry text-sm font-bold text-red-400">
                    -${(career.totalExpensesPaid || 0).toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">On-Time Stops</div>
                  <div className="font-telemetry text-sm font-bold text-sky-400">
                    {career.onTimeArrivals || 0} / {career.totalStopsCompleted}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2 rounded-lg border border-white/10 bg-slate-900/60 p-3 text-center">
                <div>
                  <div className="text-[10px] text-slate-400">Passengers</div>
                  <div className="font-telemetry text-sm font-bold text-white">
                    {career.totalPassengersServed}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Stops</div>
                  <div className="font-telemetry text-sm font-bold text-white">
                    {career.totalStopsCompleted}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Distance</div>
                  <div className="font-telemetry text-sm font-bold text-white">
                    {career.distanceKm.toFixed(1)} km
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Top Speed</div>
                  <div className="font-telemetry text-sm font-bold text-sky-400">
                    {career.topSpeedRecordKmh || 0} km/h
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Best Streak</div>
                  <div className="font-telemetry text-sm font-bold text-amber-400">
                    {career.bestStreak}x
                  </div>
                </div>
              </div>

              {/* Transit Career Missions */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-300">
                  Driver Career Milestones
                </h3>
                {MISSIONS_CATALOG.map((m) => {
                  const claimed = career.claimedMissionIds.includes(m.id);
                  const currentVal =
                    m.metric === 'passengers'
                      ? career.totalPassengersServed
                      : m.metric === 'stops'
                        ? career.totalStopsCompleted
                        : m.metric === 'distance'
                          ? career.distanceKm
                          : m.metric === 'streak'
                            ? career.bestStreak
                            : career.ownedBusIds.length;
                  const complete = currentVal >= m.target;
                  const pct = Math.min(100, Math.round((currentVal / m.target) * 100));

                  return (
                    <div
                      key={m.id}
                      className="rounded-lg border border-white/10 bg-slate-900/70 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-white">{m.title}</div>
                          <div className="text-[11px] text-slate-400">
                            {m.description}
                          </div>
                        </div>
                        {claimed ? (
                          <span className="text-xs font-semibold text-emerald-400">
                            Claimed
                          </span>
                        ) : complete ? (
                          <button
                            type="button"
                            onClick={() => onClaimMission(m.id, m.rewardCash)}
                            className="shrink-0 rounded bg-emerald-500 px-2.5 py-1 font-telemetry text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                          >
                            Claim +${m.rewardCash}
                          </button>
                        ) : (
                          <span className="font-telemetry text-xs text-amber-400">
                            +${m.rewardCash}
                          </span>
                        )}
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded bg-slate-800">
                          <div
                            className="h-full bg-sky-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-telemetry text-[11px] text-slate-300">
                          {m.metric === 'distance'
                            ? `${currentVal.toFixed(1)}/${m.target}`
                            : `${Math.floor(currentVal)}/${m.target}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
