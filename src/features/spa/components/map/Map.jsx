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
  createUnrelatedPoiIcon,
  createClusterIcon,
  UNRELATED_HANOI_POIS,
  isVetLocation,
  HANOI_MAX_BOUNDS,
  HANOI_DEFAULT_COORDS,
} from '@/shared/utils/maps';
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
  Compass,
  Sun,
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

// Subcomponent to handle flyTo, fitBounds, live navigation camera tracking, zoom/pan events & cluster fly
const MapController = ({
  center,
  zoom,
  routeBounds,
  isNavigating,
  followCamera,
  navPosition,
  onUserDragMap,
  onViewportChange,
  clusterFlyTarget,
  onClusterFlyDone,
}) => {
  const map = useLeafletMap();
  const onUserDragMapRef = useRef(onUserDragMap);
  const onViewportChangeRef = useRef(onViewportChange);
  const lastProgrammaticRef = useRef(0);

  useEffect(() => {
    onUserDragMapRef.current = onUserDragMap;
  }, [onUserDragMap]);

  useEffect(() => {
    onViewportChangeRef.current = onViewportChange;
  }, [onViewportChange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => clearTimeout(timer);
  }, [map]);

  // Listen to zoomend / dragend / moveend for clustering (MP06) & "Tìm khu vực này" (MP05)
  useEffect(() => {
    const emitViewport = (userInitiated) => {
      const c = map.getCenter();
      if (onViewportChangeRef.current) {
        onViewportChangeRef.current({
          lat: c.lat,
          lng: c.lng,
          zoom: map.getZoom(),
          userInitiated,
        });
      }
    };
    const handleDragEnd = () => emitViewport(true);
    const handleZoomEnd = () => {
      const isRecentProgrammatic = Date.now() - lastProgrammaticRef.current < 1100;
      emitViewport(!isRecentProgrammatic);
    };
    map.on('dragend', handleDragEnd);
    map.on('zoomend', handleZoomEnd);
    return () => {
      map.off('dragend', handleDragEnd);
      map.off('zoomend', handleZoomEnd);
    };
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

  // Cluster click zoom-in
  useEffect(() => {
    if (clusterFlyTarget && clusterFlyTarget.lat && clusterFlyTarget.lng) {
      lastProgrammaticRef.current = Date.now();
      map.setView([clusterFlyTarget.lat, clusterFlyTarget.lng], clusterFlyTarget.zoom || 15, {
        animate: true,
      });
      if (onClusterFlyDone) onClusterFlyDone();
    }
  }, [clusterFlyTarget, map, onClusterFlyDone]);

  // Smooth camera tracking during Active Turn-by-Turn Navigation
  useEffect(() => {
    if (isNavigating && followCamera && navPosition?.lat && navPosition?.lng) {
      lastProgrammaticRef.current = Date.now();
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
      lastProgrammaticRef.current = Date.now();
      map.fitBounds(routeBounds, { padding: [55, 55], maxZoom: 17, animate: true });
    }
  }, [isNavigating, routeBounds, map]);

  // Standard center/zoom transitions when not navigating
  useEffect(() => {
    if (!isNavigating && center && center[0] && center[1]) {
      lastProgrammaticRef.current = Date.now();
      map.flyTo(center, zoom, { duration: 0.55 });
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
  navUseDemoDrive = false,
  onToggleNavDemoDrive,
  gpsSignalState = 'idle',
  isRerouting = false,
  isCompassActive = false,
  wakeLockActive = false,
  userLocation = { lat: 21.0182, lng: 105.8245 },
  showUserPin = true,
  radiusMeters = 3000,
  onRefreshArea,
  onSearchThisArea,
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
  const [currentZoom, setCurrentZoom] = useState(zoom);
  const [pendingViewportCenter, setPendingViewportCenter] = useState(null);
  const [selectedUnrelatedPoi, setSelectedUnrelatedPoi] = useState(null);
  const [hoveredSpa, setHoveredSpa] = useState(null);
  const [clusterFlyTarget, setClusterFlyTarget] = useState(null);

  useEffect(() => {
    setCurrentZoom(zoom);
  }, [zoom]);

  // Deduplicate spas strictly by ID so continuous pan/zoom never creates duplicate markers (MP05)
  const uniqueSpas = useMemo(() => {
    const seen = new Set();
    return (spas || []).filter((s) => {
      if (!s?.id || seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [spas]);

  // Smart spatial clustering when zoomed out (zoom <= 12) in high-density areas (MP06)
  const { clusteredGroups, singleMarkers } = useMemo(() => {
    if (currentZoom > 12 || uniqueSpas.length < 2) {
      return { clusteredGroups: [], singleMarkers: uniqueSpas };
    }
    const cellSize = currentZoom <= 11 ? 0.04 : 0.024;
    const buckets = new globalThis.Map();
    for (const spa of uniqueSpas) {
      const gx = Math.floor(spa.lat / cellSize);
      const gy = Math.floor(spa.lng / cellSize);
      const key = `${gx}_${gy}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(spa);
    }
    const clusters = [];
    const singles = [];
    for (const [key, items] of buckets.entries()) {
      if (items.length >= 2) {
        const avgLat = items.reduce((sum, s) => sum + s.lat, 0) / items.length;
        const avgLng = items.reduce((sum, s) => sum + s.lng, 0) / items.length;
        const vCount = items.filter((s) => isVetLocation(s)).length;
        clusters.push({
          id: `cluster-${key}`,
          lat: avgLat,
          lng: avgLng,
          count: items.length,
          spaCount: items.length - vCount,
          vetCount: vCount,
          items,
        });
      } else {
        singles.push(items[0]);
      }
    }
    return { clusteredGroups: clusters, singleMarkers: singles };
  }, [uniqueSpas, currentZoom]);

  const unrelatedPoiIcons = useMemo(
    () => UNRELATED_HANOI_POIS.map((poi) => ({ poi, icon: createUnrelatedPoiIcon(poi) })),
    []
  );

  const activePreviewSpa = hoveredSpa || selectedSpa;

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
    uniqueSpas.forEach((item) => {
      if (isVetLocation(item)) vetCnt += 1;
      else spaCnt += 1;
    });
    return { spaCount: spaCnt, vetCount: vetCnt };
  }, [uniqueSpas]);

  const radiusLabel =
    radiusMeters < 1000
      ? `${radiusMeters}m`
      : `${(radiusMeters / 1000).toFixed(radiusMeters % 1000 === 0 ? 0 : 1)}km`;

  const selectedIsVet = activePreviewSpa ? isVetLocation(activePreviewSpa) : false;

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
          onViewportChange={(vp) => {
            setCurrentZoom(vp.zoom);
            if (vp.userInitiated && !isNavigating) {
              setPendingViewportCenter({ lat: vp.lat, lng: vp.lng });
            }
          }}
          clusterFlyTarget={clusterFlyTarget}
          onClusterFlyDone={() => setClusterFlyTarget(null)}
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

        {/* Muted Unrelated POIs on lower z-index layer (MP01 & MP03 — info only, NO booking button) */}
        {!isNavigating &&
          unrelatedPoiIcons.map(({ poi, icon }) => (
            <LeafletMarker
              key={poi.id}
              position={[poi.lat, poi.lng]}
              icon={icon}
              zIndexOffset={-200}
              eventHandlers={{
                click: () => {
                  setSelectedUnrelatedPoi(poi);
                  setHoveredSpa(null);
                },
              }}
            />
          ))}

        {/* Smart Cluster Badges when zoomed out in dense areas (MP06) */}
        {clusteredGroups.map((cluster) => (
          <LeafletMarker
            key={cluster.id}
            position={[cluster.lat, cluster.lng]}
            icon={createClusterIcon(cluster.count, cluster.spaCount, cluster.vetCount)}
            zIndexOffset={700}
            eventHandlers={{
              click: () => {
                setClusterFlyTarget({ lat: cluster.lat, lng: cluster.lng, zoom: 15 });
              },
            }}
          />
        ))}

        {/* Highlighted Pet Spa & Veterinary Clinic Markers (Deduplicated) */}
        {singleMarkers.map((spa) => (
          <PetMarker
            key={spa.id}
            spa={spa}
            isSelected={selectedSpa?.id === spa.id}
            showLabel={!isNavigating && (focusMode || selectedSpa?.id === spa.id)}
            onClick={(s) => {
              setSelectedUnrelatedPoi(null);
              setHoveredSpa(null);
              onSelectSpa && onSelectSpa(s);
            }}
            onHover={(s) => {
              setSelectedUnrelatedPoi(null);
              setHoveredSpa(s);
            }}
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

              {isRerouting && (
                <div
                  data-testid="nav-rerouting-banner"
                  className="px-4 py-2 bg-amber-500/95 text-slate-950 text-xs font-extrabold flex items-center gap-2 border-t border-amber-300/60"
                >
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>Phát hiện lệch tuyến — đang tính lại lộ trình mới...</span>
                </div>
              )}

              {!isRerouting && !navProgress.arrived && navProgress.nextStep && (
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
          <div className="absolute bottom-32 sm:bottom-24 right-3.5 z-[1005] pointer-events-auto flex flex-col items-end gap-2">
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
                data-testid="nav-mode-toggle-btn"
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
                <span>
                  {navUseDemoDrive
                    ? 'Chạy thử lộ trình'
                    : gpsSignalState === 'searching'
                    ? 'Đang bắt GPS...'
                    : 'GPS thực tế'}
                </span>
              </button>
            )}
          </div>

          {/* BOTTOM-LEFT FLOATING "▲ Về giữa" RECENTER PILL (Matching Google Maps Screenshot 2) */}
          <div className="absolute bottom-32 sm:bottom-24 left-3.5 z-[1005] pointer-events-auto">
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

          {/* BOTTOM SUMMARY BAR: Remaining Time, Distance, ETA Clock, Telemetry Badges & Red "Thoát" Button */}
          <div className="absolute bottom-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[440px] z-[1005] pointer-events-auto animate-scale-up">
            <div className="rounded-2xl bg-white/98 dark:bg-slate-900/96 backdrop-blur-md border border-slate-200 dark:border-slate-700 px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xl font-black text-emerald-700 dark:text-emerald-400 leading-none">
                  {navProgress.remainingDurationText}
                </p>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1 truncate">
                  {navProgress.remainingDistanceText} • {navProgress.etaClock}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  <span
                    data-testid="nav-gps-status-pill"
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      navUseDemoDrive
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : gpsSignalState === 'live'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                    }`}
                  >
                    <Radio className="w-2.5 h-2.5" />
                    {navUseDemoDrive
                      ? 'Chạy thử'
                      : gpsSignalState === 'live'
                      ? `GPS trực tiếp${gpsAccuracy ? ` (±${gpsAccuracy}m)` : ''}`
                      : 'Đang dò GPS...'}
                  </span>
                  {isCompassActive && !navUseDemoDrive && (
                    <span
                      data-testid="nav-compass-pill"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <Compass className="w-2.5 h-2.5" />
                      La bàn
                    </span>
                  )}
                  {wakeLockActive && (
                    <span
                      data-testid="nav-wakelock-pill"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                    >
                      <Sun className="w-2.5 h-2.5" />
                      Giữ sáng màn hình
                    </span>
                  )}
                </div>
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

          {/* MP05: Floating "Tìm khu vực này" button after panning/zooming */}
          {pendingViewportCenter && onSearchThisArea && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[1003] pointer-events-auto">
              <button
                type="button"
                data-testid="search-this-area-btn"
                onClick={() => {
                  onSearchThisArea(pendingViewportCenter);
                  setPendingViewportCenter(null);
                }}
                className="px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold shadow-xl border border-orange-400/60 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5 text-orange-400" />
                <span>Tìm khu vực này</span>
              </button>
            </div>
          )}

          {/* MP03: Basic Info Card for Unrelated POI (NO Booking button, compact bottom-left above legend) */}
          {selectedUnrelatedPoi && (
            <div
              data-testid="unrelated-poi-card"
              className="absolute bottom-16 left-3.5 z-[999] pointer-events-auto max-w-[260px] animate-scale-up"
            >
              <div className="p-3 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-300 dark:border-slate-700 shadow-lg space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {selectedUnrelatedPoi.iconEmoji} {selectedUnrelatedPoi.categoryLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedUnrelatedPoi(null)}
                    aria-label="Đóng thẻ địa điểm"
                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-white">
                  {selectedUnrelatedPoi.name}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedUnrelatedPoi.address}
                </p>
                <p className="text-[10px] text-slate-400 italic">
                  Địa điểm tham khảo trên bản đồ (không thuộc hệ thống đặt lịch thú cưng)
                </p>
              </div>
            </div>
          )}

          {/* Floating Preview Card for Selected / Hovered Spa or Vet Clinic (MP02) */}
          {activePreviewSpa && (
            <div
              data-testid="map-spa-preview-card"
              className={`absolute bottom-16 left-3.5 right-3.5 sm:bottom-auto sm:left-auto sm:top-16 sm:right-4 z-[1000] pointer-events-auto sm:max-w-[275px] animate-scale-up ${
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
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                      activePreviewSpa.isOpen !== false && activePreviewSpa.acceptingBookings !== false
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        activePreviewSpa.isOpen !== false && activePreviewSpa.acceptingBookings !== false
                          ? 'bg-emerald-500'
                          : 'bg-rose-500'
                      }`}
                    />
                    {activePreviewSpa.isOpen !== false && activePreviewSpa.acceptingBookings !== false
                      ? 'Đang mở cửa'
                      : 'Tạm đóng cửa'}
                  </span>
                </div>

                <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {activePreviewSpa.name}
                </h4>

                <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-slate-300">
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    {activePreviewSpa.distanceText || 'Gần bạn'}
                  </span>
                  <span>•</span>
                  {Number(activePreviewSpa.rating) > 0 ? (
                    <span className="text-amber-500 dark:text-amber-400 font-bold">
                      ★ {activePreviewSpa.rating}
                    </span>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500">Chưa có đánh giá</span>
                  )}
                  <span>•</span>
                  <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                    🕒 {activePreviewSpa.openTime || '08:00 - 20:30'}
                  </span>
                </div>

                <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => onGetDirections && onGetDirections(activePreviewSpa)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-sky-600 hover:bg-sky-700 cursor-pointer transition-colors inline-flex items-center justify-center gap-1"
                  >
                    <Route className="w-3.5 h-3.5" />
                    <span>Chỉ đường</span>
                  </button>
                  <button
                    type="button"
                    data-testid="preview-quick-book-btn"
                    onClick={() => onBookSpa && onBookSpa(activePreviewSpa)}
                    className={`flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer transition-colors ${
                      selectedIsVet
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-orange-500 hover:bg-orange-600'
                    }`}
                  >
                    Đặt lịch nhanh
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
                      data-testid="nav-start-btn"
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
