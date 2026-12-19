import React from 'react';
import {
  ArrowLeft,
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  RotateCcw,
  Flag,
  Navigation,
  Bike,
  Car,
  Footprints,
  ExternalLink,
  Loader2,
  AlertCircle,
  Clock,
  Route,
  CalendarCheck,
  MapPin,
  Volume2,
  VolumeX,
  Square,
} from 'lucide-react';
import { isVetLocation } from '@/shared/utils/maps';
import { getGoogleMapsDirectionsUrl } from '@/shared/utils/routing';

const TRAVEL_MODES = [
  { id: 'motorbike', label: 'Xe máy', icon: Bike },
  { id: 'car', label: 'Ô tô', icon: Car },
  { id: 'foot', label: 'Đi bộ', icon: Footprints },
];

const getManeuverIcon = (type, modifier = '') => {
  if (type === 'arrive') return Flag;
  if (type === 'depart') return Navigation;
  if (modifier === 'uturn' || type === 'roundabout' || type === 'rotary') return RotateCcw;
  if (modifier.includes('left')) return CornerUpLeft;
  if (modifier.includes('right')) return CornerUpRight;
  return ArrowUp;
};

export const DirectionsPanel = ({
  origin,
  originLabel = 'Vị trí xuất phát (Hà Nội)',
  destination,
  travelMode = 'motorbike',
  onChangeTravelMode,
  routeData,
  routes = [],
  selectedRouteIndex = 0,
  onSelectRoute,
  loading = false,
  error = null,
  activeStepId = null,
  onSelectStep,
  onClose,
  onBookSpa,
  isNavigating = false,
  navProgress = null,
  onStartNavigation,
  onStopNavigation,
  voiceEnabled = true,
  onToggleVoice,
}) => {
  if (!destination) return null;

  const isVet = isVetLocation(destination);
  const externalGoogleUrl = getGoogleMapsDirectionsUrl(origin, destination, travelMode);
  const currentHighlightedStepId = isNavigating
    ? navProgress?.currentStep?.id || null
    : activeStepId;

  const CurrentNavIcon = navProgress?.currentStep
    ? getManeuverIcon(navProgress.currentStep.maneuverType, navProgress.currentStep.modifier)
    : Navigation;

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#0d1526] transition-colors">
      {/* Top Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3 shrink-0 bg-slate-50/80 dark:bg-[#111928]">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại danh sách</span>
          </button>

          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
              isNavigating
                ? 'bg-teal-600 text-white animate-pulse'
                : isVet
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                : 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
            }`}
          >
            {isNavigating
              ? 'Đang dẫn đường trực tiếp'
              : isVet
              ? 'Chỉ đường Thú y'
              : 'Chỉ đường Pet Spa'}
          </span>
        </div>

        {/* Origin -> Destination Card (Google Maps Style) */}
        <div className="p-3 rounded-2xl bg-white dark:bg-[#162136] border border-slate-200 dark:border-slate-700/80 shadow-xs flex items-stretch gap-3">
          <div className="flex flex-col items-center justify-between py-1 shrink-0">
            <span className="w-3 h-3 rounded-full bg-sky-500 ring-2 ring-sky-200 dark:ring-sky-500/30" />
            <span className="w-0.5 flex-1 my-1 border-l-2 border-dashed border-slate-300 dark:border-slate-600" />
            <MapPin
              className={`w-4 h-4 shrink-0 ${
                isVet ? 'text-emerald-500' : 'text-orange-500'
              }`}
            />
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Điểm xuất phát
              </span>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                {originLabel}
              </p>
            </div>
            <div className="border-t border-slate-100 dark:border-slate-700/70 pt-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Điểm đến
              </span>
              <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                {destination.name}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {destination.address}
              </p>
            </div>
          </div>
        </div>

        {/* Travel Mode Switcher (Xe máy / Ô tô / Đi bộ) */}
        <div className="grid grid-cols-3 gap-1.5">
          {TRAVEL_MODES.map((m) => {
            const Icon = m.icon;
            const active = travelMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                disabled={isNavigating}
                onClick={() => onChangeTravelMode && onChangeTravelMode(m.id)}
                className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-teal-700 text-white border-teal-700 shadow-sm shadow-teal-700/25'
                    : 'bg-white dark:bg-[#162136] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Route Summary & Steps Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin">
        {loading ? (
          <div className="py-12 text-center space-y-2.5 text-slate-500 dark:text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto" />
            <p className="text-xs font-semibold">Đang tính toán tuyến đường tối ưu tại Hà Nội...</p>
          </div>
        ) : error ? (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Không tải được hướng dẫn chi tiết</span>
            </div>
            <p className="leading-relaxed">{error}</p>
            <a
              href={externalGoogleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs"
            >
              <span>Mở trực tiếp trên Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        ) : routeData ? (
          <>
            {/* Active Live Navigation Status Card OR Google Maps Route Preview Summary */}
            {isNavigating && navProgress ? (
              <div className="rounded-2xl bg-[#0d5c52] text-white shadow-lg border border-teal-500/30 overflow-hidden">
                <div className="p-3.5 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <CurrentNavIcon className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-teal-200 uppercase tracking-wide">
                      {navProgress.arrived
                        ? 'Đã đến điểm đến'
                        : `Còn ${navProgress.distanceToTurnText}`}
                    </p>
                    <p className="text-sm font-extrabold leading-snug mt-0.5">
                      {navProgress.arrived
                        ? `Bạn đã tới ${destination.name}`
                        : navProgress.currentStep?.instruction}
                    </p>
                  </div>
                </div>

                <div className="px-3.5 py-2.5 bg-white dark:bg-[#111928] text-slate-900 dark:text-white flex items-center justify-between gap-2 border-t border-teal-800/30">
                  <div>
                    <p className="text-base font-black text-emerald-700 dark:text-emerald-400 leading-tight">
                      {navProgress.remainingDurationText}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {navProgress.remainingDistanceText} • Đến lúc {navProgress.etaClock}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onToggleVoice && (
                      <button
                        type="button"
                        onClick={onToggleVoice}
                        title={voiceEnabled ? 'Tắt đọc chỉ đường' : 'Bật đọc chỉ đường tiếng Việt'}
                        className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                      >
                        {voiceEnabled ? (
                          <Volume2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onStopNavigation}
                      className="px-3.5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Thoát</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-teal-50/90 via-white to-sky-50/70 dark:from-teal-950/40 dark:via-[#141f33] dark:to-slate-900 border border-teal-200/80 dark:border-teal-500/30 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-black text-emerald-700 dark:text-emerald-400 leading-none">
                        {routeData.durationText}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        ({routeData.distanceText})
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                      <span>
                        Đến nơi lúc <strong>{routeData.etaClock}</strong> • Tuyến đường nhanh nhất
                      </span>
                    </p>
                  </div>
                </div>

                {/* Alternative Route Selector Pills (when OSRM returns > 1 route) */}
                {routes.length > 1 && onSelectRoute && (
                  <div className="flex items-center gap-1.5">
                    {routes.map((rt, idx) => {
                      const active = idx === selectedRouteIndex;
                      return (
                        <button
                          key={rt.id}
                          type="button"
                          onClick={() => onSelectRoute(idx)}
                          className={`flex-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                              : 'bg-white dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                          }`}
                        >
                          <Route className="w-3 h-3 shrink-0" />
                          <span>
                            Tuyến {idx + 1}: {rt.durationText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Prominent Google Maps Teal "Bắt đầu" Live Navigation CTA */}
                {onStartNavigation && (
                  <button
                    type="button"
                    onClick={onStartNavigation}
                    className="w-full py-2.5 px-4 rounded-full bg-teal-700 hover:bg-teal-800 active:scale-[0.98] text-white text-sm font-extrabold shadow-md shadow-teal-700/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Navigation className="w-4 h-4 fill-current" />
                    <span>Bắt đầu dẫn đường trực tiếp</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onBookSpa && onBookSpa(destination)}
                    className={`py-2 px-3 rounded-xl text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
                      isVet
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-orange-500 hover:bg-orange-600'
                    }`}
                  >
                    <CalendarCheck className="w-3.5 h-3.5" />
                    <span>Đặt lịch ngay</span>
                  </button>
                  <a
                    href={externalGoogleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5 text-sky-500" />
                  </a>
                </div>
              </div>
            )}

            {/* Turn-by-Turn Steps List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Hướng dẫn từng chặng ({routeData.steps.length} bước)
                </h4>
                <span className="text-[10px] text-slate-400">
                  {isNavigating ? 'Tự động cập nhật' : 'Chạm bước để xem ngã rẽ'}
                </span>
              </div>

              <ol className="space-y-1.5">
                {routeData.steps.map((step, index) => {
                  const StepIcon = getManeuverIcon(step.maneuverType, step.modifier);
                  const isActive = currentHighlightedStepId === step.id;
                  const isLast = index === routeData.steps.length - 1;

                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        onClick={() => onSelectStep && onSelectStep(step)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                          isActive
                            ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-500 shadow-xs'
                            : 'bg-white dark:bg-[#111928] hover:bg-slate-50 dark:hover:bg-[#162136] border-slate-200/80 dark:border-slate-800'
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isLast
                              ? isVet
                                ? 'bg-emerald-500 text-white'
                                : 'bg-orange-500 text-white'
                              : isActive
                              ? 'bg-teal-700 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <StepIcon className="w-4 h-4" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug">
                            {step.instruction}
                          </p>
                          {!isLast && step.distanceMeters > 0 && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Đi tiếp {step.distanceText}
                            </p>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default DirectionsPanel;
