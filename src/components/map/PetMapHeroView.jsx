import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  ChevronDown,
  Star,
  Clock,
  Sparkles,
  ShoppingBag,
  X,
  ArrowRight,
  Flame,
  CheckCircle2,
  Gift,
  AlertCircle,
  Loader2,
  Search,
  Stethoscope,
  PawPrint,
  List,
  Map as MapIcon,
  Route,
  Info,
} from 'lucide-react';
import Map from './Map';
import DirectionsPanel from './DirectionsPanel';
import BookingModal from '../spa/BookingModal';
import SpaDetailModal from '../spa/SpaDetailModal';
import SpaHygieneCompareModal from '../spa/SpaHygieneCompareModal';
import { INITIAL_SPAS } from '../../utils/constants';
import { executiveBiService } from '../../services/executiveBiService';
import { calculateDistanceNum } from '../../utils/helpers';
import {
  isVetLocation,
  getCurrentPosition,
  watchUserPosition,
  requestCompassPermission,
  watchDeviceCompass,
  acquireNavigationWakeLock,
  isInsideHanoi,
  HANOI_DEFAULT_COORDS,
  detectLocationByIP,
  reverseGeocodeProvince,
} from '../../utils/maps';
import {
  fetchDirectionsRoute,
  densifyRouteCoordinates,
  computeNavigationProgress,
  speakVietnameseNav,
} from '../../utils/routing';
import { spaService, fetchLiveOsmHanoiPlaces } from '../../services/spaService';
import { spaGrowthService, formatDaysVi } from '../../services/spaGrowthService';
import { spaSafetyHealthService } from '../../services/spaSafetyHealthService';

const DISTRICT_COORDINATES = {
  'Đống Đa, Hà Nội': { lat: 21.0182, lng: 105.8245 },
  'Ba Đình, Hà Nội': { lat: 21.0341, lng: 105.8235 },
  'Cầu Giấy, Hà Nội': { lat: 21.0362, lng: 105.7906 },
  'Tây Hồ, Hà Nội': { lat: 21.0713, lng: 105.8230 },
  'Hai Bà Trưng, Hà Nội': { lat: 21.0065, lng: 105.8524 },
  'Sóc Sơn, Hà Nội': { lat: 21.2580, lng: 105.8490 },
};

// Demo walking path around Đống Đa / Ba Đình so desktop users can observe real-time GPS updates
const DEMO_WALK_ROUTE = [
  { lat: 21.0182, lng: 105.8245, label: 'Hồ Hoàng Cầu' },
  { lat: 21.0168, lng: 105.8226, label: 'Phố Thái Hà' },
  { lat: 21.0176, lng: 105.8185, label: 'Ngã tư Láng Hạ' },
  { lat: 21.0196, lng: 105.8164, label: 'Phố Nguyên Hồng' },
  { lat: 21.0235, lng: 105.8192, label: 'Thành Công - Láng Hạ' },
  { lat: 21.0288, lng: 105.8218, label: 'Phố Kim Mã' },
  { lat: 21.0232, lng: 105.8248, label: 'Phố Hào Nam' },
  { lat: 21.0198, lng: 105.8266, label: 'Ô Chợ Dừa' },
];

const getZoomForRadius = (radiusKm) => {
  if (radiusKm <= 0.7) return 15.5;
  if (radiusKm <= 1) return 15;
  if (radiusKm <= 2) return 14.5;
  if (radiusKm <= 3) return 14;
  if (radiusKm <= 5) return 13;
  if (radiusKm <= 10) return 12;
  return 11;
};

const formatTimeNow = () =>
  new Date().toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

export const PetMapHeroView = ({ embedded = false }) => {
  // Filters matching SRS & FL01-FL05: District, Radius, Service, Type, Status, Rating & Sort
  const [selectedDistrict, setSelectedDistrict] = useState('Đống Đa, Hà Nội');
  const [selectedRadius, setSelectedRadius] = useState(3); // in km
  const [selectedService, setSelectedService] = useState('Tất cả dịch vụ');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'spa' | 'vet'
  const [openOnly, setOpenOnly] = useState(false);
  const [hasSlotsTodayOnly, setHasSlotsTodayOnly] = useState(false);
  const [minRating, setMinRating] = useState(0); // 0 | 4.0 | 4.5
  const [sortBy, setSortBy] = useState('distance'); // 'distance' | 'rating'
  const [mobileView, setMobileView] = useState('map'); // 'map' | 'list' on mobile (< md)
  const [showShopBanner, setShowShopBanner] = useState(true);

  // Exact Search & Geocoding states
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const searchContainerRef = useRef(null);

  // Map view target coordinates & zoom
  const [mapTargetCoords, setMapTargetCoords] = useState([21.0182, 105.8245]);
  const [mapZoom, setMapZoom] = useState(14.5);

  // Spas & Vet Clinics data & active selection (strictly filtered to Hà Nội operational area)
  const initialHanoiSpas = useMemo(
    () => INITIAL_SPAS.filter((s) => isInsideHanoi(s.lat, s.lng)),
    []
  );
  const [spas, setSpas] = useState(initialHanoiSpas);
  const [selectedSpa, setSelectedSpa] = useState(initialHanoiSpas[0]);
  const [bookingSpa, setBookingSpa] = useState(null);
  const [growthState, setGrowthState] = useState(() => spaGrowthService.getStateSync());
  const [safetyState, setSafetyState] = useState(() => spaSafetyHealthService.getStateSync());
  const [detailSpa, setDetailSpa] = useState(null);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [compareInitialBranchId, setCompareInitialBranchId] = useState(null);

  // Out-of-Hanoi warning state when GPS or search falls outside Hà Nội
  const [outOfHanoiAlert, setOutOfHanoiAlert] = useState(null);

  // Google-Maps-style Turn-by-Turn Directions & Live Navigation states
  const [directionsTarget, setDirectionsTarget] = useState(null);
  const [travelMode, setTravelMode] = useState('motorbike'); // 'motorbike' | 'car' | 'foot'
  const [routesList, setRoutesList] = useState([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState(null);
  const [activeStep, setActiveStep] = useState(null);

  const [isNavigating, setIsNavigating] = useState(false);
  const [navPosition, setNavPosition] = useState(null);
  const [navProgress, setNavProgress] = useState(null);
  const [followCamera, setFollowCamera] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [navUseDemoDrive, setNavUseDemoDrive] = useState(false);
  const [gpsSignalState, setGpsSignalState] = useState('idle'); // 'idle' | 'searching' | 'live' | 'demo'
  const [isRerouting, setIsRerouting] = useState(false);
  const [isCompassActive, setIsCompassActive] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  const routeData = routesList[selectedRouteIndex] || null;

  // Real-time Geolocation tracking states
  const [userCoords, setUserCoords] = useState(HANOI_DEFAULT_COORDS);
  // Chỉ hiện chấm xanh "Vị trí của bạn" khi đã xác thực đang ở Hà Nội hoặc đang chạy mô phỏng/chọn địa chỉ Hà Nội
  const [showUserPin, setShowUserPin] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isLiveTracking, setIsLiveTracking] = useState(false);
  const [isSimulatingMove, setIsSimulatingMove] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [lastUpdatedText, setLastUpdatedText] = useState('');
  const [locationNotice, setLocationNotice] = useState(null);

  const watchStopRef = useRef(null);
  const simIntervalRef = useRef(null);
  const simStepRef = useRef(0);
  const noticeTimerRef = useRef(null);
  const selectedRadiusRef = useRef(selectedRadius);

  const navWatchStopRef = useRef(null);
  const navCompassStopRef = useRef(null);
  const navWakeLockRef = useRef(null);
  const navVisibilityCleanupRef = useRef(null);
  const navDemoTimerRef = useRef(null);
  const navDemoPointsRef = useRef([]);
  const navDemoIdxRef = useRef(0);
  const activeNavRouteRef = useRef(null);
  const navPositionRef = useRef(null);
  const compassHeadingRef = useRef(null);
  const lastGpsSpeedRef = useRef(null);
  const offRouteStreakRef = useRef(0);
  const isReroutingRef = useRef(false);
  const lastRerouteAtRef = useRef(0);
  const lastSpokenStepIdRef = useRef(null);
  const voiceEnabledRef = useRef(voiceEnabled);
  const directionsTargetRef = useRef(directionsTarget);
  const travelModeRef = useRef(travelMode);

  useEffect(() => {
    selectedRadiusRef.current = selectedRadius;
  }, [selectedRadius]);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    directionsTargetRef.current = directionsTarget;
  }, [directionsTarget]);

  useEffect(() => {
    travelModeRef.current = travelMode;
  }, [travelMode]);

  const stopNavigationStreams = () => {
    if (navWatchStopRef.current) {
      navWatchStopRef.current();
      navWatchStopRef.current = null;
    }
    if (navCompassStopRef.current) {
      navCompassStopRef.current();
      navCompassStopRef.current = null;
    }
    if (navWakeLockRef.current) {
      navWakeLockRef.current.release();
      navWakeLockRef.current = null;
    }
    if (navVisibilityCleanupRef.current) {
      navVisibilityCleanupRef.current();
      navVisibilityCleanupRef.current = null;
    }
    if (navDemoTimerRef.current) {
      clearInterval(navDemoTimerRef.current);
      navDemoTimerRef.current = null;
    }
    compassHeadingRef.current = null;
    lastGpsSpeedRef.current = null;
    offRouteStreakRef.current = 0;
    isReroutingRef.current = false;
    setIsRerouting(false);
    setIsCompassActive(false);
    setWakeLockActive(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  };

  const showNotice = (notice, durationMs = 4500) => {
    setLocationNotice(notice);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    if (durationMs > 0) {
      noticeTimerRef.current = setTimeout(() => setLocationNotice(null), durationMs);
    }
  };

  // Stop live GPS, simulation & active navigation cleanly on unmount
  useEffect(() => {
    return () => {
      if (watchStopRef.current) watchStopRef.current();
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      stopNavigationStreams();
    };
  }, []);

  const stopRealtimeTracking = () => {
    if (watchStopRef.current) {
      watchStopRef.current();
      watchStopRef.current = null;
    }
    setIsLiveTracking(false);
    setIsLocating(false);
  };

  const stopSimulation = () => {
    if (simIntervalRef.current) {
      clearInterval(simIntervalRef.current);
      simIntervalRef.current = null;
    }
    setIsSimulatingMove(false);
  };

  // Close search suggestions on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Load latest real Hanoi spas from Backend API (authoritative open/slot status), fallback to local/OSM
  useEffect(() => {
    let cancelled = false;
    const loadSpas = async () => {
      try {
        const res = await fetch('/api/spas');
        if (res.ok) {
          const payload = await res.json();
          const apiList = (payload?.items || []).filter((s) => isInsideHanoi(s.lat, s.lng));
          if (!cancelled && apiList.length > 0) {
            setSpas(apiList);
            setSelectedSpa((prev) => prev || apiList[0]);
            return;
          }
        }
      } catch {
        // fallback below
      }

      try {
        const data = await spaService.getSpas();
        const hanoiOnly = (data || []).filter((s) => isInsideHanoi(s.lat, s.lng));
        if (!cancelled && hanoiOnly.length > 0) {
          setSpas(hanoiOnly);
          if (!selectedSpa) {
            setSelectedSpa(hanoiOnly[0]);
          }
        }

        const osmPlaces = await fetchLiveOsmHanoiPlaces();
        if (!cancelled && osmPlaces && osmPlaces.length > 0) {
          setSpas((prev) => {
            const merged = [...prev];
            for (const osm of osmPlaces) {
              if (!isInsideHanoi(osm.lat, osm.lng)) continue;
              const isDup = merged.some(
                (existing) =>
                  existing.id === osm.id ||
                  existing.name.toLowerCase() === osm.name.toLowerCase() ||
                  calculateDistanceNum(existing.lat, existing.lng, osm.lat, osm.lng) < 0.08
              );
              if (!isDup) merged.push(osm);
            }
            return merged;
          });
        }
      } catch (err) {
        console.warn('Load spas error:', err);
      }
    };
    loadSpas();

    // SC03: Auto-restore pending booking draft if user just returned from /login
    try {
      const rawDraft = sessionStorage.getItem('petosory_pending_booking_draft');
      if (rawDraft) {
        const draft = JSON.parse(rawDraft);
        if (draft?.spa?.id) {
          setBookingSpa(draft.spa);
          setSelectedSpa(draft.spa);
        }
      }
    } catch {
      // ignore storage error
    }

    const handleSpasUpdated = () => {
      loadSpas();
    };
    window.addEventListener('petosory:spas-updated', handleSpasUpdated);

    return () => {
      cancelled = true;
      window.removeEventListener('petosory:spas-updated', handleSpasUpdated);
    };
  }, []);

  // Tự động kiểm tra vị trí thực tế của người dùng khi vừa vào trang (không cắm chấm xanh giả ở Hà Nội nếu người dùng ở tỉnh khác)
  useEffect(() => {
    let cancelled = false;

    const verifyInitialArea = async () => {
      const detected = await detectLocationByIP();
      if (cancelled || !detected) return;

      if (!isInsideHanoi(detected.lat, detected.lng)) {
        setShowUserPin(false);
        setOutOfHanoiAlert({
          title: `Bạn đang ở ${detected.label} (ngoài phạm vi Hà Nội)`,
          detail: `Hệ thống phát hiện vị trí thực tế của bạn tại ${detected.label} [${detected.lat.toFixed(
            4
          )}, ${detected.lng.toFixed(
            4
          )}]. Hiện tại Petosory chỉ đang hoạt động và hỗ trợ định vị Pet Spa & Thú y trong khu vực Hà Nội.`,
        });
      } else {
        setShowUserPin(true);
        setUserCoords({ lat: detected.lat, lng: detected.lng });
        setMapTargetCoords([detected.lat, detected.lng]);
      }
    };

    verifyInitialArea();
    const handleSpasUpdated = () => {
      loadSpas();
    };
    window.addEventListener('petosory:spas-updated', handleSpasUpdated);

    return () => {
      cancelled = true;
      window.removeEventListener('petosory:spas-updated', handleSpasUpdated);
    };
  }, []);

  // Toggle Real-Time GPS Tracking (navigator.geolocation.watchPosition + cross-check tỉnh/thành thực tế)
  const handleToggleLiveTracking = () => {
    if (isLiveTracking) {
      stopRealtimeTracking();
      showNotice(
        {
          type: 'info',
          message: 'Đã tắt theo dõi vị trí thời gian thực.',
        },
        3000
      );
      return;
    }

    const triggerOutOfHanoi = (lat, lng, provinceLabel) => {
      stopRealtimeTracking();
      setLocationNotice(null);
      setShowUserPin(false);
      setOutOfHanoiAlert({
        title: provinceLabel
          ? `Bạn đang ở ${provinceLabel} (ngoài phạm vi Hà Nội)`
          : 'Vị trí của bạn hiện nằm ngoài khu vực Hà Nội',
        detail: `Hệ thống ghi nhận vị trí của bạn tại ${provinceLabel ? `${provinceLabel} ` : ''
          }[${lat.toFixed(4)}, ${lng.toFixed(
            4
          )}]. Hiện tại Petosory chỉ đang hoạt động và hỗ trợ định vị Pet Spa & Thú y trong phạm vi thành phố Hà Nội.`,
      });
      setUserCoords(HANOI_DEFAULT_COORDS);
      setMapTargetCoords([HANOI_DEFAULT_COORDS.lat, HANOI_DEFAULT_COORDS.lng]);
      setMapZoom(getZoomForRadius(selectedRadiusRef.current));
    };

    if (!navigator.geolocation) {
      detectLocationByIP().then((ipLoc) => {
        if (ipLoc && !isInsideHanoi(ipLoc.lat, ipLoc.lng)) {
          triggerOutOfHanoi(ipLoc.lat, ipLoc.lng, ipLoc.label);
        } else {
          showNotice(
            {
              type: 'error',
              message: 'Trình duyệt không hỗ trợ GPS. Hãy dùng nút "Mô phỏng di chuyển" để trải nghiệm!',
            },
            5500
          );
        }
      });
      return;
    }

    stopSimulation();
    setIsLocating(true);
    showNotice(
      {
        type: 'info',
        message: 'Đang xác định vị trí thực tế của bạn (GPS)... Hãy bấm "Cho phép" nếu trình duyệt hỏi quyền nhé.',
      },
      0
    );

    let firstFix = true;
    watchStopRef.current = watchUserPosition(
      async (pos) => {
        // Trường hợp 1: GPS trả tọa độ nằm ngoài Hà Nội -> dịch tên tỉnh & hiện thông báo ngay
        if (!isInsideHanoi(pos.lat, pos.lng)) {
          const provinceName = await reverseGeocodeProvince(pos.lat, pos.lng);
          triggerOutOfHanoi(pos.lat, pos.lng, provinceName);
          return;
        }

        // Trường hợp 2: Máy tính bàn không có chip GPS nên trình duyệt trả IP gateway sai số lớn (> 5km) tại Hà Nội -> đối chiếu IP thực tế
        if (pos.accuracy && pos.accuracy > 5000) {
          const ipLoc = await detectLocationByIP();
          if (ipLoc && !isInsideHanoi(ipLoc.lat, ipLoc.lng)) {
            triggerOutOfHanoi(ipLoc.lat, ipLoc.lng, ipLoc.label);
            return;
          }
        }

        setOutOfHanoiAlert(null);
        setShowUserPin(true);
        const nextCoords = { lat: pos.lat, lng: pos.lng };
        setUserCoords(nextCoords);
        setGpsAccuracy(pos.accuracy ? Math.round(pos.accuracy) : null);
        setLastUpdatedText(formatTimeNow());
        setMapTargetCoords([pos.lat, pos.lng]);
        setIsLocating(false);
        setIsLiveTracking(true);

        if (firstFix) {
          firstFix = false;
          setMapZoom(getZoomForRadius(selectedRadiusRef.current));
          setSelectedSpa(null);
          showNotice(
            {
              type: 'success',
              message: `LIVE GPS tại Hà Nội [${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}] — tự động quét Spa & Thú y trong phạm vi ${selectedRadiusRef.current}km!`,
            },
            4500
          );
        }
      },
      async (error) => {
        stopRealtimeTracking();
        // Nếu trình duyệt không cấp quyền GPS hoặc timeout, kiểm tra qua IP để vẫn báo chính xác nếu đang ở tỉnh khác
        const ipLoc = await detectLocationByIP();
        if (ipLoc && !isInsideHanoi(ipLoc.lat, ipLoc.lng)) {
          triggerOutOfHanoi(ipLoc.lat, ipLoc.lng, ipLoc.label);
          return;
        }

        let errorMsg = 'Không thể lấy được vị trí GPS hiện tại. Hệ thống đang dùng vị trí mặc định Đống Đa, Hà Nội — bạn có thể chọn quận hoặc nhập địa chỉ thủ công.';
        if (error.code === 1) {
          errorMsg =
            'Quyền vị trí GPS bị từ chối. Hệ thống đã chuyển về khu vực mặc định Đống Đa, Hà Nội — bạn có thể chọn quận hoặc nhập địa chỉ thủ công!';
        } else if (error.code === 2) {
          errorMsg = 'Thiết bị không xác định được tọa độ GPS. Đang dùng vị trí mặc định Hà Nội — bạn có thể chọn khu vực thủ công.';
        } else if (error.code === 3) {
          errorMsg = 'Quá thời gian chờ tín hiệu GPS. Đang dùng vị trí mặc định Hà Nội — bạn có thể chọn khu vực thủ công.';
        }
        setUserCoords(HANOI_DEFAULT_COORDS);
        setMapTargetCoords([HANOI_DEFAULT_COORDS.lat, HANOI_DEFAULT_COORDS.lng]);
        setSelectedDistrict('Đống Đa, Hà Nội');
        showNotice({ type: 'error', message: errorMsg, testId: 'gps-fallback-notice' }, 0);
      }
    );
  };

  // Toggle Demo Movement Simulation (walks along Hanoi streets every 2.4s to verify live radius filtering)
  const handleToggleSimulateMove = () => {
    if (isSimulatingMove) {
      stopSimulation();
      showNotice(
        {
          type: 'info',
          message: 'Đã dừng mô phỏng di chuyển.',
        },
        2500
      );
      return;
    }

    stopRealtimeTracking();
    setOutOfHanoiAlert(null);
    setShowUserPin(true);
    setIsSimulatingMove(true);
    setGpsAccuracy(25);
    setSelectedSpa(null);

    const stepToNextPoint = () => {
      const point = DEMO_WALK_ROUTE[simStepRef.current % DEMO_WALK_ROUTE.length];
      simStepRef.current += 1;
      const activeRadius = selectedRadiusRef.current;
      setUserCoords({ lat: point.lat, lng: point.lng });
      setMapTargetCoords([point.lat, point.lng]);
      setLastUpdatedText(formatTimeNow());
      showNotice(
        {
          type: 'success',
          message: `Đang di chuyển qua ${point.label} — tự động lọc Spa & Thú y trong bán kính ${activeRadius < 1 ? `${Math.round(activeRadius * 1000)}m` : `${activeRadius}km`
            }!`,
        },
        2100
      );
    };

    stepToNextPoint();
    simIntervalRef.current = setInterval(stepToNextPoint, 2400);
  };

  // Change Allowed Radius & smoothly fit zoom
  const handleRadiusChange = (radiusKm) => {
    setSelectedRadius(radiusKm);
    setMapTargetCoords([userCoords.lat, userCoords.lng]);
    setMapZoom(getZoomForRadius(radiusKm));
  };

  // Change District & Center
  const handleDistrictChange = (districtName) => {
    stopRealtimeTracking();
    stopSimulation();
    setSelectedDistrict(districtName);
    const coords = DISTRICT_COORDINATES[districtName];
    if (coords) {
      setUserCoords(coords);
      setMapTargetCoords([coords.lat, coords.lng]);
      setMapZoom(getZoomForRadius(selectedRadius));
      showNotice(
        {
          type: 'info',
          message: `Đã chuyển tâm quét sang ${districtName}`,
        },
        3000
      );
    }
  };

  // Autocomplete matching spas from query
  const matchedSpas = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return spas
      .filter(
        (spa) =>
          spa.name.toLowerCase().includes(q) ||
          spa.address.toLowerCase().includes(q) ||
          spa.services?.some((s) => s.name.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [spas, searchQuery]);

  // Select an exact Spa (from search suggestion, direct click, etc.)
  const handleSelectExactSpa = (spa) => {
    setSelectedSpa(spa);
    setSearchQuery(spa.name);
    setIsSearchOpen(false);
    setMapTargetCoords([spa.lat, spa.lng]);
    setMapZoom(17);
    setLocationNotice({
      type: 'success',
      message: `Đã định vị tiệm: ${spa.name}`,
    });
    setTimeout(() => setLocationNotice(null), 3500);
  };

  // Search Address Geocoding (Nominatim OpenStreetMap)
  const handleSearchAddress = async (queryText) => {
    const query = (queryText || searchQuery).trim();
    if (!query) return;

    const matchingSpaCount = spas.filter(
      (spa) =>
        spa.name.toLowerCase().includes(query.toLowerCase()) ||
        spa.address.toLowerCase().includes(query.toLowerCase()) ||
        spa.services?.some((s) => s.name.toLowerCase().includes(query.toLowerCase()))
    ).length;
    executiveBiService.trackEvent({
      eventType: 'SEARCH',
      channel: 'SPA',
      district: selectedDistrict || 'Đống Đa',
      searchQuery: query,
      resultCount: matchingSpaCount,
    });

    stopRealtimeTracking();
    stopSimulation();
    setIsSearchOpen(false);
    setIsSearchingAddress(true);
    showNotice(
      {
        type: 'info',
        message: `Đang tìm tọa độ cho "${query}"...`,
      },
      0
    );

    try {
      // Direct spa check first
      const directSpa = spas.find((s) =>
        s.name.toLowerCase().includes(query.toLowerCase())
      );
      if (directSpa) {
        handleSelectExactSpa(directSpa);
        setIsSearchingAddress(false);
        return;
      }

      // Ưu tiên tìm địa chỉ trực tiếp để nhận diện chính xác nếu người dùng gõ tỉnh/thành khác
      const normalized = query.toLowerCase();
      const mentionsOtherProvince = [
        'hồ chí minh',
        'sài gòn',
        'tp hcm',
        'tphcm',
        'đà nẵng',
        'hải phòng',
        'cần thơ',
        'bắc ninh',
        'hải dương',
        'nam định',
        'nghệ an',
        'thanh hóa',
        'quảng ninh',
        'nha trang',
        'đà lạt',
        'huế',
        'bình dương',
        'đồng nai',
        'vũng tàu',
      ].some((prov) => normalized.includes(prov));

      let data = [];
      if (mentionsOtherProvince) {
        const resOther = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            `${query}, Việt Nam`
          )}&limit=1`,
          { headers: { 'Accept-Language': 'vi' } }
        );
        data = await resOther.json();
      } else {
        // Tìm trong khung bản đồ Hà Nội trước
        const searchParam =
          normalized.includes('hà nội') || normalized.includes('hanoi')
            ? query
            : `${query}, Hà Nội, Việt Nam`;

        let response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            searchParam
          )}&viewbox=105.28,21.39,106.03,20.56&limit=1`,
          { headers: { 'Accept-Language': 'vi' } }
        );
        data = await response.json();

        // Nếu không khớp tại Hà Nội, tra cứu toàn quốc để báo rõ nếu thuộc tỉnh khác
        if (!data || data.length === 0) {
          response = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
              `${query}, Việt Nam`
            )}&limit=1`,
            { headers: { 'Accept-Language': 'vi' } }
          );
          data = await response.json();
        }
      }

      if (data && data.length > 0) {
        const foundLat = parseFloat(data[0].lat);
        const foundLng = parseFloat(data[0].lon);
        const shortName = data[0].display_name.split(',')[0];

        // Kiểm tra tọa độ tìm được có nằm trong Hà Nội hay không
        if (!isInsideHanoi(foundLat, foundLng)) {
          setLocationNotice(null);
          setOutOfHanoiAlert({
            title: `Khu vực "${shortName}" chưa được hỗ trợ`,
            detail: `Địa chỉ bạn tìm kiếm nằm ngoài phạm vi thành phố Hà Nội. Hiện tại Petosory chỉ hoạt động và hỗ trợ định vị Pet Spa & Thú y tại khu vực Hà Nội.`,
          });
          setIsSearchingAddress(false);
          return;
        }

        setOutOfHanoiAlert(null);
        setShowUserPin(true);
        const newCoords = { lat: foundLat, lng: foundLng };
        setUserCoords(newCoords);
        setMapTargetCoords([foundLat, foundLng]);
        setMapZoom(16);

        // Find nearest spa to this address
        const nearestSpa = [...spas].sort((a, b) => {
          const distA = calculateDistanceNum(foundLat, foundLng, a.lat, a.lng);
          const distB = calculateDistanceNum(foundLat, foundLng, b.lat, b.lng);
          return distA - distB;
        })[0];

        if (nearestSpa) {
          setSelectedSpa(nearestSpa);
        }

        showNotice(
          {
            type: 'success',
            message: `Đã định vị tại Hà Nội: ${shortName}! Đang quét Spa & Thú y quanh đây.`,
          },
          4500
        );
      } else {
        showNotice(
          {
            type: 'error',
            message: `Không tìm thấy địa chỉ "${query}" tại Hà Nội. Hãy thử nhập kèm tên đường/quận (VD: 88 Hào Nam, Đống Đa).`,
          },
          5000
        );
      }
    } catch (err) {
      console.error('Geocoding search error:', err);
      setLocationNotice({
        type: 'error',
        message: 'Lỗi kết nối định vị địa chỉ. Bạn vui lòng thử lại sau giây lát.',
      });
      setTimeout(() => setLocationNotice(null), 4000);
    } finally {
      setIsSearchingAddress(false);
    }
  };

  // Submit search (Enter or click button)
  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    if (matchedSpas.length > 0) {
      handleSelectExactSpa(matchedSpas[0]);
    } else {
      handleSearchAddress(searchQuery);
    }
  };

  // Clear search input
  const handleClearSearch = () => {
    setSearchQuery('');
    setIsSearchOpen(false);
  };

  // Selecting a card from the left panel
  const handleSelectSpaCard = (spa) => {
    setSelectedSpa(spa);
    setMapTargetCoords([spa.lat, spa.lng]);
    setMapZoom(16.5);
    setMobileView('map');
  };

  const handleStopNavigation = () => {
    stopNavigationStreams();
    activeNavRouteRef.current = null;
    navPositionRef.current = null;
    setIsNavigating(false);
    setNavPosition(null);
    setNavProgress(null);
    setGpsSignalState('idle');
    setFollowCamera(true);
    lastSpokenStepIdRef.current = null;
  };

  const applyNavigationPosition = (pos, route, headingOverride = null) => {
    if (!pos || !route) return null;
    const progress = computeNavigationProgress(pos, route, headingOverride);
    if (!progress) return null;

    navPositionRef.current = pos;
    setNavPosition(pos);
    setNavProgress(progress);
    setUserCoords(pos);
    if (Number.isFinite(pos.accuracy)) setGpsAccuracy(Math.round(pos.accuracy));
    setLastUpdatedText(formatTimeNow());

    if (progress.arrived) {
      if (lastSpokenStepIdRef.current !== '__ARRIVED__') {
        lastSpokenStepIdRef.current = '__ARRIVED__';
        const destName = directionsTargetRef.current?.name || 'điểm đến';
        speakVietnameseNav(`Bạn đã đến ${destName}.`, voiceEnabledRef.current);
        showNotice(
          {
            type: 'success',
            message: `Bạn đã đến ${destName}!`,
          },
          5000
        );
      }
      if (navDemoTimerRef.current) {
        clearInterval(navDemoTimerRef.current);
        navDemoTimerRef.current = null;
      }
    } else if (
      progress.currentStep?.id &&
      lastSpokenStepIdRef.current !== progress.currentStep.id
    ) {
      lastSpokenStepIdRef.current = progress.currentStep.id;
      speakVietnameseNav(progress.currentStep.instruction, voiceEnabledRef.current);
    }

    return progress;
  };

  const triggerAutoReroute = async (originPos) => {
    const dest = directionsTargetRef.current;
    if (!dest || isReroutingRef.current) return;
    isReroutingRef.current = true;
    lastRerouteAtRef.current = Date.now();
    offRouteStreakRef.current = 0;
    setIsRerouting(true);

    speakVietnameseNav('Bạn đã đi lệch tuyến đường. Đang tính lại lộ trình mới.', voiceEnabledRef.current);
    showNotice(
      {
        type: 'info',
        message: 'Phát hiện lệch tuyến đường (>45m) — đang tự động tính lại lộ trình mới...',
      },
      4000
    );

    try {
      const result = await fetchDirectionsRoute(originPos, dest, travelModeRef.current);
      const parsedRoutes = result?.routes?.length
        ? result.routes
        : result?.primary
          ? [result.primary]
          : [];
      const newPrimary = parsedRoutes[0];
      // Only apply if still actively navigating in live GPS mode
      if (newPrimary && navWatchStopRef.current) {
        activeNavRouteRef.current = newPrimary;
        setRoutesList(parsedRoutes);
        setSelectedRouteIndex(0);
        lastSpokenStepIdRef.current = null;
        const effectiveHeading =
          lastGpsSpeedRef.current != null &&
            lastGpsSpeedRef.current >= 1.5 &&
            Number.isFinite(originPos.heading)
            ? originPos.heading
            : compassHeadingRef.current;
        applyNavigationPosition(originPos, newPrimary, effectiveHeading);
        showNotice(
          {
            type: 'success',
            message: `Đã cập nhật lộ trình mới (${newPrimary.distanceText} • ${newPrimary.durationText})!`,
          },
          3500
        );
      }
    } catch (err) {
      console.warn('Auto-reroute failed:', err);
    } finally {
      isReroutingRef.current = false;
      setIsRerouting(false);
    }
  };

  const startNavigationEngine = (route, useDemo) => {
    if (!route || !route.coordinates || route.coordinates.length < 2) return;
    stopNavigationStreams();
    activeNavRouteRef.current = route;
    setNavUseDemoDrive(useDemo);

    // Acquire Screen Wake Lock so mobile screens stay awake and don't pause web GPS
    navWakeLockRef.current = acquireNavigationWakeLock((active) => {
      setWakeLockActive(active);
    });

    if (useDemo) {
      setGpsSignalState('demo');
      const densePoints = densifyRouteCoordinates(
        route.coordinates,
        route.mode === 'foot' ? 10 : 18
      );
      navDemoPointsRef.current = densePoints;

      // Resume near current navPosition if switching mode mid-journey, else start from 0
      let startIdx = 0;
      if (navPositionRef.current?.lat && navPositionRef.current?.lng) {
        let bestDist = Infinity;
        densePoints.forEach((pt, idx) => {
          const d = calculateDistanceNum(
            navPositionRef.current.lat,
            navPositionRef.current.lng,
            pt[0],
            pt[1]
          );
          if (d < bestDist) {
            bestDist = d;
            startIdx = idx;
          }
        });
      }
      navDemoIdxRef.current = startIdx;

      const tickDemo = () => {
        const pts = navDemoPointsRef.current;
        if (!pts || pts.length === 0) return;
        const idx = Math.min(navDemoIdxRef.current, pts.length - 1);
        const pt = pts[idx];
        applyNavigationPosition({ lat: pt[0], lng: pt[1] }, activeNavRouteRef.current || route);
        if (idx >= pts.length - 1) {
          if (navDemoTimerRef.current) {
            clearInterval(navDemoTimerRef.current);
            navDemoTimerRef.current = null;
          }
          return;
        }
        navDemoIdxRef.current = idx + 1;
      };

      tickDemo();
      navDemoTimerRef.current = setInterval(tickDemo, 420);
      return;
    }

    // Real-time GPS + Hardware Compass + Auto-Reroute navigation
    setGpsSignalState('searching');
    const initialPos = navPositionRef.current || userCoords;
    applyNavigationPosition(initialPos, route, compassHeadingRef.current);

    // 1. Hardware Compass (rotates arrow smoothly while standing still or moving slowly)
    navCompassStopRef.current = watchDeviceCompass((compassDeg) => {
      compassHeadingRef.current = compassDeg;
      setIsCompassActive(true);
      const speed = lastGpsSpeedRef.current;
      if (speed == null || speed < 1.5) {
        setNavProgress((prev) => {
          if (!prev) return prev;
          const diff = Math.abs(((compassDeg - prev.heading + 540) % 360) - 180);
          if (diff < 2) return prev;
          return { ...prev, heading: compassDeg };
        });
      }
    });

    const handleLiveGpsFix = (pos) => {
      if (!isInsideHanoi(pos.lat, pos.lng)) {
        showNotice(
          {
            type: 'info',
            message:
              'GPS thực tế hiện ngoài Hà Nội — tự động chuyển sang chế độ chạy thử theo lộ trình Hà Nội!',
          },
          5000
        );
        startNavigationEngine(activeNavRouteRef.current || route, true);
        return;
      }

      setGpsSignalState('live');
      lastGpsSpeedRef.current = Number.isFinite(pos.speed) ? pos.speed : null;

      // Heading fusion: GPS course when moving >= 1.5 m/s, else live hardware compass, else road bearing
      const fusedHeading =
        Number.isFinite(pos.speed) && pos.speed >= 1.5 && Number.isFinite(pos.heading)
          ? pos.heading
          : compassHeadingRef.current;

      const currentRoute = activeNavRouteRef.current || route;
      const progress = applyNavigationPosition(pos, currentRoute, fusedHeading);

      // 2. Auto-Reroute when drifting > 45m off the route polyline (2 consecutive fixes or >= 65m immediately)
      if (progress && !progress.arrived) {
        if (progress.offRouteMeters > 45) {
          offRouteStreakRef.current += 1;
          const canReroute =
            !isReroutingRef.current && Date.now() - lastRerouteAtRef.current >= 8000;
          if (canReroute && (offRouteStreakRef.current >= 2 || progress.offRouteMeters >= 65)) {
            triggerAutoReroute(pos);
          }
        } else {
          offRouteStreakRef.current = 0;
        }
      }
    };

    // 3. Real-time GPS watchPosition stream
    navWatchStopRef.current = watchUserPosition(handleLiveGpsFix, (err) => {
      const msg =
        err?.code === 'INSECURE_CONTEXT'
          ? 'Trình duyệt yêu cầu kết nối HTTPS (hoặc localhost) để đọc GPS & la bàn thật trên điện thoại — tạm chuyển sang chế độ Chạy thử lộ trình.'
          : err?.code === 1
            ? 'Bạn chưa cấp quyền truy cập vị trí GPS — tạm chuyển sang chế độ Chạy thử lộ trình (bạn có thể bấm lại nút GPS thực tế sau khi cấp quyền).'
            : 'Không nhận được tín hiệu GPS — đã chuyển sang chế độ Chạy thử lộ trình để bạn trải nghiệm.';
      showNotice({ type: 'info', message: msg }, 5500);
      startNavigationEngine(activeNavRouteRef.current || route, true);
    });

    // 4. Resume GPS immediately when user unlocks screen / returns to tab
    if (typeof document !== 'undefined') {
      const handleVisibilityResume = () => {
        if (document.visibilityState === 'visible' && navWatchStopRef.current) {
          getCurrentPosition()
            .then((pos) => {
              if (navWatchStopRef.current && isInsideHanoi(pos.lat, pos.lng)) {
                handleLiveGpsFix(pos);
              }
            })
            .catch(() => { });
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityResume);
      navVisibilityCleanupRef.current = () => {
        document.removeEventListener('visibilitychange', handleVisibilityResume);
      };
    }
  };

  const handleStartNavigation = () => {
    if (!routeData) return;
    stopRealtimeTracking();
    stopSimulation();
    setOutOfHanoiAlert(null);
    setShowUserPin(true);
    setActiveStep(null);
    setMobileView('map');
    setIsNavigating(true);
    setFollowCamera(true);
    lastSpokenStepIdRef.current = null;

    // Request iOS Safari compass permission directly inside the user click gesture (no-op on Android/Desktop)
    requestCompassPermission().catch(() => { });

    // Always prioritize real-time GPS first (auto-requests geolocation permission like Google Maps),
    // with automatic fallback to Demo Drive if HTTPS is missing, permission denied, or outside Hà Nội.
    startNavigationEngine(routeData, false);
  };

  const handleToggleNavDemoDrive = () => {
    if (!isNavigating || !routeData) return;
    const nextUseDemo = !navUseDemoDrive;
    if (!nextUseDemo) {
      requestCompassPermission().catch(() => { });
    }
    startNavigationEngine(activeNavRouteRef.current || routeData, nextUseDemo);
  };

  const handleToggleVoice = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  // Load Google-Maps-style turn-by-turn directions from userCoords -> targetSpa
  const loadDirections = async (targetSpa, mode = travelMode) => {
    if (!targetSpa) return;
    handleStopNavigation();
    setDirectionsTarget(targetSpa);
    setSelectedSpa(targetSpa);
    setTravelMode(mode);
    setIsLoadingRoute(true);
    setRouteError(null);
    setActiveStep(null);

    try {
      const result = await fetchDirectionsRoute(userCoords, targetSpa, mode);
      const parsedRoutes = result?.routes?.length
        ? result.routes
        : result?.primary
          ? [result.primary]
          : [];
      setRoutesList(parsedRoutes);
      setSelectedRouteIndex(0);
    } catch (err) {
      setRoutesList([]);
      setSelectedRouteIndex(0);
      setRouteError(err.message || 'Không thể tải tuyến đường.');
    } finally {
      setIsLoadingRoute(false);
    }
  };

  const handleGetDirections = (spa) => {
    loadDirections(spa, travelMode);
    setMobileView('map');
  };

  const handleChangeTravelMode = (nextMode) => {
    if (directionsTarget) {
      loadDirections(directionsTarget, nextMode);
    } else {
      setTravelMode(nextMode);
    }
  };

  const handleSelectRouteIndex = (idx) => {
    if (idx >= 0 && idx < routesList.length) {
      setSelectedRouteIndex(idx);
      setActiveStep(null);
    }
  };

  const handleClearDirections = () => {
    handleStopNavigation();
    setDirectionsTarget(null);
    setRoutesList([]);
    setSelectedRouteIndex(0);
    setRouteError(null);
    setActiveStep(null);
  };

  const handleSelectDirectionStep = (step) => {
    setActiveStep(step);
    if (step?.location) {
      if (isNavigating) setFollowCamera(false);
      setMapTargetCoords(step.location);
      setMapZoom(17.5);
      setMobileView('map');
    }
  };

  // Dynamically compute distances from current userCoords
  const spasWithDistance = useMemo(() => {
    return spas.map((spa) => {
      if (spa.lat && spa.lng && userCoords.lat && userCoords.lng) {
        const d = calculateDistanceNum(userCoords.lat, userCoords.lng, spa.lat, spa.lng);
        return {
          ...spa,
          distanceNum: d,
          distanceText: d < 1 ? `Cách ${Math.round(d * 1000)}m` : `Cách ${d.toFixed(1)}km`,
        };
      }
      return spa;
    }).sort((a, b) => (a.distanceNum || 0) - (b.distanceNum || 0));
  }, [spas, userCoords]);

  // Facilities strictly within the allowed radius (used for live counts in pills)
  const spasWithinRadius = useMemo(() => {
    return spasWithDistance.filter(
      (spa) => spa.distanceNum === undefined || spa.distanceNum <= selectedRadius
    );
  }, [spasWithDistance, selectedRadius]);

  const countsInRadius = useMemo(() => {
    let spaCount = 0;
    let vetCount = 0;
    spasWithinRadius.forEach((item) => {
      if (isVetLocation(item)) vetCount += 1;
      else spaCount += 1;
    });
    return { all: spasWithinRadius.length, spa: spaCount, vet: vetCount };
  }, [spasWithinRadius]);

  const hasActiveFilters =
    selectedRadius !== 3 ||
    typeFilter !== 'all' ||
    selectedService !== 'Tất cả dịch vụ' ||
    openOnly ||
    hasSlotsTodayOnly ||
    minRating > 0 ||
    sortBy !== 'distance' ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setSelectedRadius(3);
    setTypeFilter('all');
    setSelectedService('Tất cả dịch vụ');
    setOpenOnly(false);
    setHasSlotsTodayOnly(false);
    setMinRating(0);
    setSortBy('distance');
    setSearchQuery('');
    setIsSearchOpen(false);
    setMapTargetCoords([userCoords.lat, userCoords.lng]);
    setMapZoom(getZoomForRadius(3));
  };

  // MP05: Update search center when user drags/pans map and clicks "Tìm khu vực này"
  const handleSearchThisArea = (centerLatLng) => {
    if (!centerLatLng?.lat || !centerLatLng?.lng) return;
    stopRealtimeTracking();
    stopSimulation();
    setUserCoords({ lat: centerLatLng.lat, lng: centerLatLng.lng });
    setShowUserPin(true);
    showNotice(
      {
        type: 'info',
        message: `Đã cập nhật danh sách Spa & Thú y theo vùng bản đồ mới [${centerLatLng.lat.toFixed(4)}, ${centerLatLng.lng.toFixed(4)}].`,
      },
      3500
    );
  };

  // Filter & sort spas by radius, facility type, open/slot status, rating, service keyword & sort criteria (FL01-FL05)
  const filteredSpas = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = spasWithDistance.filter((spa) => {
      // FL01: Allowed Radius filter
      if (spa.distanceNum !== undefined && spa.distanceNum > selectedRadius) {
        return false;
      }

      // FL02: Facility Type filter (Pet Spa vs Phòng khám Thú y)
      const isVet = isVetLocation(spa);
      if (typeFilter === 'vet' && !isVet) return false;
      if (typeFilter === 'spa' && isVet) return false;

      // FL03: Open now & Available slots today filters
      if (openOnly && (spa.isOpen === false || spa.acceptingBookings === false)) {
        return false;
      }
      if (hasSlotsTodayOnly && (spa.hasSlotsToday === false || spa.isOpen === false)) {
        return false;
      }

      // FL05: Minimum rating filter
      if (minRating > 0 && Number(spa.rating || 0) < minRating) {
        return false;
      }

      // FL04: Keyword filter matching name, address, district OR service name
      if (q) {
        const matchName = String(spa.name || '').toLowerCase().includes(q);
        const matchAddr = String(spa.address || '').toLowerCase().includes(q);
        const matchDistrict = String(spa.district || '').toLowerCase().includes(q);
        const matchService = (spa.services || []).some((s) =>
          String(s.name || '').toLowerCase().includes(q)
        );
        if (!matchName && !matchAddr && !matchDistrict && !matchService) {
          return false;
        }
      }

      // Service preset dropdown filter
      if (selectedService === 'Tắm & Cắt tỉa') {
        return (spa.services || []).some(
          (s) =>
            s.name.toLowerCase().includes('tắm') ||
            s.name.toLowerCase().includes('tỉa') ||
            s.name.toLowerCase().includes('cạo lông') ||
            s.name.toLowerCase().includes('grooming')
        );
      }
      if (selectedService === 'Khám thú y') {
        return (
          isVet ||
          (spa.services || []).some((s) => s.name.toLowerCase().includes('khám'))
        );
      }
      if (selectedService === 'Khách sạn thú cưng') {
        return (spa.services || []).some((s) => s.name.toLowerCase().includes('khách sạn'));
      }
      return true;
    });

    // FL04: Sort by distance or rating, prioritizing active Hyper-local Sponsored Ads within radius!
    const adRankBySpa = Object.create(null);
    (growthState?.rankedAds || []).forEach((ad, idx) => {
      if (adRankBySpa[ad.spaId] === undefined) adRankBySpa[ad.spaId] = { ad, rankIdx: idx };
    });
    const baseSorted =
      sortBy === 'rating'
        ? [...list].sort(
          (a, b) => Number(b.rating || 0) - Number(a.rating || 0) || (a.distanceNum || 0) - (b.distanceNum || 0)
        )
        : [...list].sort((a, b) => (a.distanceNum || 0) - (b.distanceNum || 0));

    return baseSorted.sort((a, b) => {
      const ra = adRankBySpa[a.id];
      const rb = adRankBySpa[b.id];
      if (ra && !rb) return -1;
      if (!ra && rb) return 1;
      if (ra && rb) return ra.rankIdx - rb.rankIdx;
      return 0;
    });
  }, [
    spasWithDistance,
    selectedRadius,
    selectedService,
    typeFilter,
    openOnly,
    hasSlotsTodayOnly,
    minRating,
    searchQuery,
    sortBy,
    growthState,
  ]);

  useEffect(() => {
    let active = true;
    const syncGrowth = () => {
      Promise.all([
        spaGrowthService.getState({ lat: userCoords?.lat, lng: userCoords?.lng }).catch(() => null),
        spaSafetyHealthService.getState('real-pethealth-tqd').catch(() => null),
      ]).then(([gData, sData]) => {
        if (!active) return;
        if (gData) setGrowthState(gData);
        if (sData) setSafetyState(sData);
      });
    };
    syncGrowth();
    window.addEventListener('petosory:spa-growth-updated', syncGrowth);
    window.addEventListener('petosory:spa-safety-updated', syncGrowth);
    return () => {
      active = false;
      window.removeEventListener('petosory:spa-growth-updated', syncGrowth);
      window.removeEventListener('petosory:spa-safety-updated', syncGrowth);
    };
  }, [userCoords?.lat, userCoords?.lng]);

  const handleRefreshArea = () => {
    setMapTargetCoords([userCoords.lat, userCoords.lng]);
    setMapZoom(getZoomForRadius(selectedRadius));
    setSelectedSpa(filteredSpas[0] || null);
    showNotice(
      {
        type: 'info',
        message: `Tìm thấy ${filteredSpas.length} cơ sở Spa & Thú y trong phạm vi ${selectedRadius < 1 ? `${Math.round(selectedRadius * 1000)}m` : `${selectedRadius}km`
          }.`,
      },
      3000
    );
  };

  return (
    <div
      className={`relative z-10 isolate w-full flex flex-col md:flex-row bg-slate-50 dark:bg-[#0b1320] text-slate-800 dark:text-slate-100 overflow-hidden font-sans transition-colors duration-200 ${embedded
          ? 'h-[580px] sm:h-[640px] md:h-[660px] lg:h-[700px] rounded-3xl'
          : 'h-[calc(100vh-148px)] md:h-[calc(100vh-108px)] min-h-[540px] md:min-h-[620px] max-h-[920px]'
        }`}
    >
      {/* MOBILE VIEW SWITCHER (Bản đồ / Danh sách) */}
      <div className="md:hidden shrink-0 p-2.5 bg-white dark:bg-[#0d1526] border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
        <div className="grid grid-cols-2 gap-1.5 w-full p-1 rounded-2xl bg-slate-100 dark:bg-[#162136]">
          <button
            type="button"
            onClick={() => setMobileView('map')}
            className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${mobileView === 'map'
                ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/25'
                : 'text-slate-600 dark:text-slate-300'
              }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Bản đồ</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${mobileView === 'list'
                ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/25'
                : 'text-slate-600 dark:text-slate-300'
              }`}
          >
            {directionsTarget ? (
              <>
                <Route className="w-3.5 h-3.5" />
                <span>Chỉ đường ({routeData?.steps?.length || 0} bước)</span>
              </>
            ) : (
              <>
                <List className="w-3.5 h-3.5" />
                <span>Danh sách ({filteredSpas.length})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* LEFT PANEL (Shows DirectionsPanel when navigating, otherwise Search & Spa List) */}
      <div
        className={`w-full md:w-[420px] lg:w-[460px] flex-1 md:flex-none md:h-full flex-col bg-white dark:bg-[#0d1526] md:border-r border-slate-200 dark:border-slate-800 z-10 shrink-0 transition-colors duration-200 min-h-0 ${mobileView === 'list' ? 'flex' : 'hidden md:flex'
          }`}
      >
        {directionsTarget ? (
          <DirectionsPanel
            origin={userCoords}
            originLabel={
              isLiveTracking
                ? 'Vị trí GPS thực tế của bạn (Hà Nội)'
                : isSimulatingMove
                  ? 'Vị trí đang mô phỏng (Hà Nội)'
                  : `${selectedDistrict} (Điểm xuất phát)`
            }
            destination={directionsTarget}
            travelMode={travelMode}
            onChangeTravelMode={handleChangeTravelMode}
            routeData={routeData}
            routes={routesList}
            selectedRouteIndex={selectedRouteIndex}
            onSelectRoute={handleSelectRouteIndex}
            loading={isLoadingRoute}
            error={routeError}
            activeStepId={activeStep?.id || null}
            onSelectStep={handleSelectDirectionStep}
            onClose={handleClearDirections}
            onBookSpa={setBookingSpa}
            isNavigating={isNavigating}
            navProgress={navProgress}
            onStartNavigation={handleStartNavigation}
            onStopNavigation={handleStopNavigation}
            voiceEnabled={voiceEnabled}
            onToggleVoice={handleToggleVoice}
          />
        ) : (
          <>
            {/* Top Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3 shrink-0 bg-white/95 dark:bg-[#0d1526]/95 backdrop-blur-md">
              {/* Brand Tagline Badge */}
              {!embedded && (
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 text-xs font-bold tracking-wide shadow-xs">
                    <Sparkles className="w-3.5 h-3.5 text-orange-500 shrink-0" aria-hidden="true" />
                    <span>PETOSORY — Nền tảng chăm sóc thú cưng One For All</span>
                  </div>
                </div>
              )}

              {/* Title */}
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </div>
                {embedded ? (
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Tìm kiếm Spa & Grooming quanh bạn
                  </h3>
                ) : (
                  <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-wide uppercase">
                    TÌM PET SPA & GROOMING GẦN BẠN NHẤT
                  </h1>
                )}
              </div>

              {/* Dedicated Exact Spa & Address Search Bar */}
              <div ref={searchContainerRef} className="relative">
                <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-1.5">
                  <div className="relative flex-1 flex items-center">
                    <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      data-testid="map-search-input"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setIsSearchOpen(true);
                      }}
                      onFocus={() => setIsSearchOpen(true)}
                      placeholder="Tìm tên tiệm, dịch vụ (tắm vệ sinh, tiêm phòng, cạo lông)..."
                      className="w-full bg-slate-100 hover:bg-slate-200/80 focus:bg-white dark:bg-[#162136] dark:hover:bg-[#1a2742] dark:focus:bg-[#111927] text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 text-xs font-medium py-2.5 pl-9 pr-8 rounded-xl border border-slate-300 dark:border-slate-700/60 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all shadow-xs"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={handleClearSearch}
                        className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        title="Xóa từ khóa"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={isSearchingAddress}
                    className="px-3.5 py-2.5 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 transition-all flex items-center gap-1.5 shrink-0 disabled:opacity-75 disabled:cursor-wait cursor-pointer"
                    title="Tìm kiếm"
                  >
                    {isSearchingAddress ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Tìm...</span>
                      </>
                    ) : (
                      <span>Tìm</span>
                    )}
                  </button>
                </form>

                {/* Autocomplete Suggestions Dropdown */}
                {isSearchOpen && searchQuery.trim().length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-[#111928] rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl z-50 overflow-hidden max-h-72 overflow-y-auto animate-scale-up">
                    {/* Matched Spas */}
                    {matchedSpas.length > 0 && (
                      <div className="p-1">
                        <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Gợi ý tiệm Spa ({matchedSpas.length})
                        </div>
                        {matchedSpas.map((spa) => (
                          <button
                            key={spa.id}
                            type="button"
                            onClick={() => handleSelectExactSpa(spa)}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-orange-50 dark:hover:bg-[#1c283f] flex items-center gap-2.5 transition-colors group cursor-pointer"
                          >
                            <div className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold text-xs shrink-0 group-hover:bg-orange-500 group-hover:text-white transition-colors">
                              🐾
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-orange-600 dark:group-hover:text-orange-400">
                                  {spa.name}
                                </p>
                                {Number(spa.rating) > 0 ? (
                                  <span className="text-[10px] text-amber-500 font-bold shrink-0">
                                    ★ {spa.rating}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400 shrink-0">Mới</span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {spa.address}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Geocode Address Option */}
                    <div className="border-t border-slate-100 dark:border-slate-800 p-1">
                      <button
                        type="button"
                        onClick={() => handleSearchAddress(searchQuery)}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1a2333] flex items-center gap-2 text-xs text-orange-600 dark:text-orange-400 font-semibold transition-colors cursor-pointer"
                      >
                        <MapPin className="w-4 h-4 shrink-0 text-orange-500" />
                        <span className="truncate">
                          Tìm vị trí: "<strong className="text-slate-900 dark:text-white">{searchQuery}</strong>" trên bản đồ
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Three Filter Dropdowns */}
              <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-1.5 sm:gap-2 text-xs">
                {/* Dropdown 1: Vị trí */}
                <div className="relative">
                  <select
                    data-testid="district-select"
                    value={selectedDistrict}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full appearance-none bg-slate-100 hover:bg-slate-200/80 text-slate-800 border-slate-300 dark:bg-[#162136] dark:hover:bg-[#1a2742] dark:text-slate-200 dark:border-slate-700/60 text-[11px] font-semibold py-2 pl-2.5 pr-6 rounded-xl border focus:outline-none focus:border-orange-500 cursor-pointer truncate transition-colors"
                  >
                    <option value="Đống Đa, Hà Nội">Vị trí: Đống Đa, Hà Nội</option>
                    <option value="Ba Đình, Hà Nội">Vị trí: Ba Đình, Hà Nội</option>
                    <option value="Cầu Giấy, Hà Nội">Vị trí: Cầu Giấy, Hà Nội</option>
                    <option value="Tây Hồ, Hà Nội">Vị trí: Tây Hồ, Hà Nội</option>
                    <option value="Hai Bà Trưng, Hà Nội">Vị trí: Hai Bà Trưng, Hà Nội</option>
                    <option value="Sóc Sơn, Hà Nội">Vị trí: Sóc Sơn, Hà Nội</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Dropdown 2: Bán kính cho phép (FL01) */}
                <div className="relative">
                  <select
                    data-testid="radius-select"
                    value={selectedRadius}
                    onChange={(e) => handleRadiusChange(Number(e.target.value))}
                    className="w-full appearance-none bg-slate-100 hover:bg-slate-200/80 text-slate-800 border-slate-300 dark:bg-[#162136] dark:hover:bg-[#1a2742] dark:text-slate-200 dark:border-slate-700/60 text-[11px] font-semibold py-2 pl-2.5 pr-6 rounded-xl border focus:outline-none focus:border-orange-500 cursor-pointer truncate transition-colors"
                  >
                    <option value={0.65}>Phạm vi: 650m</option>
                    <option value={1}>Phạm vi: 1km</option>
                    <option value={2}>Phạm vi: 2km</option>
                    <option value={3}>Phạm vi: 3km</option>
                    <option value={5}>Phạm vi: 5km</option>
                    <option value={10}>Phạm vi: 10km</option>
                    <option value={20}>Phạm vi: 20km</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Dropdown 3: Sắp xếp (FL04) */}
                <div className="relative">
                  <select
                    data-testid="sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full appearance-none bg-slate-100 hover:bg-slate-200/80 text-slate-800 border-slate-300 dark:bg-[#162136] dark:hover:bg-[#1a2742] dark:text-slate-200 dark:border-slate-700/60 text-[11px] font-semibold py-2 pl-2.5 pr-6 rounded-xl border focus:outline-none focus:border-orange-500 cursor-pointer truncate transition-colors"
                  >
                    <option value="distance">Sắp xếp: Gần nhất</option>
                    <option value="rating">Sắp xếp: Đánh giá cao</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Quick Category Pills: All / Pet Spa / Vet Clinics (FL02) */}
              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  data-testid="filter-type-all"
                  onClick={() => setTypeFilter('all')}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${typeFilter === 'all'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs'
                      : 'bg-slate-100/80 dark:bg-[#162136] text-slate-600 dark:text-slate-300 border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                >
                  Tất cả ({countsInRadius.all})
                </button>
                <button
                  type="button"
                  data-testid="filter-type-spa"
                  onClick={() => setTypeFilter('spa')}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer border flex items-center justify-center gap-1 ${typeFilter === 'spa'
                      ? 'bg-orange-500 text-white border-orange-500 shadow-xs shadow-orange-500/25'
                      : 'bg-orange-50/70 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border-orange-200/70 dark:border-orange-500/20 hover:border-orange-400'
                    }`}
                >
                  <PawPrint className="w-3 h-3 shrink-0" />
                  <span>Spa ({countsInRadius.spa})</span>
                </button>
                <button
                  type="button"
                  data-testid="filter-type-vet"
                  onClick={() => setTypeFilter('vet')}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer border flex items-center justify-center gap-1 ${typeFilter === 'vet'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs shadow-emerald-600/25'
                      : 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-500/20 hover:border-emerald-400'
                    }`}
                >
                  <Stethoscope className="w-3 h-3 shrink-0" />
                  <span>Thú y ({countsInRadius.vet})</span>
                </button>
              </div>

              {/* Advanced Status & Rating Filter Chips (FL03 & FL05) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="filter-open-now"
                  onClick={() => setOpenOnly((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition-all cursor-pointer ${openOnly
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-100 dark:bg-[#162136] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                    }`}
                >
                  ● Đang mở cửa
                </button>
                <button
                  type="button"
                  data-testid="filter-slots-today"
                  onClick={() => setHasSlotsTodayOnly((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition-all cursor-pointer ${hasSlotsTodayOnly
                      ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                      : 'bg-slate-100 dark:bg-[#162136] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                    }`}
                >
                  🕒 Có slot trống hôm nay
                </button>
                <button
                  type="button"
                  data-testid="filter-min-rating"
                  onClick={() => setMinRating((prev) => (prev >= 4.0 ? 0 : 4.0))}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition-all cursor-pointer ${minRating >= 4.0
                      ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                      : 'bg-slate-100 dark:bg-[#162136] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                    }`}
                >
                  ★ ≥ 4.0 sao
                </button>
                {hasActiveFilters && (
                  <button
                    type="button"
                    data-testid="reset-filters-btn"
                    onClick={handleResetFilters}
                    className="px-2.5 py-1 rounded-full text-[10.5px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-all cursor-pointer"
                  >
                    ✕ Xóa bộ lọc
                  </button>
                )}
                <button
                  type="button"
                  data-testid="customer-open-hygiene-compare-btn"
                  onClick={() => {
                    setCompareInitialBranchId(null);
                    setCompareModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-full text-[10.5px] font-extrabold text-purple-700 dark:text-purple-200 bg-purple-100 dark:bg-purple-950/60 border border-purple-300 dark:border-purple-700 hover:bg-purple-200 dark:hover:bg-purple-900 transition-all cursor-pointer"
                >
                  ⚖ So sánh vệ sinh chi nhánh
                </button>
              </div>
            </div>

            {/* List of Spa Cards (Scrollable) */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
              {filteredSpas.length === 0 ? (
                <div
                  data-testid="map-empty-state"
                  className="text-center py-10 px-4 text-slate-500 dark:text-slate-400 text-xs space-y-3 bg-slate-50 dark:bg-[#111827]/60 rounded-2xl border border-slate-200 dark:border-slate-800"
                >
                  <span className="text-3xl block">🔍</span>
                  <p className="font-bold text-slate-700 dark:text-slate-200">
                    Chưa có tiệm spa hoặc thú y nào trong phạm vi này
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {searchQuery.trim()
                      ? `Không có cơ sở nào khớp "${searchQuery}" trong bán kính ${selectedRadius}km.`
                      : `Thử mở rộng bán kính tìm kiếm hoặc chuyển sang khu vực trung tâm Hà Nội.`}
                  </p>
                  <div className="flex flex-col gap-2 pt-1">
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="px-3.5 py-1.5 rounded-xl bg-orange-500 text-white hover:bg-orange-600 text-[11px] font-bold transition-all cursor-pointer shadow-xs"
                      >
                        Xóa bộ lọc hiện tại
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="expand-radius-btn"
                      onClick={() => handleRadiusChange(20)}
                      className="px-3.5 py-1.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:bg-orange-500/20 dark:hover:bg-orange-500/30 dark:text-orange-400 border border-orange-500/30 text-[11px] font-bold transition-all cursor-pointer"
                    >
                      Mở rộng bán kính lên 20km
                    </button>
                    <button
                      type="button"
                      data-testid="switch-area-btn"
                      onClick={() => {
                        stopRealtimeTracking();
                        stopSimulation();
                        handleResetFilters();
                        setUserCoords({ lat: 21.0182, lng: 105.8245 });
                        setMapTargetCoords([21.0182, 105.8245]);
                        setMapZoom(getZoomForRadius(3));
                        setSelectedDistrict('Đống Đa, Hà Nội');
                        setSelectedSpa(spas[0] || INITIAL_SPAS[0]);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 text-[11px] font-medium transition-all cursor-pointer"
                    >
                      Chuyển sang khu vực Đống Đa, Hà Nội
                    </button>
                  </div>
                </div>
              ) : (
                filteredSpas.map((spa) => {
                  const isSelected = selectedSpa?.id === spa.id;
                  const isVet = isVetLocation(spa);
                  const isOpenNow = spa.isOpen !== false && spa.acceptingBookings !== false;
                  const sponsoredAd = (growthState?.rankedAds || []).find((a) => a.spaId === spa.id) || null;
                  const happyHour = (growthState?.happyHourDeals || []).find(
                    (d) => d.isActive && (d.spaId === spa.id || d.spaId === 'ALL')
                  ) || null;
                  const badgeMeta = safetyState?.spaBadges?.[spa.id] || null;
                  const safetyLock = safetyState?.lockedSpas?.[spa.id] || null;

                  return (
                    <div
                      key={spa.id}
                      data-testid={`spa-card-${spa.id}`}
                      data-spa-category={isVet ? 'vet' : 'spa'}
                      data-spa-rating={spa.rating}
                      data-spa-distance={spa.distanceNum?.toFixed(2) || '0'}
                      onClick={() => {
                        if (sponsoredAd) {
                          spaGrowthService
                            .trackAdClick(sponsoredAd.id, {
                              lat: userCoords?.lat,
                              lng: userCoords?.lng,
                              distanceKm: spa.distanceNum,
                            })
                            .catch(() => { });
                        }
                        handleSelectSpaCard(spa);
                      }}
                      className={`relative p-3 rounded-2xl cursor-pointer transition-all duration-200 flex gap-3 ${isSelected
                          ? isVet
                            ? 'bg-emerald-50/90 dark:bg-[#112627] border-2 border-emerald-500 shadow-md dark:shadow-xl dark:shadow-emerald-950/30'
                            : 'bg-orange-50/90 dark:bg-[#162136] border-2 border-orange-500 shadow-md dark:shadow-xl dark:shadow-orange-950/30'
                          : 'bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 shadow-xs dark:bg-[#111928] dark:hover:bg-[#162136] dark:border-slate-800/80 dark:hover:border-slate-700'
                        }`}
                    >
                      {/* Thumbnail Image */}
                      <div className="w-24 sm:w-28 h-22 sm:h-24 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 relative">
                        <img
                          src={spa.image}
                          alt={spa.name}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wide text-white shadow-xs ${isVet ? 'bg-emerald-600/95' : 'bg-orange-500/95'
                            }`}
                        >
                          {isVet ? 'Thú y' : 'Spa'}
                        </span>
                      </div>

                      {/* Info Column */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          {/* Name */}
                          <h3
                            className={`text-xs sm:text-sm font-bold truncate ${isSelected
                                ? isVet
                                  ? 'text-emerald-950 dark:text-white'
                                  : 'text-orange-950 dark:text-white'
                                : 'text-slate-900 dark:text-slate-200'
                              }`}
                          >
                            {spa.name}
                          </h3>

                          {/* Distance & Rating */}
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-300 mt-0.5">
                            <span className="font-semibold text-sky-600 dark:text-sky-400">
                              {spa.distanceText || 'Cách 500m'}
                            </span>
                            {Number(spa.rating) > 0 ? (
                              <div className="flex items-center gap-0.5 text-amber-500 dark:text-amber-400 font-bold">
                                <span>★</span>
                                <span>{spa.rating}</span>
                              </div>
                            ) : (
                              <span className="text-[10.5px] text-slate-400 dark:text-slate-500">
                                Chưa có đánh giá
                              </span>
                            )}
                          </div>

                          {/* Open status & Hours */}
                          <p
                            className={`text-[11px] font-medium mt-0.5 ${isOpenNow
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-500 dark:text-rose-400'
                              }`}
                          >
                            {isOpenNow ? `Đang mở cửa • ${spa.openTime || '08:00 - 20:30'}` : 'Đang đóng cửa'}
                            {isOpenNow && spa.hasSlotsToday === false ? ' • Hết slot hôm nay' : ''}
                          </p>
                        </div>

                        {/* Tag line + Compact 3-button Action Row (Chi tiết / Chỉ đường / Đặt lịch) */}
                        <div className="mt-2 space-y-1.5">
                          {(sponsoredAd || happyHour || badgeMeta?.topRatedBadge || safetyLock) && (
                            <div className="flex flex-wrap items-center gap-1">
                              {safetyLock && (
                                <span
                                  data-testid={`map-safety-lock-badge-${spa.id}`}
                                  className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[9.5px] font-black inline-flex items-center gap-0.5"
                                >
                                  🔒 Tạm khóa lịch (Xác minh an toàn)
                                </span>
                              )}
                              {!safetyLock && badgeMeta?.topRatedBadge && (
                                <span
                                  data-testid={`map-top-rated-badge-${spa.id}`}
                                  className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[9.5px] font-black inline-flex items-center gap-0.5"
                                >
                                  🏆 Top Rated Spa ({badgeMeta.healthScore}đ)
                                </span>
                              )}
                              {sponsoredAd && (
                                <span
                                  data-testid={`map-sponsored-badge-${spa.id}`}
                                  className="px-1.5 py-0.5 rounded-md bg-purple-600 text-white text-[9.5px] font-black inline-flex items-center gap-0.5"
                                >
                                  ⚡ Tài trợ nổi bật ({sponsoredAd.radiusKm}km)
                                </span>
                              )}
                              {happyHour && (
                                <span
                                  data-testid={`map-happy-hour-badge-${spa.id}`}
                                  className="px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[9.5px] font-black inline-flex items-center gap-0.5"
                                >
                                  🏷️ Giờ Vàng -{happyHour.discountType === 'percent' ? `${happyHour.discountValue}%` : `${Math.round(happyHour.discountValue / 1000)}k`} ({formatDaysVi(happyHour.daysOfWeek)} {happyHour.startHour}h–{happyHour.endHour}h)
                                </span>
                              )}
                            </div>
                          )}
                          {spa.tag && (
                            <p className="text-[10px] text-rose-600 dark:text-rose-300 font-medium truncate">
                              {spa.tag}
                            </p>
                          )}

                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              data-testid={`detail-btn-${spa.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDetailSpa(spa);
                              }}
                              title="Xem chi tiết cơ sở, ảnh, dịch vụ nổi bật và đánh giá khách hàng"
                              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-bold transition-all active:scale-95 shrink-0 cursor-pointer inline-flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-orange-500"
                            >
                              <Info className="w-3 h-3 text-orange-500" />
                              <span>Chi tiết</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleGetDirections(spa);
                              }}
                              title="Xem hướng dẫn chỉ đường tới cơ sở này"
                              className="px-2.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white border border-sky-200 dark:border-sky-500/30 text-[11px] font-bold transition-all active:scale-95 shrink-0 cursor-pointer inline-flex items-center gap-1"
                            >
                              <Route className="w-3 h-3" />
                              <span>Chỉ đường</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`book-btn-${spa.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setBookingSpa(spa);
                              }}
                              className={`px-3 py-1.5 rounded-xl text-white text-[11px] font-bold shadow-md transition-all hover:scale-105 active:scale-95 shrink-0 cursor-pointer ${isVet
                                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25'
                                  : 'bg-orange-500 hover:bg-orange-600 shadow-orange-500/25'
                                }`}
                            >
                              Đặt lịch
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Banner on Left Panel */}
            {showShopBanner && (
              <div className="p-3 bg-white dark:bg-[#111928] border-t border-slate-200 dark:border-slate-800 shrink-0 transition-colors duration-200">
                <div className="relative p-2.5 rounded-xl bg-orange-50/80 dark:bg-[#1a2333] border border-orange-200 dark:border-orange-500/30 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base shrink-0">🏪</span>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-tight">
                      <span className="text-orange-600 dark:text-orange-400 font-bold">🎁 Cần mua sắm cho Boss?</span>{' '}
                      Ghé ngay Pet Shop online hàng chính hãng{' '}
                      <Link
                        to="/shop"
                        className="text-orange-600 dark:text-orange-400 hover:text-orange-500 dark:hover:text-orange-300 font-bold underline"
                      >
                        [Xem shop →]
                      </Link>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowShopBanner(false)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* RIGHT MAP (Matches dark interactive map of screenshot) */}
      <div
        className={`flex-1 h-full min-h-[420px] md:min-h-[550px] w-full relative ${mobileView === 'map' ? 'block' : 'hidden md:block'
          }`}
      >
        <Map
          center={mapTargetCoords}
          zoom={mapZoom}
          spas={filteredSpas}
          selectedSpa={selectedSpa}
          onSelectSpa={handleSelectSpaCard}
          onBookSpa={setBookingSpa}
          onGetDirections={handleGetDirections}
          onClearDirections={handleClearDirections}
          routeData={routeData}
          routes={routesList}
          selectedRouteIndex={selectedRouteIndex}
          onSelectRoute={handleSelectRouteIndex}
          activeStepLocation={activeStep?.location || null}
          isNavigating={isNavigating}
          navProgress={navProgress}
          navPosition={navPosition}
          followCamera={followCamera}
          onUserDragMap={() => setFollowCamera(false)}
          onRecenterNav={() => setFollowCamera(true)}
          onStartNavigation={handleStartNavigation}
          onStopNavigation={handleStopNavigation}
          voiceEnabled={voiceEnabled}
          onToggleVoice={handleToggleVoice}
          navUseDemoDrive={navUseDemoDrive}
          onToggleNavDemoDrive={handleToggleNavDemoDrive}
          gpsSignalState={gpsSignalState}
          isRerouting={isRerouting}
          isCompassActive={isCompassActive}
          wakeLockActive={wakeLockActive}
          userLocation={userCoords}
          showUserPin={showUserPin}
          radiusMeters={Math.round(selectedRadius * 1000)}
          onRefreshArea={handleRefreshArea}
          onSearchThisArea={handleSearchThisArea}
          onLocateUser={handleToggleLiveTracking}
          isLocating={isLocating}
          isLiveTracking={isLiveTracking}
          onToggleLiveTracking={handleToggleLiveTracking}
          isSimulatingMove={isSimulatingMove}
          onToggleSimulateMove={handleToggleSimulateMove}
          lastUpdatedText={lastUpdatedText}
          gpsAccuracy={gpsAccuracy}
          hideOverlays={Boolean(bookingSpa) || Boolean(detailSpa)}
          className="w-full h-full min-h-[550px]"
        />

        {/* Prominent Out-of-Hanoi Notice Card */}
        {outOfHanoiAlert && !bookingSpa && !isNavigating && (
          <div className="absolute inset-x-4 top-16 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-[1002] w-auto sm:w-full sm:max-w-md animate-scale-up pointer-events-auto">
            <div className="p-4 sm:p-5 rounded-2xl bg-white/98 dark:bg-slate-900/96 backdrop-blur-md border-2 border-amber-400 dark:border-amber-500/70 shadow-2xl space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      Thông báo phạm vi hoạt động
                    </span>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug mt-0.5">
                      {outOfHanoiAlert.title}
                    </h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOutOfHanoiAlert(null)}
                  aria-label="Đóng thông báo"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {outOfHanoiAlert.detail}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOutOfHanoiAlert(null);
                    setUserCoords(HANOI_DEFAULT_COORDS);
                    setMapTargetCoords([HANOI_DEFAULT_COORDS.lat, HANOI_DEFAULT_COORDS.lng]);
                    setMapZoom(getZoomForRadius(selectedRadius));
                    setSelectedDistrict('Đống Đa, Hà Nội');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  Về trung tâm Hà Nội
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOutOfHanoiAlert(null);
                    handleToggleSimulateMove();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
                >
                  Mô phỏng di chuyển tại Hà Nội
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating Notification for Location Request / Status */}
        {locationNotice && !bookingSpa && !outOfHanoiAlert && (
          <div
            data-testid={locationNotice.testId || 'location-notice'}
            className={`absolute ${isNavigating ? 'top-28' : 'top-16'
              } left-4 z-[1006] max-w-sm animate-scale-up pointer-events-auto`}
          >
            <div
              className={`px-3.5 py-2.5 rounded-2xl text-xs font-semibold backdrop-blur-md shadow-2xl border flex items-center justify-between gap-2.5 ${locationNotice.type === 'success'
                  ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200 shadow-emerald-950/50'
                  : locationNotice.type === 'error'
                    ? 'bg-rose-950/90 border-rose-500/60 text-rose-200 shadow-rose-950/50'
                    : 'bg-sky-950/90 border-sky-500/60 text-sky-200 shadow-sky-950/50'
                }`}
            >
              <div className="flex items-center gap-2">
                {locationNotice.type === 'info' && (
                  <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping shrink-0" />
                )}
                {locationNotice.type === 'success' && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                {locationNotice.type === 'error' && (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span className="leading-snug">{locationNotice.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setLocationNotice(null)}
                className="opacity-70 hover:opacity-100 p-0.5 text-xs text-slate-300 hover:text-white shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Booking Modal */}
      {bookingSpa && (
        <BookingModal
          isOpen={Boolean(bookingSpa)}
          onClose={() => setBookingSpa(null)}
          spa={bookingSpa}
          userCoords={userCoords}
        />
      )}

      {/* Horizontal Spa/Vet Detail Modal (with Spa Owner setup info & customer reviews) */}
      {detailSpa && (
        <SpaDetailModal
          isOpen={Boolean(detailSpa)}
          onClose={() => setDetailSpa(null)}
          spa={detailSpa}
          onBook={(target) => setBookingSpa(target)}
          onGetDirections={handleGetDirections}
          onOpenCompare={(branchId) => {
            setCompareInitialBranchId(branchId || null);
            setCompareModalOpen(true);
          }}
          onRatingUpdated={(spaId, stats) => {
            setSpas((prev) =>
              prev.map((item) =>
                item.id === spaId
                  ? { ...item, rating: stats.rating, reviewCount: stats.reviewCount }
                  : item
              )
            );
            setSelectedSpa((prev) =>
              prev && prev.id === spaId
                ? { ...prev, rating: stats.rating, reviewCount: stats.reviewCount }
                : prev
            );
          }}
        />
      )}

      {/* Side-by-Side Spa Branch Hygiene & Space Comparison Modal */}
      <SpaHygieneCompareModal
        isOpen={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        initialBranchId={compareInitialBranchId}
        onBookBranch={(branch) => {
          const matchedSpa =
            spas.find((s) => s.id === branch.linkedSpaId) || spas[0] || null;
          if (matchedSpa) setBookingSpa(matchedSpa);
        }}
      />
    </div>
  );
};
export default PetMapHeroView;

