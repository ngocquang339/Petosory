import React, { useEffect, useMemo, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import {
  MapContainer,
  TileLayer,
  Marker as LeafletMarker,
  Circle,
  CircleMarker,
  Polyline,
  ZoomControl,
  useMap as useLeafletMap,
} from 'react-leaflet';
import PetMarker from './Marker';
import {
  createUserLocationIcon,
  isVetLocation,
  HANOI_MAX_BOUNDS,
  HANOI_DEFAULT_COORDS,
} from '../../utils/maps';
import {
  RefreshCw,
  Radio,
  Eye,
  Layers,
  Crosshair,
  Navigation,
  Square,
  Sparkles,
  Route,
  X,
} from 'lucide-react';

// Subcomponent to trigger flyTo on center changes, fitBounds on route load, and invalidateSize on mount
const MapController = ({ center, zoom, routeBounds }) => {
  const map = useLeafletMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (routeBounds && routeBounds.length === 2) {
      map.fitBounds(routeBounds, { padding: [55, 55], maxZoom: 17, animate: true });
    }
  }, [routeBounds, map]);

  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.flyTo(center, zoom, { duration: 0.9 });
    }
  }, [center?.[0], center?.[1], zoom, map]);

  return null;
};

export const Map = ({
  center,
  zoom = 15,
  spas = [],
  selectedSpa,
  onSelectSpa,
  onBookSpa,
  onGetDirections,
  onClearDirections,
  routeData = null,
  activeStepLocation = null,
  userLocation = { lat: 21.0182, lng: 105.8245 },
  showUserPin = true,
  radiusMeters = 3000,
  onRefreshArea,
  onLocateUser,
  isLocating = false,
  isLiveTracking = false,
  onToggleLiveTracking,
  isSimulatingMove = false,
  onToggleSimulateMove,
  lastUpdatedText = '',
  gpsAccuracy = null,
  hideOverlays = false,
  className = 'h-[550px] min-h-[500px] w-full',
}) => {
  // Default Focus Mode ON: uses clean CartoDB Voyager basemap (strips noisy karaoke/cafe/restaurant POIs)
  // + muted backdrop so Orange Pet Spa & Emerald Vet Clinic markers stand out unmistakably.
  const [focusMode, setFocusMode] = useState(true);

  const mapCenter =
    center ||
    (userLocation
      ? [userLocation.lat, userLocation.lng]
      : [HANOI_DEFAULT_COORDS.lat, HANOI_DEFAULT_COORDS.lng]);

  const userIcon = useMemo(
    () => createUserLocationIcon(isLiveTracking || isSimulatingMove),
    [isLiveTracking, isSimulatingMove]
  );

  // Count Spas vs Vet Clinics currently inside the allowed radius
  const { spaCount, vetCount } = useMemo(() => {
    let spaCnt = 0;
    let vetCnt = 0;
    spas.forEach((item) => {
      if (isVetLocation(item)) vetCnt += 1;
      else spaCnt += 1;
    });
    return { spaCount: spaCnt, vetCount: vetCnt };
  }, [spas]);

  const radiusLabel =
    radiusMeters < 1000
      ? `${radiusMeters}m`
      : `${(radiusMeters / 1000).toFixed(radiusMeters % 1000 === 0 ? 0 : 1)}km`;

  const selectedIsVet = selectedSpa ? isVetLocation(selectedSpa) : false;

  return (
    <div
      className={`relative isolate ${
        focusMode ? 'petosory-focus-map' : ''
      } ${className} min-h-[500px] w-full overflow-hidden transition-colors duration-200`}
    >
      <MapContainer
        key="pet-map-standard"
        center={mapCenter}
        zoom={zoom}
        minZoom={11}
        maxBounds={HANOI_MAX_BOUNDS}
        maxBoundsViscosity={0.92}
        scrollWheelZoom={true}
        zoomControl={false}
        style={{ height: '100%', minHeight: '500px', width: '100%' }}
      >
        <MapController
          center={mapCenter}
          zoom={zoom}
          routeBounds={routeData?.bounds || null}
        />

        {/* Basemap: Clean Google Maps (ẩn toàn bộ POI nhiễu như karaoke/cafe/quán ăn) hoặc Google Maps đầy đủ */}
        {focusMode ? (
          <TileLayer
            key="google-maps-clean-focus"
            attribution="&copy; Google Maps"
            url="https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&apistyle=s.t%3A2%7Cp.v%3Aoff"
            maxZoom={20}
          />
        ) : (
          <TileLayer
            key="google-maps-full"
            attribution="&copy; Google Maps"
            url="https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"
            maxZoom={20}
          />
        )}

        <ZoomControl position="bottomright" />

        {/* Allowed Range Circle (Phạm vi cho phép theo thời gian thực) */}
        {userLocation && (
          <Circle
            center={[userLocation.lat, userLocation.lng]}
            radius={radiusMeters || 1000}
            pathOptions={{
              color: isLiveTracking || isSimulatingMove ? '#10b981' : '#f97316',
              weight: 2,
              dashArray: '8 6',
              fillColor: isLiveTracking || isSimulatingMove ? '#a7f3d0' : '#fed7aa',
              fillOpacity: 0.16,
            }}
          />
        )}

        {/* GPS Accuracy Halo when live GPS provides accuracy */}
        {userLocation && gpsAccuracy && gpsAccuracy > 10 && gpsAccuracy < radiusMeters && (
          <Circle
            center={[userLocation.lat, userLocation.lng]}
            radius={gpsAccuracy}
            pathOptions={{
              color: '#0ea5e9',
              weight: 1,
              fillColor: '#38bdf8',
              fillOpacity: 0.12,
            }}
          />
        )}

        {/* Google Maps Style Dual-Layer Navigation Route Polyline */}
        {routeData?.coordinates && routeData.coordinates.length > 1 && (
          <>
            <Polyline
              positions={routeData.coordinates}
              pathOptions={{
                color: '#1d4ed8',
                weight: routeData.mode === 'foot' ? 6 : 8,
                opacity: 0.85,
                lineCap: 'round',
                lineJoin: 'round',
                dashArray: routeData.mode === 'foot' ? '2 10' : undefined,
              }}
            />
            <Polyline
              positions={routeData.coordinates}
              pathOptions={{
                color: '#3b82f6',
                weight: routeData.mode === 'foot' ? 3.5 : 4.5,
                opacity: 1,
                lineCap: 'round',
                lineJoin: 'round',
                dashArray: routeData.mode === 'foot' ? '2 10' : undefined,
              }}
            />
          </>
        )}

        {/* Highlighted Turn Step Intersection Marker */}
        {activeStepLocation && (
          <CircleMarker
            center={activeStepLocation}
            radius={8}
            pathOptions={{
              color: '#ffffff',
              weight: 3,
              fillColor: '#2563eb',
              fillOpacity: 1,
            }}
          />
        )}

        {/* Real-time User Location Pin (hiển thị khi ở Hà Nội, đang mô phỏng hoặc đang xem chỉ đường) */}
        {userLocation && (showUserPin || Boolean(routeData)) && (
          <LeafletMarker
            position={[userLocation.lat, userLocation.lng]}
            icon={userIcon}
            zIndexOffset={900}
          />
        )}

        {/* Highlighted Pet Spa & Veterinary Clinic Markers inside Allowed Range */}
        {spas.map((spa) => (
          <PetMarker
            key={spa.id}
            spa={spa}
            isSelected={selectedSpa?.id === spa.id}
            showLabel={focusMode || selectedSpa?.id === spa.id}
            onClick={onSelectSpa}
            onBook={onBookSpa}
            onGetDirections={onGetDirections}
          />
        ))}
      </MapContainer>

      {/* Floating Controls & Legend Overlay */}
      {!hideOverlays && (
        <>
          {/* TOP LEFT: Real-Time GPS Tracking Controls */}
          <div className="absolute top-3.5 left-3.5 z-[1000] pointer-events-auto flex flex-wrap items-center gap-2 max-w-[calc(100%-24px)]">
            {/* Live Real-time GPS Toggle */}
            <button
              type="button"
              onClick={onToggleLiveTracking || onLocateUser}
              disabled={isLocating}
              title="Bật/tắt cập nhật vị trí GPS theo thời gian thực (watchPosition)"
              className={`group flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-bold shadow-md backdrop-blur-md active:scale-95 transition-all cursor-pointer disabled:opacity-80 disabled:cursor-wait ${
                isLiveTracking
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-400 shadow-emerald-600/30'
                  : 'bg-white/95 hover:bg-white text-slate-800 border-slate-200/90 hover:border-sky-500 dark:bg-slate-900/92 dark:hover:bg-slate-800 dark:border-slate-700/80 dark:text-white'
              }`}
            >
              {isLiveTracking ? (
                <>
                  <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />
                  <span className="select-none">LIVE GPS • Đang theo dõi</span>
                </>
              ) : (
                <>
                  <span
                    className={`w-2.5 h-2.5 rounded-full transition-all ${
                      isLocating
                        ? 'bg-amber-400 animate-ping'
                        : 'bg-sky-500 shadow-xs shadow-sky-400/80 animate-pulse group-hover:scale-125'
                    }`}
                  />
                  <span className="select-none">
                    {isLocating ? 'Đang định vị...' : 'Theo dõi vị trí thực'}
                  </span>
                </>
              )}
            </button>

            {/* Quick Demo Walk button for easy testing on stationary desktop */}
            {onToggleSimulateMove && (
              <button
                type="button"
                onClick={onToggleSimulateMove}
                title="Mô phỏng người dùng di chuyển trên đường để xem bán kính & địa điểm cập nhật trực tiếp"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-bold shadow-md backdrop-blur-md active:scale-95 transition-all cursor-pointer ${
                  isSimulatingMove
                    ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-300 shadow-amber-500/30'
                    : 'bg-white/95 hover:bg-white text-slate-700 border-slate-200/90 hover:border-amber-400 dark:bg-slate-900/92 dark:hover:bg-slate-800 dark:border-slate-700/80 dark:text-slate-200'
                }`}
              >
                {isSimulatingMove ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span>Dừng mô phỏng</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-3.5 h-3.5 text-amber-500" />
                    <span className="hidden sm:inline">Mô phỏng di chuyển</span>
                  </>
                )}
              </button>
            )}

            {/* Focus Mode (Anti-Clutter) Toggle */}
            <button
              type="button"
              onClick={() => setFocusMode((prev) => !prev)}
              title={
                focusMode
                  ? 'Đang bật chế độ tập trung (ẩn điểm nhiễu). Nhấn để chuyển sang bản đồ Google chi tiết'
                  : 'Đang xem bản đồ Google đầy đủ. Nhấn để bật chế độ tập trung thú cưng'
              }
              className={`flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-bold shadow-md backdrop-blur-md active:scale-95 transition-all cursor-pointer ${
                focusMode
                  ? 'bg-slate-900/92 hover:bg-slate-800 text-orange-300 border-orange-500/50'
                  : 'bg-white/95 hover:bg-white text-slate-700 border-slate-200/90 dark:bg-slate-900/92 dark:text-slate-200 dark:border-slate-700/80'
              }`}
            >
              {focusMode ? (
                <>
                  <Eye className="w-3.5 h-3.5 text-orange-400" />
                  <span className="hidden md:inline">Tập trung (Không nhiễu)</span>
                </>
              ) : (
                <>
                  <Layers className="w-3.5 h-3.5 text-sky-500" />
                  <span className="hidden md:inline">Bản đồ chi tiết</span>
                </>
              )}
            </button>

            {/* Re-center / Refresh Area */}
            <button
              type="button"
              onClick={onRefreshArea}
              title="Quét lại & căn giữa khu vực hiện tại"
              className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/95 hover:bg-white text-slate-800 border border-slate-200 shadow-md dark:bg-slate-900/92 dark:hover:bg-slate-800 backdrop-blur-md dark:border-slate-700/80 dark:text-slate-100 active:scale-95 text-xs font-bold transition-all cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-orange-500" />
              <span className="hidden lg:inline">Quét lại</span>
            </button>
          </div>

          {/* Floating Preview Card for Selected Spa / Vet Clinic (Desktop top-right, Mobile compact bottom bar) */}
          {selectedSpa && (
            <div className="absolute bottom-16 left-3.5 right-3.5 sm:bottom-auto sm:left-auto sm:top-16 sm:right-4 z-[1000] pointer-events-auto sm:max-w-[260px] animate-scale-up">
              <div
                className={`p-3.5 rounded-2xl bg-white/96 dark:bg-slate-900/94 backdrop-blur-md border text-slate-800 dark:text-white shadow-xl space-y-1.5 ${
                  selectedIsVet
                    ? 'border-emerald-400/60 dark:border-emerald-500/50'
                    : 'border-orange-400/60 dark:border-orange-500/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
                      selectedIsVet
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
                    }`}
                  >
                    {selectedIsVet ? 'Phòng khám Thú y' : 'Pet Spa'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Mở cửa
                  </span>
                </div>

                <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {selectedSpa.name}
                </h4>

                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-300">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    {selectedSpa.distanceText || 'Gần bạn'}
                  </span>
                  <span>•</span>
                  <span className="text-amber-500 dark:text-amber-400 font-bold">
                    ★ {selectedSpa.rating}
                  </span>
                </div>

                <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => onGetDirections && onGetDirections(selectedSpa)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-sky-600 hover:bg-sky-700 cursor-pointer transition-colors inline-flex items-center justify-center gap-1"
                  >
                    <Route className="w-3.5 h-3.5" />
                    <span>Chỉ đường</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onBookSpa && onBookSpa(selectedSpa)}
                    className={`flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer transition-colors ${
                      selectedIsVet
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-orange-500 hover:bg-orange-600'
                    }`}
                  >
                    Đặt lịch ngay
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Active Route Quick Pill on Map (when route polyline is shown) */}
          {routeData && (
            <div className="absolute bottom-16 sm:bottom-16 left-3.5 z-[1001] pointer-events-auto animate-scale-up">
              <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-sky-600 text-white text-xs font-bold shadow-xl border border-sky-400/60">
                <Route className="w-4 h-4 shrink-0" />
                <span>{routeData.durationText}</span>
                <span className="opacity-70">•</span>
                <span>{routeData.distanceText}</span>
                {onClearDirections && (
                  <button
                    type="button"
                    onClick={onClearDirections}
                    title="Đóng chỉ đường"
                    className="ml-1 p-0.5 rounded-full hover:bg-white/20 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* BOTTOM LEFT: Live Range & Highlighted Facilities Legend */}
          <div className="absolute bottom-4 left-3.5 z-[1000] pointer-events-auto">
            <div className="flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-900/92 backdrop-blur-md border border-slate-700/80 text-white text-[11px] font-semibold shadow-xl">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500 ring-2 ring-white/80" />
                <span>Pet Spa: <strong className="text-orange-400">{spaCount}</strong></span>
              </span>
              <span className="text-slate-600">|</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white/80" />
                <span>Thú y: <strong className="text-emerald-400">{vetCount}</strong></span>
              </span>
              <span className="text-slate-600 hidden sm:inline">|</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-slate-300">
                <Crosshair className="w-3 h-3 text-sky-400" />
                <span>Hà Nội • Phạm vi: <strong className="text-white">{radiusLabel}</strong></span>
              </span>
              {(isLiveTracking || isSimulatingMove) && lastUpdatedText && (
                <>
                  <span className="text-slate-600 hidden md:inline">|</span>
                  <span className="hidden md:inline-flex items-center gap-1 text-emerald-300">
                    <Sparkles className="w-3 h-3" />
                    <span>Cập nhật {lastUpdatedText}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
export default Map;
