import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  createNavigationArrowIcon,
  createRouteEtaLabelIcon,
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
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  RotateCcw,
  Flag,
  Volume2,
  VolumeX,
  LocateFixed,
} from 'lucide-react';

const getHudManeuverIcon = (step) => {
  if (!step) return ArrowUp;
  const type = step.maneuverType || '';
  const mod = step.modifier || '';
  if (type === 'arrive') return Flag;
  if (mod === 'uturn' || type === 'roundabout' || type === 'rotary') return RotateCcw;
  if (mod.includes('left')) return CornerUpLeft;
  if (mod.includes('right')) return CornerUpRight;
  return ArrowUp;
};

// Subcomponent to handle flyTo, fitBounds, live navigation camera tracking, and user drag detection
const MapController = ({
  center,
  zoom,
  routeBounds,
  isNavigating,
  followCamera,
  navPosition,
  onUserDragMap,
}) => {
  const map = useLeafletMap();
  const onUserDragMapRef = useRef(onUserDragMap);

  useEffect(() => {
    onUserDragMapRef.current = onUserDragMap;
  }, [onUserDragMap]);

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => clearTimeout(timer);
  }, [map]);

  // Detect manual drag while navigating so user can freely pan & later tap "Về giữa"
  useEffect(() => {
    if (!isNavigating) return;
    const handleDragStart = () => {
      if (onUserDragMapRef.current) onUserDragMapRef.current();
    };
    map.on('dragstart', handleDragStart);
    return () => {
      map.off('dragstart', handleDragStart);
    };
  }, [map, isNavigating]);

  // Smooth camera tracking during Active Turn-by-Turn Navigation
  useEffect(() => {
    if (isNavigating && followCamera && navPosition?.lat && navPosition?.lng) {
      const targetZoom = Math.max(map.getZoom(), 17);
      map.setView([navPosition.lat, navPosition.lng], targetZoom, {
        animate: true,
        duration: 0.45,
      });
    }
  }, [isNavigating, followCamera, navPosition?.lat, navPosition?.lng, map]);

  // Fit route preview bounds when not actively navigating
  useEffect(() => {
    if (!isNavigating && routeBounds && routeBounds.length === 2) {
      map.fitBounds(routeBounds, { padding: [55, 55], maxZoom: 17, animate: true });
    }
  }, [isNavigating, routeBounds, map]);

  // Standard center/zoom transitions when not navigating
  useEffect(() => {
    if (!isNavigating && center && center[0] && center[1]) {
      map.flyTo(center, zoom, { duration: 0.9 });
    }
  }, [isNavigating, center?.[0], center?.[1], zoom, map]);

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
  routes = [],
  selectedRouteIndex = 0,
  onSelectRoute,
  activeStepLocation = null,
  isNavigating = false,
  navProgress = null,
  navPosition = null,
  followCamera = true,
  onUserDragMap,
  onRecenterNav,
  onStartNavigation,
  onStopNavigation,
  voiceEnabled = true,
  onToggleVoice,
  navUseDemoDrive = true,
  onToggleNavDemoDrive,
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

  const navHeadingRounded = Math.round((navProgress?.heading || 0) / 3) * 3;
  const navArrowIcon = useMemo(
    () => createNavigationArrowIcon(navHeadingRounded),
    [navHeadingRounded]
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

  // Normalize routes list for preview rendering
  const previewRoutes = useMemo(() => {
    if (routes && routes.length > 0) return routes;
    return routeData ? [routeData] : [];
  }, [routes, routeData]);

  const HudStepIcon = getHudManeuverIcon(navProgress?.currentStep);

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
          isNavigating={isNavigating}
          followCamera={followCamera}
          navPosition={navPosition}
          onUserDragMap={onUserDragMap}
        />

        {/* Basemap: Clean Google Maps (ẩn POI nhiễu) hoặc Google Maps đầy đủ */}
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

        {!isNavigating && <ZoomControl position="bottomright" />}

        {/* Allowed Range Circle (hidden during focused live navigation) */}
        {userLocation && !isNavigating && (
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

        {/* GPS Accuracy Halo */}
        {userLocation &&
          !isNavigating &&
          gpsAccuracy &&
          gpsAccuracy > 10 &&
          gpsAccuracy < radiusMeters && (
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

        {/* ROUTE PREVIEW: Primary + Alternative Routes with Google-Maps-style Floating ETA Pills */}
        {!isNavigating &&
          previewRoutes.length > 0 &&
          previewRoutes.map((rt, idx) => {
            const isSelected = idx === selectedRouteIndex;
            if (isSelected) return null; // draw selected route last so it stays on top
            return (
              <React.Fragment key={rt.id || `alt-${idx}`}>
                <Polyline
                  positions={rt.coordinates}
                  eventHandlers={{
                    click: () => onSelectRoute && onSelectRoute(idx),
                  }}
                  pathOptions={{
                    color: '#3b82f6',
                    weight: 7,
                    opacity: 0.55,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                />
                <Polyline
                  positions={rt.coordinates}
                  eventHandlers={{
                    click: () => onSelectRoute && onSelectRoute(idx),
                  }}
                  pathOptions={{
                    color: '#bfdbfe',
                    weight: 3.5,
                    opacity: 0.95,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                />
                {rt.midPoint && (
                  <LeafletMarker
                    position={rt.midPoint}
                    icon={createRouteEtaLabelIcon(rt.durationText, false)}
                    zIndexOffset={820}
                    eventHandlers={{
                      click: () => onSelectRoute && onSelectRoute(idx),
                    }}
                  />
                )}
              </React.Fragment>
            );
          })}

        {/* Selected Primary Preview Route (on top) */}
        {!isNavigating && routeData?.coordinates && routeData.coordinates.length > 1 && (
          <>
            <Polyline
              positions={routeData.coordinates}
              pathOptions={{
                color: '#312e81',
                weight: routeData.mode === 'foot' ? 6.5 : 9,
                opacity: 0.88,
                lineCap: 'round',
                lineJoin: 'round',
                dashArray: routeData.mode === 'foot' ? '2 10' : undefined,
              }}
            />
            <Polyline
              positions={routeData.coordinates}
              pathOptions={{
                color: '#4f46e5',
                weight: routeData.mode === 'foot' ? 3.5 : 5,
                opacity: 1,
                lineCap: 'round',
                lineJoin: 'round',
                dashArray: routeData.mode === 'foot' ? '2 10' : undefined,
              }}
            />
            {routeData.midPoint && (
              <LeafletMarker
                position={routeData.midPoint}
                icon={createRouteEtaLabelIcon(routeData.durationText, true)}
                zIndexOffset={860}
              />
            )}
          </>
        )}

        {/* ACTIVE LIVE NAVIGATION: Traveled (muted gray-blue) vs Remaining (vivid indigo-blue) */}
        {isNavigating && navProgress && (
          <>
            {navProgress.traveledCoords && navProgress.traveledCoords.length > 1 && (
              <Polyline
                positions={navProgress.traveledCoords}
                pathOptions={{
                  color: '#94a3b8',
                  weight: 6,
                  opacity: 0.65,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
            )}
            {navProgress.remainingCoords && navProgress.remainingCoords.length > 1 && (
              <>
                <Polyline
                  positions={navProgress.remainingCoords}
                  pathOptions={{
                    color: '#312e81',
                    weight: routeData?.mode === 'foot' ? 7 : 10,
                    opacity: 0.9,
                    lineCap: 'round',
                    lineJoin: 'round',
                    dashArray: routeData?.mode === 'foot' ? '2 10' : undefined,
                  }}
                />
                <Polyline
                  positions={navProgress.remainingCoords}
                  pathOptions={{
                    color: '#4f46e5',
                    weight: routeData?.mode === 'foot' ? 4 : 5.5,
                    opacity: 1,
                    lineCap: 'round',
                    lineJoin: 'round',
                    dashArray: routeData?.mode === 'foot' ? '2 10' : undefined,
                  }}
                />
              </>
            )}
          </>
        )}

        {/* Highlighted Turn Step Intersection Marker */}
        {!isNavigating && activeStepLocation && (
          <CircleMarker
            center={activeStepLocation}
            radius={8}
            pathOptions={{
              color: '#ffffff',
              weight: 3,
              fillColor: '#4f46e5',
              fillOpacity: 1,
            }}
          />
        )}

        {/* Rotating Blue Navigation Arrow Marker (Active Navigation) OR Static User Dot */}
        {isNavigating && navPosition ? (
          <LeafletMarker
            position={[navPosition.lat, navPosition.lng]}
            icon={navArrowIcon}
            zIndexOffset={1150}
          />
        ) : (
          userLocation &&
          (showUserPin || Boolean(routeData)) && (
            <LeafletMarker
              position={[userLocation.lat, userLocation.lng]}
              icon={userIcon}
              zIndexOffset={900}
            />
          )
        )}

        {/* Highlighted Pet Spa & Veterinary Clinic Markers */}
        {spas.map((spa) => (
          <PetMarker
            key={spa.id}
            spa={spa}
            isSelected={selectedSpa?.id === spa.id}
            showLabel={!isNavigating && (focusMode || selectedSpa?.id === spa.id)}
            onClick={onSelectSpa}
            onBook={onBookSpa}
            onGetDirections={onGetDirections}
          />
        ))}
      </MapContainer>

      {/* ==================================================================== */}
      {/* ACTIVE GOOGLE MAPS TURN-BY-TURN NAVIGATION HUD OVERLAY               */}
      {/* ==================================================================== */}
      {!hideOverlays && isNavigating && navProgress && (
        <>
          {/* TOP DARK-TEAL MANEUVER BANNER (Matching Google Maps Screenshot 2) */}
          <div className="absolute top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[440px] z-[1005] pointer-events-auto animate-scale-up">
            <div className="rounded-2xl bg-[#0d5c52] text-white shadow-2xl border border-teal-300/25 overflow-hidden">
              <div className="px-4 py-3.5 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <HudStepIcon className="w-6 h-6 text-white stroke-[2.5]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-base sm:text-lg font-extrabold leading-tight truncate">
                    {navProgress.arrived
                      ? 'Bạn đã đến điểm đến!'
                      : navProgress.currentStep?.instruction || 'Đi theo tuyến đường'}
                  </p>
                  <p className="text-xs font-semibold text-teal-100 mt-0.5 truncate">
                    {navProgress.arrived
                      ? selectedSpa?.name || 'Đã hoàn tất hành trình'
                      : `Còn ${navProgress.distanceToTurnText}${
                          selectedSpa?.name ? ` • Đích: ${selectedSpa.name}` : ''
                        }`}
                  </p>
                </div>
              </div>

              {!navProgress.arrived && navProgress.nextStep && (
                <div className="px-4 py-1.5 bg-[#08453d] border-t border-white/10 text-[11px] font-semibold text-teal-100 flex items-center gap-2 truncate">
                  <span className="uppercase tracking-wider text-[10px] text-teal-300 font-extrabold shrink-0">
                    Sau đó
                  </span>
                  <span className="truncate">{navProgress.nextStep.instruction}</span>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT-SIDE FLOATING ACTION BUTTONS (Voice + GPS/Demo Switcher) */}
          <div className="absolute bottom-24 right-3.5 z-[1005] pointer-events-auto flex flex-col items-end gap-2">
            {onToggleVoice && (
              <button
                type="button"
                onClick={onToggleVoice}
                title={voiceEnabled ? 'Tắt giọng nói chỉ đường' : 'Bật giọng nói chỉ đường'}
                className="w-11 h-11 rounded-full bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 shadow-lg flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              >
                {voiceEnabled ? (
                  <Volume2 className="w-5 h-5 text-teal-700" />
                ) : (
                  <VolumeX className="w-5 h-5 text-slate-400" />
                )}
              </button>
            )}

            {onToggleNavDemoDrive && (
              <button
                type="button"
                onClick={onToggleNavDemoDrive}
                title={
                  navUseDemoDrive
                    ? 'Đang chạy lộ trình mô phỏng theo đường Hà Nội. Nhấn để chuyển sang GPS thực tế'
                    : 'Đang dùng GPS thực tế. Nhấn để chạy thử tự động theo tuyến đường'
                }
                className={`px-3 py-2 rounded-full text-[11px] font-extrabold shadow-lg border flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                  navUseDemoDrive
                    ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-300'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-400'
                }`}
              >
                <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />
                <span>{navUseDemoDrive ? 'Chạy thử lộ trình' : 'GPS thực tế'}</span>
              </button>
            )}
          </div>

          {/* BOTTOM-LEFT FLOATING "▲ Về giữa" RECENTER PILL (Matching Google Maps Screenshot 2) */}
          <div className="absolute bottom-24 left-3.5 z-[1005] pointer-events-auto">
            <button
              type="button"
              onClick={onRecenterNav}
              className={`px-3.5 py-2 rounded-full bg-white hover:bg-slate-50 text-teal-800 text-xs font-extrabold shadow-lg border flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                followCamera
                  ? 'border-slate-200 opacity-90'
                  : 'border-teal-500 ring-2 ring-teal-500/30 animate-pulse'
              }`}
            >
              <LocateFixed className="w-4 h-4 text-teal-700 shrink-0" />
              <span>Về giữa</span>
            </button>
          </div>

          {/* BOTTOM SUMMARY BAR: Remaining Time, Distance, ETA Clock & Red "Thoát" Button */}
          <div className="absolute bottom-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[440px] z-[1005] pointer-events-auto animate-scale-up">
            <div className="rounded-2xl bg-white/98 dark:bg-slate-900/96 backdrop-blur-md border border-slate-200 dark:border-slate-700 px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xl font-black text-emerald-700 dark:text-emerald-400 leading-none">
                  {navProgress.remainingDurationText}
                </p>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1 truncate">
                  {navProgress.remainingDistanceText} • {navProgress.etaClock}
                </p>
              </div>

              <button
                type="button"
                onClick={onStopNavigation}
                className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-extrabold shadow-md shadow-rose-600/25 transition-all cursor-pointer shrink-0"
              >
                Thoát
              </button>
            </div>
          </div>
        </>
      )}

      {/* ==================================================================== */}
      {/* STANDARD EXPLORATION & ROUTE PREVIEW OVERLAYS (When !isNavigating)   */}
      {/* ==================================================================== */}
      {!hideOverlays && !isNavigating && (
        <>
          {/* TOP LEFT: Real-Time GPS Tracking Controls */}
          <div className="absolute top-3.5 left-3.5 z-[1000] pointer-events-auto flex flex-wrap items-center gap-2 max-w-[calc(100%-24px)]">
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

          {/* Floating Preview Card for Selected Spa / Vet Clinic (hidden on mobile when route preview bar is open so they don't overlap) */}
          {selectedSpa && (
            <div
              className={`absolute bottom-16 left-3.5 right-3.5 sm:bottom-auto sm:left-auto sm:top-16 sm:right-4 z-[1000] pointer-events-auto sm:max-w-[260px] animate-scale-up ${
                routeData ? 'hidden sm:block' : 'block'
              }`}
            >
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

          {/* Active Route Preview Card on Map (Google Maps Screenshot 1 Style: ETA + Teal "▲ Bắt đầu" Button) */}
          {routeData && (
            <div className="absolute bottom-16 left-3.5 right-3.5 sm:right-auto z-[1001] pointer-events-auto animate-scale-up">
              <div className="flex flex-wrap items-center justify-between sm:justify-start gap-3 px-4 py-2.5 rounded-2xl bg-white/98 dark:bg-slate-900/95 text-slate-900 dark:text-white shadow-2xl border border-slate-200 dark:border-slate-700">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-black text-emerald-700 dark:text-emerald-400">
                      {routeData.durationText}
                    </span>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      ({routeData.distanceText})
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Đến nơi lúc {routeData.etaClock}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {onStartNavigation && (
                    <button
                      type="button"
                      onClick={onStartNavigation}
                      className="px-4 py-2 rounded-full bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-xs font-extrabold shadow-md shadow-teal-700/25 inline-flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5 fill-current" />
                      <span>Bắt đầu</span>
                    </button>
                  )}
                  {onClearDirections && (
                    <button
                      type="button"
                      onClick={onClearDirections}
                      title="Đóng chỉ đường"
                      className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* BOTTOM LEFT: Live Range & Highlighted Facilities Legend */}
          <div className="absolute bottom-4 left-3.5 z-[1000] pointer-events-auto">
            <div className="flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-900/92 backdrop-blur-md border border-slate-700/80 text-white text-[11px] font-semibold shadow-xl">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500 ring-2 ring-white/80" />
                <span>
                  Pet Spa: <strong className="text-orange-400">{spaCount}</strong>
                </span>
              </span>
              <span className="text-slate-600">|</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white/80" />
                <span>
                  Thú y: <strong className="text-emerald-400">{vetCount}</strong>
                </span>
              </span>
              <span className="text-slate-600 hidden sm:inline">|</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-slate-300">
                <Crosshair className="w-3 h-3 text-sky-400" />
                <span>
                  Hà Nội • Phạm vi: <strong className="text-white">{radiusLabel}</strong>
                </span>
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
