import React, { useEffect, useState } from 'react';
import {
  Siren,
  Stethoscope,
  Phone,
  ShieldCheck,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import {
  spaSafetyHealthService,
  INCIDENT_TYPES,
  INCIDENT_STATUS_META,
  INSURANCE_STATUS_META,
} from '../../services/spaSafetyHealthService';
import { formatCurrency } from '../../utils/helpers';

export const CustomerSafetyAlertBanner = ({ onToast }) => {
  const [incidents, setIncidents] = useState([]);
  const [busyId, setBusyId] = useState('');

  const loadIncidents = async () => {
    const res = await spaSafetyHealthService.getState();
    setIncidents(Array.isArray(res?.incidents) ? res.incidents : []);
  };

  useEffect(() => {
    loadIncidents();
    const handler = () => loadIncidents();
    window.addEventListener('petosory:spa-safety-updated', handler);
    return () => window.removeEventListener('petosory:spa-safety-updated', handler);
  }, []);

  if (incidents.length === 0) return null;

  const handleAck = async (inc) => {
    setBusyId(inc.id);
    try {
      await spaSafetyHealthService.customerAcknowledgeIncident(inc.id, {
        note: `Chủ nuôi xác nhận đã nhận hướng dẫn khẩn cấp & đang phối hợp đưa bé ${inc.petName} tới ${inc.nearestVetName}`,
      });
      await loadIncidents();
      onToast?.(`Đã xác nhận phối hợp xử lý y tế khẩn cấp cho sự cố ${inc.incidentCode}!`);
    } catch (err) {
      alert(err?.message || 'Không thể xác nhận thông báo khẩn cấp.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div data-testid="customer-safety-alert-banner" className="space-y-3">
      {incidents.map((inc) => {
        const typeObj = INCIDENT_TYPES.find((t) => t.id === inc.incidentType);
        const st = INCIDENT_STATUS_META[inc.status] || INCIDENT_STATUS_META.ALERT_TRIGGERED;
        const insSt = INSURANCE_STATUS_META[inc.insuranceStatus] || INSURANCE_STATUS_META.NONE;
        return (
          <div
            key={inc.id}
            data-testid={`cust-inc-alert-${inc.id}`}
            className="p-5 rounded-3xl border-2 border-rose-500 bg-rose-50 dark:bg-rose-950/40 shadow-lg space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-rose-600 text-white animate-pulse">
                  <Siren className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-sm font-black text-rose-900 dark:text-rose-100">
                    CẢNH BÁO AN TOÀN THÚ CƯNG KHẨN CẤP • {inc.incidentCode} (Bé {inc.petName})
                  </p>
                  <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                    Sự cố: {typeObj?.label || inc.incidentType} tại {inc.spaName}
                  </p>
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full border text-[10.5px] font-black ${st.cls}`}>
                {st.label}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 space-y-2">
              <p className="font-bold text-slate-900 dark:text-white leading-relaxed">
                {inc.customerGuidance}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                <p className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                  <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Phòng khám thú y gần nhất đã liên hệ:</strong> {inc.nearestVetName} (
                    <Phone className="w-3 h-3 inline" /> {inc.nearestVetPhone})
                  </span>
                </p>
                <p className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                  <MapPin className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                  <span>
                    <strong>Địa chỉ chuyển cấp cứu:</strong> {inc.nearestVetAddress}
                  </span>
                </p>
              </div>
            </div>

            {/* Insurance & Compensation Progress */}
            <div
              data-testid={`cust-inc-insurance-${inc.id}`}
              className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex flex-wrap items-center gap-2 font-bold text-purple-900 dark:text-purple-200">
                <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
                <span>Tiến trình Bảo hiểm &amp; Bồi thường:</span>
                <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-black ${insSt.cls}`}>
                  {insSt.label}
                </span>
                {inc.insuranceClaimCode && (
                  <span className="font-mono text-purple-700 dark:text-purple-300">
                    ({inc.insurancePartner} • Mã {inc.insuranceClaimCode})
                  </span>
                )}
              </div>
              {inc.compensationAmount > 0 && (
                <strong className="text-sm text-emerald-700 dark:text-emerald-300">
                  Mức bồi thường: {formatCurrency(inc.compensationAmount)}
                </strong>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {inc.customerAcknowledged ? (
                <span
                  data-testid={`cust-inc-acked-${inc.id}`}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-700 font-black inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Bạn đã xác nhận phối hợp xử lý y tế lúc {inc.customerAckAt}
                </span>
              ) : (
                <button
                  type="button"
                  data-testid={`cust-inc-ack-btn-${inc.id}`}
                  disabled={busyId === inc.id}
                  onClick={() => handleAck(inc)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Xác nhận đã nắm hướng dẫn &amp; Đang phối hợp y tế
                </button>
              )}
              {inc.spaBookingLocked && (
                <span className="text-[11px] font-black text-rose-700 dark:text-rose-300">
                  🔒 Admin đã tạm đóng lịch đặt mới của Spa này trong thời gian xác minh.
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default CustomerSafetyAlertBanner;
