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
} from 'lucide-react';
import { isVetLocation } from '../../utils/maps';
import { getGoogleMapsDirectionsUrl } from '../../utils/routing';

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
  loading = false,
  error = null,
  activeStepId = null,
  onSelectStep,
  onClose,
  onBookSpa,
}) => {
  if (!destination) return null;

  const isVet = isVetLocation(destination);
  const externalGoogleUrl = getGoogleMapsDirectionsUrl(origin, destination, travelMode);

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
              isVet
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                : 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
            }`}
          >
            {isVet ? 'Chỉ đường Thú y' : 'Chỉ đường Pet Spa'}
          </span>
        </div>

        {/* Origin -> Destination Card (Google Maps Style) */}
        <div className="p-3 rounded-2xl bg-white dark:bg-[#162136] border border-slate-200 dark:border-slate-700/80 shadow-xs flex items-stretch gap-3">
          {/* Vertical connector dots */}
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
                onClick={() => onChangeTravelMode && onChangeTravelMode(m.id)}
                className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600 shadow-sm shadow-sky-600/25'
                    : 'bg-white dark:bg-[#162136] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400'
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
            <Loader2 className="w-7 h-7 animate-spin text-sky-500 mx-auto" />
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
            {/* ETA & Distance Summary Banner */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 to-blue-50/70 dark:from-sky-950/50 dark:to-slate-900 border border-sky-200/80 dark:border-sky-500/30 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span className="text-xl font-black text-sky-700 dark:text-sky-300">
                    {routeData.durationText}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                  <Route className="w-3.5 h-3.5 text-slate-400" />
                  <span>{routeData.distanceText}</span>
                </div>
              </div>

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

            {/* Turn-by-Turn Steps List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Hướng dẫn từng chặng ({routeData.steps.length} bước)
                </h4>
                <span className="text-[10px] text-slate-400">Chạm bước để xem ngã rẽ</span>
              </div>

              <ol className="space-y-1.5">
                {routeData.steps.map((step, index) => {
                  const StepIcon = getManeuverIcon(step.maneuverType, step.modifier);
                  const isActive = activeStepId === step.id;
                  const isLast = index === routeData.steps.length - 1;

                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        onClick={() => onSelectStep && onSelectStep(step)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                          isActive
                            ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-400 dark:border-sky-500 shadow-xs'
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
                              ? 'bg-sky-600 text-white'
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
