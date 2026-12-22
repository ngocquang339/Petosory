import React, { useEffect, useState } from 'react';
import { MapPin, Loader2, CheckCircle2 } from 'lucide-react';
import {
  vietnamAddressService,
  composeVietnamAddress,
  inferShippingRegionFromLocation,
} from '../../services/vietnamAddressService';

/**
 * Shopee-style 3-level Vietnam Administrative Address Picker:
 *   Tỉnh/Thành phố -> Quận/Huyện -> Phường/Xã + Số nhà / Tên đường cụ thể.
 * Powered by Vietnam Open API (provinces.open-api.vn) with seamless offline fallback.
 */
export const VietnamAddressPicker = ({
  label = 'Địa chỉ nhận hàng',
  value = '',
  initialSelection = null,
  onChange,
  onStructuredChange,
  onRegionDetected,
  error,
  required = true,
  disabled = false,
  testIdPrefix = 'vn-addr',
  streetTestId = 'checkout-address',
}) => {
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [wards, setWards] = useState([]);

  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingWards, setLoadingWards] = useState(false);

  const [selectedProvinceCode, setSelectedProvinceCode] = useState(() =>
    initialSelection?.provinceCode ? String(initialSelection.provinceCode) : ''
  );
  const [selectedDistrictCode, setSelectedDistrictCode] = useState(() =>
    initialSelection?.districtCode ? String(initialSelection.districtCode) : ''
  );
  const [selectedWardCode, setSelectedWardCode] = useState(() =>
    initialSelection?.wardCode ? String(initialSelection.wardCode) : ''
  );
  const [street, setStreet] = useState(() =>
    initialSelection?.street !== undefined ? initialSelection.street : value || ''
  );

  // Hydrate districts & wards when editing a saved address that has provinceCode / districtCode
  useEffect(() => {
    let active = true;
    const pCode = initialSelection?.provinceCode ? String(initialSelection.provinceCode) : '';
    const dCode = initialSelection?.districtCode ? String(initialSelection.districtCode) : '';
    const wCode = initialSelection?.wardCode ? String(initialSelection.wardCode) : '';
    if (!pCode) return undefined;
    setSelectedProvinceCode(pCode);
    setSelectedDistrictCode(dCode);
    setSelectedWardCode(wCode);
    if (initialSelection?.street !== undefined) setStreet(initialSelection.street);

    vietnamAddressService.getDistricts(pCode).then((dList) => {
      if (!active) return;
      setDistricts(dList || []);
      if (dCode) {
        vietnamAddressService.getWards(dCode).then((wList) => {
          if (active) setWards(wList || []);
        });
      }
    });
    return () => {
      active = false;
    };
  }, [
    initialSelection?.provinceCode,
    initialSelection?.districtCode,
    initialSelection?.wardCode,
    initialSelection?.street,
  ]);

  // Keep street synced if parent pre-fills or resets `value` externally before any dropdown is picked
  useEffect(() => {
    if (!selectedProvinceCode && !selectedDistrictCode && !selectedWardCode && value !== street) {
      setStreet(value || '');
    }
  }, [value, selectedProvinceCode, selectedDistrictCode, selectedWardCode, street]);

  // Load 63 Vietnam provinces on mount
  useEffect(() => {
    let active = true;
    setLoadingProvinces(true);
    vietnamAddressService
      .getProvinces()
      .then((list) => {
        if (active) setProvinces(list || []);
      })
      .finally(() => {
        if (active) setLoadingProvinces(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentProvince = provinces.find((p) => String(p.code) === String(selectedProvinceCode));
  const currentDistrict = districts.find((d) => String(d.code) === String(selectedDistrictCode));
  const currentWard = wards.find((w) => String(w.code) === String(selectedWardCode));

  const emitAddress = (
    nextStreet,
    nextWardCode,
    nextWardName,
    nextDistrictCode,
    nextDistrictName,
    nextProvinceCode,
    nextProvinceName
  ) => {
    const composed = composeVietnamAddress({
      street: nextStreet,
      ward: nextWardName,
      district: nextDistrictName,
      province: nextProvinceName,
    });
    onChange?.(composed);
    onStructuredChange?.({
      provinceCode: nextProvinceCode ? Number(nextProvinceCode) : null,
      provinceName: nextProvinceName || '',
      districtCode: nextDistrictCode ? Number(nextDistrictCode) : null,
      districtName: nextDistrictName || '',
      wardCode: nextWardCode ? Number(nextWardCode) : null,
      wardName: nextWardName || '',
      street: nextStreet || '',
      fullAddress: composed,
    });
  };

  const handleProvinceChange = async (e) => {
    const code = e.target.value;
    setSelectedProvinceCode(code);
    setSelectedDistrictCode('');
    setSelectedWardCode('');
    setDistricts([]);
    setWards([]);

    const prov = provinces.find((p) => String(p.code) === String(code));
    // If street still holds an older full comma-separated address (from user profile), keep only first segment
    const cleanStreet = street.includes(',') && !selectedProvinceCode ? street.split(',')[0].trim() : street;
    if (cleanStreet !== street) setStreet(cleanStreet);

    emitAddress(cleanStreet, '', '', '', '', code, prov?.name || '');

    if (prov?.name && onRegionDetected) {
      const region = inferShippingRegionFromLocation(prov.name, '');
      if (region) onRegionDetected(region);
    }

    if (!code) return;
    setLoadingDistricts(true);
    try {
      const distList = await vietnamAddressService.getDistricts(code);
      setDistricts(distList || []);
    } finally {
      setLoadingDistricts(false);
    }
  };

  const handleDistrictChange = async (e) => {
    const code = e.target.value;
    setSelectedDistrictCode(code);
    setSelectedWardCode('');
    setWards([]);

    const dist = districts.find((d) => String(d.code) === String(code));
    emitAddress(
      street,
      '',
      '',
      code,
      dist?.name || '',
      selectedProvinceCode,
      currentProvince?.name || ''
    );

    if (currentProvince?.name && onRegionDetected) {
      const region = inferShippingRegionFromLocation(currentProvince.name, dist?.name || '');
      if (region) onRegionDetected(region);
    }

    if (!code) return;
    setLoadingWards(true);
    try {
      const wardList = await vietnamAddressService.getWards(code);
      setWards(wardList || []);
    } finally {
      setLoadingWards(false);
    }
  };

  const handleWardChange = (e) => {
    const code = e.target.value;
    setSelectedWardCode(code);
    const ward = wards.find((w) => String(w.code) === String(code));
    emitAddress(
      street,
      code,
      ward?.name || '',
      selectedDistrictCode,
      currentDistrict?.name || '',
      selectedProvinceCode,
      currentProvince?.name || ''
    );
  };

  const handleStreetChange = (e) => {
    const nextStreet = e.target.value;
    setStreet(nextStreet);
    emitAddress(
      nextStreet,
      selectedWardCode,
      currentWard?.name || '',
      selectedDistrictCode,
      currentDistrict?.name || '',
      selectedProvinceCode,
      currentProvince?.name || ''
    );
  };

  const selectCls =
    'w-full text-xs font-semibold px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer';

  return (
    <div className="space-y-3" data-testid={`${testIdPrefix}-picker`}>
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
          <span>
            {label}
            {required && <span className="text-rose-500 ml-0.5">*</span>}
          </span>
        </label>
        <span className="text-[10px] font-semibold text-slate-400">
          63 Tỉnh/Thành • Quận/Huyện • Phường/Xã
        </span>
      </div>

      {/* 3 Cascading Administrative Selectors (Shopee style) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* 1. Tỉnh / Thành phố */}
        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
            Tỉnh / Thành phố
            {loadingProvinces && <Loader2 className="w-3 h-3 animate-spin text-orange-500" />}
          </span>
          <select
            data-testid={`${testIdPrefix}-province`}
            disabled={disabled || loadingProvinces}
            value={selectedProvinceCode}
            onChange={handleProvinceChange}
            className={selectCls}
          >
            <option value="">-- Chọn Tỉnh / Thành phố --</option>
            {provinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* 2. Quận / Huyện */}
        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
            Quận / Huyện
            {loadingDistricts && <Loader2 className="w-3 h-3 animate-spin text-orange-500" />}
          </span>
          <select
            data-testid={`${testIdPrefix}-district`}
            disabled={disabled || !selectedProvinceCode || loadingDistricts}
            value={selectedDistrictCode}
            onChange={handleDistrictChange}
            className={selectCls}
          >
            <option value="">
              {selectedProvinceCode ? '-- Chọn Quận / Huyện --' : 'Chọn Tỉnh/TP trước'}
            </option>
            {districts.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {/* 3. Phường / Xã */}
        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
            Phường / Xã
            {loadingWards && <Loader2 className="w-3 h-3 animate-spin text-orange-500" />}
          </span>
          <select
            data-testid={`${testIdPrefix}-ward`}
            disabled={disabled || !selectedDistrictCode || loadingWards}
            value={selectedWardCode}
            onChange={handleWardChange}
            className={selectCls}
          >
            <option value="">
              {selectedDistrictCode ? '-- Chọn Phường / Xã --' : 'Chọn Quận/Huyện trước'}
            </option>
            {wards.map((w) => (
              <option key={w.code} value={w.code}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Số nhà, tên đường / ngõ cụ thể */}
      <div className="space-y-1">
        <label className="block text-[11px] font-semibold text-slate-500">
          Địa chỉ cụ thể (Số nhà, tên ngõ/đường, tòa nhà...)
        </label>
        <input
          type="text"
          disabled={disabled}
          maxLength={220}
          data-testid={streetTestId}
          value={street}
          onChange={handleStreetChange}
          placeholder="VD: Số 15, Ngõ 91 Nguyễn Chí Thanh..."
          className={`w-full text-xs px-3.5 py-2.5 rounded-xl border bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-60 ${
            error ? 'border-rose-400 dark:border-rose-600' : 'border-slate-200 dark:border-slate-700'
          }`}
        />
      </div>

      {/* Live Preview of Full Composed Shipping Address */}
      {value && (selectedProvinceCode || selectedDistrictCode || selectedWardCode) && (
        <div
          data-testid={`${testIdPrefix}-preview`}
          className="px-3 py-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 text-[11px] text-emerald-800 dark:text-emerald-200 flex items-start gap-2"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            Địa chỉ hoàn chỉnh: <strong>{value}</strong>
          </span>
        </div>
      )}

      {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}
    </div>
  );
};

export default VietnamAddressPicker;
