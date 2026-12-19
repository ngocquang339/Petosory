import React, { useState, useEffect } from 'react';
import {
  Save,
  Plus,
  Trash2,
  MapPin,
  Search,
  Crosshair,
  Sparkles,
  Building2,
  Phone,
  Clock,
  ExternalLink,
  CheckCircle2,
  Navigation,
  Image as ImageIcon,
  Star,
  Upload,
} from 'lucide-react';
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
  createPetPinIcon,
  isInsideHanoi,
  HANOI_MAX_BOUNDS,
} from '@/shared/utils/maps';
import { spaService } from '../../services/spaService';
import { formatCurrency } from '@/shared/utils/helpers';
import Button from '@/shared/components/common/Button';
import Input from '@/shared/components/common/Input';
import { Link } from 'react-router-dom';

// Controller to smoothly fly to new coordinates
const MapFlyTo = ({ center }) => {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.flyTo(center, 16, { duration: 0.8 });
    }
  }, [center, map]);

  return null;
};

// Map click listener to pick coordinates
const LocationPickerEvents = ({ onSelect }) => {
  useMapEvents({
    click(e) {
      onSelect(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
};

export const Management = ({ spa, onSpaUpdated }) => {
  const [allSpas, setAllSpas] = useState([]);
  const [selectedSpaId, setSelectedSpaId] = useState(spa?.id || 'real-pethealth-tqd');
  const [isNewSpaMode, setIsNewSpaMode] = useState(false);

  // Form states (all fields synced to Customer Detail Modal)
  const [spaCategory, setSpaCategory] = useState(spa?.category || 'spa');
  const [spaName, setSpaName] = useState(spa?.name || '');
  const [phone, setPhone] = useState(spa?.phone || '');
  const [address, setAddress] = useState(spa?.address || '');
  const [openTime, setOpenTime] = useState(spa?.openTime || '08:00 - 20:30');
  const [tag, setTag] = useState(spa?.tag || '');
  const [description, setDescription] = useState(spa?.description || '');
  const [gallery, setGallery] = useState(
    Array.isArray(spa?.gallery) && spa.gallery.length > 0
      ? spa.gallery
      : spa?.image
      ? [spa.image]
      : []
  );
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [lat, setLat] = useState(Number(spa?.lat) || 21.0182);
  const [lng, setLng] = useState(Number(spa?.lng) || 105.8245);
  const [services, setServices] = useState(
    (spa?.services || []).map((s, idx) => ({
      ...s,
      featured: s.featured !== undefined ? Boolean(s.featured) : idx < 2,
    }))
  );

  // New service inputs
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('');
  const [newServiceDuration, setNewServiceDuration] = useState('60 phút');
  const [newServiceFeatured, setNewServiceFeatured] = useState(true);

  // UI state
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeMsg, setGeocodeMsg] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccessMsg, setSavedSuccessMsg] = useState(null);

  const hydrateFormFromSpa = (s) => {
    if (!s) return;
    setIsNewSpaMode(false);
    setSelectedSpaId(s.id);
    setSpaCategory(s.category === 'vet' ? 'vet' : 'spa');
    setSpaName(s.name || '');
    setPhone(s.phone || '');
    setAddress(s.address || '');
    setOpenTime(s.openTime || '08:00 - 20:30');
    setTag(s.tag || '');
    setDescription(s.description || '');
    const photos =
      Array.isArray(s.gallery) && s.gallery.length > 0
        ? s.gallery
        : s.image
        ? [s.image]
        : [];
    setGallery(photos);
    setLat(Number(s.lat) || 21.0182);
    setLng(Number(s.lng) || 105.8245);
    setServices(
      (s.services || []).map((srv, idx) => ({
        ...srv,
        featured: srv.featured !== undefined ? Boolean(srv.featured) : idx < 2,
      }))
    );
    setGeocodeMsg(null);
  };

  // Load spas list from live Backend API first (so Spa Owner edits real Map facilities)
  const loadSpasList = async (preferredId = null) => {
    try {
      let list = [];
      const res = await fetch('/api/spas').catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        list = Array.isArray(data?.items) ? data.items : [];
      }
      if (list.length === 0) {
        list = await spaService.getSpas();
      }
      setAllSpas(list);
      const target =
        (preferredId && list.find((item) => item.id === preferredId)) ||
        list.find((item) => item.id === selectedSpaId) ||
        list[0];
      if (target && !isNewSpaMode) {
        hydrateFormFromSpa(target);
      }
    } catch (err) {
      console.warn(err);
    }
  };

  useEffect(() => {
    loadSpasList(spa?.id);
  }, []);

  // When selecting an existing spa
  const handleSelectSpa = (s) => {
    hydrateFormFromSpa(s);
  };

  // Start creating brand new spa
  const handleStartNewSpa = () => {
    setIsNewSpaMode(true);
    setSelectedSpaId(null);
    setSpaCategory('spa');
    setSpaName('Moon Pet Spa & Grooming');
    setPhone('0912 345 678');
    setAddress('88 Hào Nam, Đống Đa, Hà Nội');
    setOpenTime('08:00 - 21:00');
    setTag('Không gian spa chuẩn Hàn · Sấy yên tĩnh cho mèo');
    setDescription(
      'Cơ sở chăm sóc thú cưng tiêu chuẩn cao với khu tắm sục ozon riêng biệt, sữa tắm hữu cơ an toàn cho da nhạy cảm và đội ngũ groomer giàu kinh nghiệm.'
    );
    setGallery([
      'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=800&auto=format&fit=crop&q=80',
    ]);
    setLat(21.0251);
    setLng(105.8273);
    setServices([
      { name: 'Tắm khoáng sủi bọt phục hồi lông', price: 200000, duration: '60 phút', featured: true },
      { name: 'Grooming cắt tỉa trọn gói theo yêu cầu', price: 300000, duration: '90 phút', featured: true },
    ]);
    setGeocodeMsg(null);
  };

  const handleAddGalleryUrl = (e) => {
    e.preventDefault();
    const trimmed = newPhotoUrl.trim();
    if (!trimmed) return;
    if (gallery.length >= 6) {
      alert('Tối đa 6 ảnh trưng bày cho mỗi cơ sở.');
      return;
    }
    setGallery((prev) => Array.from(new Set([...prev, trimmed])));
    setNewPhotoUrl('');
  };

  const handleUploadLocalPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP).');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      alert('Ảnh tải lên tối đa 2.5MB để hiển thị mượt trên Pet Map.');
      return;
    }
    if (gallery.length >= 6) {
      alert('Tối đa 6 ảnh trưng bày cho mỗi cơ sở.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setGallery((prev) => [...prev, reader.result]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSetCoverPhoto = (idx) => {
    setGallery((prev) => {
      const picked = prev[idx];
      if (!picked) return prev;
      return [picked, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const handleRemovePhoto = (idx) => {
    setGallery((prev) => prev.filter((_, i) => i !== idx));
  };

  // Geocode address using OpenStreetMap Nominatim API
  const handleGeocodeAddress = async () => {
    if (!address.trim()) {
      alert('Vui lòng nhập địa chỉ trước khi tìm tọa độ!');
      return;
    }
    setIsGeocoding(true);
    setGeocodeMsg(null);
    try {
      const query = address.includes('Hà Nội') ? address : `${address}, Hà Nội, Việt Nam`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        query
      )}&limit=1`;
      const res = await fetch(url, {
        headers: {
          'Accept-Language': 'vi,en',
        },
      });
      const data = await res.json();
      if (data && data.length > 0) {
        const foundLat = parseFloat(Number(data[0].lat).toFixed(6));
        const foundLng = parseFloat(Number(data[0].lon).toFixed(6));
        if (!isInsideHanoi(foundLat, foundLng)) {
          setGeocodeMsg({
            type: 'warning',
            text: 'Địa chỉ này nằm ngoài phạm vi thành phố Hà Nội. Hiện tại Petosory chỉ hỗ trợ đăng ký cơ sở tại khu vực Hà Nội!',
          });
          return;
        }
        setLat(foundLat);
        setLng(foundLng);
        setGeocodeMsg({
          type: 'success',
          text: `Đã định vị thành công tại Hà Nội: [${foundLat}, ${foundLng}]`,
        });
      } else {
        setGeocodeMsg({
          type: 'warning',
          text: 'Không tìm thấy tọa độ chính xác. Hãy click trực tiếp trên bản đồ bên dưới để ghim vị trí quán!',
        });
      }
    } catch (err) {
      setGeocodeMsg({
        type: 'warning',
        text: 'Lỗi tra cứu tự động. Bạn có thể click chuột trực tiếp lên bản đồ để chọn tọa độ.',
      });
    } finally {
      setIsGeocoding(false);
    }
  };

  // Locate current user position
  const handleLocateCurrentPosition = () => {
    if (!navigator.geolocation) {
      alert('Trình duyệt không hỗ trợ định vị GPS');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const currentLat = parseFloat(pos.coords.latitude.toFixed(6));
        const currentLng = parseFloat(pos.coords.longitude.toFixed(6));
        if (!isInsideHanoi(currentLat, currentLng)) {
          setGeocodeMsg({
            type: 'warning',
            text: `Vị trí hiện tại của bạn [${currentLat}, ${currentLng}] nằm ngoài khu vực Hà Nội. Petosory hiện chỉ hỗ trợ đăng ký cơ sở trong phạm vi Hà Nội.`,
          });
          return;
        }
        setLat(currentLat);
        setLng(currentLng);
        setGeocodeMsg({
          type: 'success',
          text: `Đã lấy tọa độ GPS hiện tại tại Hà Nội: [${currentLat}, ${currentLng}]`,
        });
      },
      () => {
        alert('Không thể truy cập GPS vị trí hiện tại');
      }
    );
  };

  // Service Management
  const handleAddService = (e) => {
    e.preventDefault();
    if (!newServiceName.trim() || !newServicePrice) return;
    setServices([
      ...services,
      {
        name: newServiceName.trim(),
        price: Number(newServicePrice),
        duration: newServiceDuration.trim() || '60 phút',
        featured: newServiceFeatured,
      },
    ]);
    setNewServiceName('');
    setNewServicePrice('');
    setNewServiceDuration('60 phút');
    setNewServiceFeatured(true);
  };

  const handleToggleFeaturedService = (index) => {
    setServices((prev) =>
      prev.map((srv, i) => (i === index ? { ...srv, featured: !srv.featured } : srv))
    );
  };

  const handleRemoveService = (index) => {
    setServices(services.filter((_, i) => i !== index));
  };

  // Save / Register Spa
  const handleSaveSpa = async () => {
    if (!spaName.trim()) {
      alert('Vui lòng nhập tên cơ sở Spa!');
      return;
    }
    if (!address.trim()) {
      alert('Vui lòng nhập địa chỉ cơ sở!');
      return;
    }
    if (!isInsideHanoi(lat, lng)) {
      setGeocodeMsg({
        type: 'warning',
        text: 'Tọa độ cơ sở đang nằm ngoài phạm vi thành phố Hà Nội. Vui lòng chọn vị trí thuộc khu vực Hà Nội trước khi lưu!',
      });
      return;
    }

    setIsSaving(true);
    setSavedSuccessMsg(null);

    try {
      const spaPayload = {
        id: isNewSpaMode ? undefined : selectedSpaId,
        category: spaCategory,
        name: spaName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        openTime: openTime.trim(),
        tag: tag.trim(),
        description: description.trim(),
        image: gallery[0] || undefined,
        gallery,
        lat: Number(lat),
        lng: Number(lng),
        services,
      };

      const savedSpa = await spaService.saveSpa(spaPayload);
      await loadSpasList(savedSpa.id);
      setSelectedSpaId(savedSpa.id);
      setIsNewSpaMode(false);

      if (onSpaUpdated) {
        onSpaUpdated(savedSpa);
      }

      setSavedSuccessMsg(
        `Đã lưu & cập nhật hồ sơ chi tiết "${savedSpa.name}" lên Pet Map! Khách hàng bấm "Chi tiết" sẽ thấy ngay thông tin mới.`
      );
      setTimeout(() => setSavedSuccessMsg(null), 6000);
    } catch (err) {
      alert(err.message || 'Lỗi khi lưu cơ sở Spa');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 p-6 sm:p-8 shadow-xs space-y-8">
      {/* Top Header & Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-700">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-orange-100 dark:bg-orange-950/60 text-orange-600 rounded-xl">
              <Building2 className="w-5 h-5" />
            </span>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Quản lý Cơ sở Spa & Định vị Pet Map
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Đăng ký cơ sở mới, ghim tọa độ GPS lên bản đồ và quản lý bảng giá dịch vụ
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant={isNewSpaMode ? 'primary' : 'outline'}
            size="sm"
            icon={Plus}
            onClick={handleStartNewSpa}
          >
            Đăng ký cơ sở Spa mới
          </Button>
          <Link to="/map" target="_blank">
            <Button variant="ghost" size="sm" icon={ExternalLink}>
              Xem Pet Map
            </Button>
          </Link>
        </div>
      </div>

      {/* Select existing Spa list chips */}
      {allSpas.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            Chọn cơ sở cần quản lý:
          </span>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {allSpas.map((s) => {
              const isSelected = !isNewSpaMode && selectedSpaId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`owner-select-spa-${s.id}`}
                  onClick={() => handleSelectSpa(s)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/30'
                      : 'bg-slate-50 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{s.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Status Alert for New vs Edit */}
      {isNewSpaMode ? (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 font-medium">
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Bạn đang ở chế độ: <strong>Đăng ký cơ sở Spa mới</strong>. Điền thông tin và ghim vị trí bên dưới để xuất hiện trên Pet Map!
            </span>
          </span>
        </div>
      ) : null}

      {/* Basic Spa Information & Detail Panel Profile */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <span>1. Thông tin cơ bản &amp; Hồ sơ hiển thị khi khách bấm "Chi tiết"</span>
          </h4>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-900 text-xs">
            <button
              type="button"
              onClick={() => setSpaCategory('spa')}
              className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                spaCategory === 'spa'
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              🐾 Pet Spa
            </button>
            <button
              type="button"
              onClick={() => setSpaCategory('vet')}
              className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                spaCategory === 'vet'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              🩺 Thú y
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Tên cơ sở Spa / Phòng khám"
            data-testid="owner-spa-name"
            value={spaName}
            onChange={(e) => setSpaName(e.target.value)}
            placeholder="VD: Moon Pet Spa & Grooming"
          />
          <Input
            label="Số điện thoại Hotline CSKH"
            data-testid="owner-spa-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="VD: 0988 123 456"
          />
          <Input
            label="Địa chỉ cụ thể"
            data-testid="owner-spa-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="VD: 88 Hào Nam, Đống Đa, Hà Nội"
          />
          <Input
            label="Thời gian hoạt động"
            data-testid="owner-spa-opentime"
            value={openTime}
            onChange={(e) => setOpenTime(e.target.value)}
            placeholder="VD: 08:00 - 21:00"
          />
        </div>

        <Input
          label="Khẩu hiệu / Điểm nổi bật ngắn"
          data-testid="owner-spa-tag"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder="VD: Phòng tắm ozon riêng biệt · Bác sĩ trực 24/7"
        />

        <div>
          <label
            htmlFor="owner-spa-description"
            className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Mô tả giới thiệu cơ sở (hiển thị trong bảng Chi tiết cho khách hàng):
          </label>
          <textarea
            id="owner-spa-description"
            data-testid="owner-spa-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Giới thiệu không gian, trang thiết bị, đội ngũ bác sĩ/groomer, cam kết an toàn vệ sinh..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        {/* Photo Gallery Setup */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-orange-500" />
              <span>Hình ảnh cơ sở ({gallery.length}/6 ảnh — ảnh đầu tiên là ảnh bìa)</span>
            </span>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-orange-400 cursor-pointer transition">
              <Upload className="w-3.5 h-3.5 text-orange-500" />
              <span>Tải ảnh từ máy</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadLocalPhoto}
                className="hidden"
              />
            </label>
          </div>

          {gallery.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              {gallery.map((url, idx) => (
                <div
                  key={idx}
                  className={`relative group rounded-xl overflow-hidden border-2 aspect-[4/3] bg-slate-200 dark:bg-slate-800 ${
                    idx === 0 ? 'border-orange-500' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <img
                    src={url}
                    alt={`Ảnh cơ sở ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {idx === 0 && (
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-orange-500 text-white text-[9px] font-extrabold">
                      Ảnh bìa
                    </span>
                  )}
                  <div className="absolute inset-x-0 bottom-0 p-1 bg-slate-950/75 flex items-center justify-between gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    {idx !== 0 ? (
                      <button
                        type="button"
                        onClick={() => handleSetCoverPhoto(idx)}
                        className="text-[9px] font-bold text-amber-300 hover:underline cursor-pointer"
                      >
                        Làm bìa
                      </button>
                    ) : (
                      <span className="text-[9px] text-slate-300">Chính</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      aria-label="Xóa ảnh"
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              data-testid="owner-gallery-url-input"
              value={newPhotoUrl}
              onChange={(e) => setNewPhotoUrl(e.target.value)}
              placeholder="Hoặc dán link ảnh URL (https://...) rồi bấm Thêm ảnh"
              className="flex-1 text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={Plus}
              data-testid="owner-add-gallery-btn"
              onClick={handleAddGalleryUrl}
            >
              Thêm ảnh
            </Button>
          </div>
        </div>
      </div>

      {/* Map Positioning Section (2 CÁCH CHỌN VỊ TRÍ) */}
      <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-700">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-orange-500" />
              <span>2. Xác định vị trí trên Bản đồ Pet Map (Tọa độ GPS)</span>
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Hệ thống dùng tọa độ này để cắm ghim cam hình giọt nước có icon dấu chân thú cưng trên Pet Map
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleGeocodeAddress}
              disabled={isGeocoding}
              className="px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-900/40 border border-orange-200 dark:border-orange-800 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              title="Tự động tìm kiếm tọa độ GPS dựa trên địa chỉ bạn đã nhập ở trên"
            >
              {isGeocoding ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                  <span>Đang tìm...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Tự động định vị từ địa chỉ</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLocateCurrentPosition}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
              title="Lấy tọa độ GPS tại vị trí hiện tại của thiết bị"
            >
              <Crosshair className="w-3.5 h-3.5 text-sky-500" />
              <span>Vị trí hiện tại</span>
            </button>
          </div>
        </div>

        {/* Geocode feedback message */}
        {geocodeMsg && (
          <div
            className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
              geocodeMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{geocodeMsg.text}</span>
          </div>
        )}

        {/* Coordinate Display Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Vĩ độ (Latitude):
            </label>
            <input
              type="number"
              step="0.000001"
              value={lat}
              onChange={(e) => setLat(parseFloat(e.target.value) || 21.0182)}
              className="w-full text-xs font-mono font-bold p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Kinh độ (Longitude):
            </label>
            <input
              type="number"
              step="0.000001"
              value={lng}
              onChange={(e) => setLng(parseFloat(e.target.value) || 105.8245)}
              className="w-full text-xs font-mono font-bold p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400"
            />
          </div>
        </div>

        {/* Interactive Mini Leaflet Map */}
        <div className="space-y-2">
          <div className="relative w-full h-[320px] rounded-2xl overflow-hidden border-2 border-orange-300 dark:border-orange-800/80 shadow-md">
            <MapContainer
              center={[lat, lng]}
              zoom={16}
              minZoom={11}
              maxBounds={HANOI_MAX_BOUNDS}
              maxBoundsViscosity={0.92}
              scrollWheelZoom={true}
              className="w-full h-full"
            >
              <TileLayer
                url="https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"
                attribution="&copy; Google Maps"
              />
              <MapFlyTo center={[lat, lng]} />
              <LocationPickerEvents
                onSelect={(newLat, newLng) => {
                  setLat(newLat);
                  setLng(newLng);
                  setGeocodeMsg({
                    type: 'success',
                    text: `Đã chọn điểm trên bản đồ: [${newLat}, ${newLng}]`,
                  });
                }}
              />
              <Marker
                position={[lat, lng]}
                icon={createPetPinIcon(true)}
                draggable={true}
                eventHandlers={{
                  dragend: (e) => {
                    const marker = e.target;
                    const position = marker.getLatLng();
                    const newLat = Number(position.lat.toFixed(6));
                    const newLng = Number(position.lng.toFixed(6));
                    setLat(newLat);
                    setLng(newLng);
                    setGeocodeMsg({
                      type: 'success',
                      text: `Đã kéo ghim tới tọa độ: [${newLat}, ${newLng}]`,
                    });
                  },
                }}
              />
            </MapContainer>

            {/* Float hint overlay */}
            <div className="absolute top-3 left-3 z-[1000] pointer-events-none">
              <span className="px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 text-[11px] font-bold shadow-md backdrop-blur-xs border border-slate-200/80 dark:border-slate-700 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-orange-500" />
                Click chuột hoặc kéo ghim để định vị quán
              </span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 italic">
            * Ghim màu cam này sẽ hiển thị chính xác tại vị trí này trên bản đồ cho tất cả khách hàng khi đặt lịch.
          </p>
        </div>
      </div>

      {/* Services Menu Section */}
      <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-700">
        <h4 className="text-sm font-bold text-slate-800 dark:text-white flex items-center justify-between">
          <span>3. Bảng giá dịch vụ chăm sóc thú cưng:</span>
          <span className="text-xs font-normal text-slate-400">
            {services.length} dịch vụ
          </span>
        </h4>

        <div className="space-y-2 mb-4">
          {services.map((srv, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => handleToggleFeaturedService(idx)}
                  title={srv.featured ? 'Bỏ đánh dấu dịch vụ nổi bật' : 'Đánh dấu là dịch vụ đáng chú ý'}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer shrink-0 ${
                    srv.featured
                      ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-500/40'
                      : 'bg-white dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-600'
                  }`}
                >
                  <Star className={`w-3 h-3 ${srv.featured ? 'fill-amber-400 text-amber-500' : ''}`} />
                  <span>{srv.featured ? 'Nổi bật' : 'Thường'}</span>
                </button>
                <span className="font-bold text-slate-800 dark:text-white truncate">{srv.name}</span>
                <span className="text-slate-400 shrink-0">({srv.duration || '60 phút'})</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-black text-orange-600 dark:text-orange-400">
                  {formatCurrency(srv.price)}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveService(idx)}
                  className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                  title="Xóa dịch vụ này"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Add new service */}
        <form onSubmit={handleAddService} className="flex flex-col sm:flex-row flex-wrap gap-2 items-stretch sm:items-center">
          <input
            type="text"
            data-testid="owner-new-service-name"
            placeholder="Tên dịch vụ mới (VD: Tắm sục ozon thảo dược VIP...)"
            value={newServiceName}
            onChange={(e) => setNewServiceName(e.target.value)}
            className="flex-1 min-w-[200px] text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <input
            type="text"
            value={newServiceDuration}
            onChange={(e) => setNewServiceDuration(e.target.value)}
            placeholder="60 phút"
            className="w-full sm:w-28 text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <input
            type="number"
            data-testid="owner-new-service-price"
            placeholder="Giá (VNĐ)"
            value={newServicePrice}
            onChange={(e) => setNewServicePrice(e.target.value)}
            className="w-full sm:w-32 text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={newServiceFeatured}
              onChange={(e) => setNewServiceFeatured(e.target.checked)}
              className="rounded accent-orange-500"
            />
            <span>Nổi bật</span>
          </label>
          <Button type="submit" size="sm" variant="secondary" icon={Plus} data-testid="owner-add-service-btn">
            Thêm dịch vụ
          </Button>
        </form>
      </div>

      {/* Save Action Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-100 dark:border-slate-700">
        <div>
          {savedSuccessMsg && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5 animate-scale-up">
              <CheckCircle2 className="w-4 h-4" />
              <span>{savedSuccessMsg}</span>
            </span>
          )}
        </div>

        <Button
          variant="primary"
          size="lg"
          icon={Save}
          data-testid="owner-save-spa-btn"
          onClick={handleSaveSpa}
          loading={isSaving}
          className="w-full sm:w-auto shadow-md shadow-orange-500/25"
        >
          {isNewSpaMode ? 'Đăng ký & Ghim lên Pet Map' : 'Lưu & Cập nhật lên Pet Map'}
        </Button>
      </div>
    </div>
  );
};

export default Management;
