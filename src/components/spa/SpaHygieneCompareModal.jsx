import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ShieldCheck,
  Award,
  CheckCircle2,
  XCircle,
  Camera,
  Calendar,
  Scale,
} from 'lucide-react';
import {
  spaProfileService,
  BRANCH_MEDIA_CATEGORIES,
  INSPECTION_METHODS,
} from '../../services/spaProfileService';

const catShort = (id) =>
  BRANCH_MEDIA_CATEGORIES.find((c) => c.id === id)?.shortLabel || id;

const inspectShort = (id) =>
  INSPECTION_METHODS.find((m) => m.id === id)?.label || id;

export const SpaHygieneCompareModal = ({
  isOpen,
  onClose,
  initialBranchId = null,
  onBookBranch,
}) => {
  const [stateData, setStateData] = useState(() => spaProfileService.getStateSync());
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    spaProfileService.getState().then((d) => {
      if (!cancelled && d) setStateData(d);
    });
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const publicBranches = useMemo(
    () => stateData?.publicBranches || [],
    [stateData]
  );

  // Auto-select up to 3 branches for immediate side-by-side comparison
  const activeSelectedIds = useMemo(() => {
    const valid = selectedIds.filter((id) => publicBranches.some((b) => b.id === id));
    if (valid.length >= 2) return valid.slice(0, 3);
    const defaults = [];
    if (initialBranchId && publicBranches.some((b) => b.id === initialBranchId)) {
      defaults.push(initialBranchId);
    }
    publicBranches.forEach((b) => {
      if (defaults.length < 3 && !defaults.includes(b.id)) defaults.push(b.id);
    });
    return defaults;
  }, [selectedIds, publicBranches, initialBranchId]);

  const comparedBranches = useMemo(
    () =>
      activeSelectedIds
        .map((id) => publicBranches.find((b) => b.id === id))
        .filter(Boolean),
    [activeSelectedIds, publicBranches]
  );

  if (!isOpen) return null;

  const toggleBranch = (id) => {
    setSelectedIds((prev) => {
      const base = prev.length > 0 ? prev : activeSelectedIds;
      if (base.includes(id)) {
        if (base.length <= 2) return base; // keep at least 2 branches for comparison
        return base.filter((x) => x !== id);
      }
      if (base.length >= 3) return [...base.slice(1), id];
      return [...base, id];
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      data-testid="customer-hygiene-compare-modal"
    >
      <div className="w-full max-w-6xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-purple-700 via-indigo-700 to-sky-700 text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-[11px] font-bold text-purple-100 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" />
              <span>Công cụ So sánh Minh bạch Petosory</span>
            </div>
            <h2 className="text-base sm:text-lg font-black">
              So sánh Không gian Thực tế &amp; Tiêu chuẩn Vệ sinh giữa các Chi nhánh Spa
            </h2>
          </div>
          <button
            type="button"
            data-testid="close-hygiene-compare-btn"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Branch Selector Pills */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2 text-xs shrink-0">
          <span className="font-extrabold text-slate-600 dark:text-slate-300">
            Chọn 2–3 chi nhánh để so sánh:
          </span>
          {publicBranches.map((b) => {
            const active = activeSelectedIds.includes(b.id);
            return (
              <button
                key={b.id}
                type="button"
                data-testid={`compare-branch-toggle-${b.id}`}
                onClick={() => toggleBranch(b.id)}
                className={`px-3 py-1.5 rounded-xl font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-purple-400'
                }`}
              >
                {active ? '✓ ' : ''}{b.branchName} ({b.district})
              </button>
            );
          })}
        </div>

        {/* Comparison Table Body */}
        <div className="flex-1 overflow-auto p-5 text-xs">
          {comparedBranches.length === 0 ? (
            <div className="py-12 text-center text-slate-500">
              Chưa có chi nhánh Spa khả dụng để so sánh.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left min-w-[680px]" data-testid="customer-hygiene-compare-table">
                <thead>
                  <tr>
                    <th className="w-44 p-3 align-top text-[11px] font-black uppercase text-slate-500 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-tl-xl">
                      Tiêu chí Đánh giá
                    </th>
                    {comparedBranches.map((b) => (
                      <th
                        key={b.id}
                        data-testid={`compare-col-${b.id}`}
                        className="p-3 align-top bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {b.verifiedBadge && (
                              <span
                                data-testid={`compare-verified-${b.id}`}
                                className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black inline-flex items-center gap-1"
                              >
                                <Award className="w-3 h-3" />
                                Spa Xác Thực
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-black tabular-nums">
                              Vệ sinh {b.hygieneScore}/100
                            </span>
                          </div>
                          <div className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                            {b.branchName}
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            {b.address}
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-3 font-extrabold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
                      Thẩm định &amp; Chứng chỉ
                    </td>
                    {comparedBranches.map((b) => (
                      <td key={b.id} className="p-3 border border-slate-200 dark:border-slate-700 space-y-1">
                        <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>{inspectShort(b.inspectionMethod)}</span>
                        </div>
                        {b.groomingCertNo && (
                          <div className="text-[11px] text-slate-500">
                            Grooming: <strong className="font-mono">{b.groomingCertNo}</strong>
                          </div>
                        )}
                        {b.hygieneCertNo && (
                          <div className="text-[11px] text-slate-500">
                            VSAT Khách sạn: <strong className="font-mono">{b.hygieneCertNo}</strong>
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-extrabold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
                      Quy trình Khử trùng
                    </td>
                    {comparedBranches.map((b) => (
                      <td key={b.id} className="p-3 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                        <div className="font-bold">{b.sterilizationProtocol}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{b.sanitizationFrequency}</div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-extrabold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
                      Khu tách riêng cho Mèo
                    </td>
                    {comparedBranches.map((b) => (
                      <td key={b.id} className="p-3 border border-slate-200 dark:border-slate-700">
                        {b.hasCatSeparation ? (
                          <span className="inline-flex items-center gap-1 font-extrabold text-emerald-600">
                            <CheckCircle2 className="w-4 h-4" /> Có phòng tách riêng chống stress
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-400 font-bold">
                            <XCircle className="w-4 h-4" /> Dùng chung khu chăm sóc
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-extrabold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
                      Camera giám sát 24/7
                    </td>
                    {comparedBranches.map((b) => (
                      <td key={b.id} className="p-3 border border-slate-200 dark:border-slate-700">
                        {b.hasCamera247 ? (
                          <span className="inline-flex items-center gap-1 font-extrabold text-emerald-600">
                            <CheckCircle2 className="w-4 h-4" /> Có Camera trực tuyến 24/7
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-400 font-bold">
                            <XCircle className="w-4 h-4" /> Không có
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-extrabold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
                      Hạng chuồng lưu trú
                    </td>
                    {comparedBranches.map((b) => (
                      <td key={b.id} className="p-3 border border-slate-200 dark:border-slate-700">
                        <div className="flex flex-wrap gap-1.5">
                          {(b.hotelCageTiers || []).map((tier, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-[11px] font-bold"
                            >
                              {tier}
                            </span>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-extrabold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
                      Máy móc &amp; Trang thiết bị
                    </td>
                    {comparedBranches.map((b) => (
                      <td key={b.id} className="p-3 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        {b.equipmentSummary}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-extrabold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Camera className="w-3.5 h-3.5 text-purple-600" />
                        Ảnh thực tế (Đã duyệt)
                      </span>
                    </td>
                    {comparedBranches.map((b) => (
                      <td key={b.id} className="p-3 border border-slate-200 dark:border-slate-700">
                        {(b.approvedMedia || []).length === 0 ? (
                          <span className="text-slate-400 italic">Chưa có ảnh đã kiểm duyệt</span>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5">
                            {b.approvedMedia.slice(0, 4).map((m) => (
                              <div key={m.id} className="relative rounded-lg overflow-hidden h-20 border border-slate-200 dark:border-slate-700">
                                <img src={m.imageUrl} alt={m.title} className="w-full h-full object-cover" />
                                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[9px] font-bold">
                                  {catShort(m.category)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>

                  {onBookBranch && (
                    <tr>
                      <td className="p-3 font-extrabold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
                        Đặt lịch ngay
                      </td>
                      {comparedBranches.map((b) => (
                        <td key={b.id} className="p-3 border border-slate-200 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onBookBranch(b);
                            }}
                            className="w-full py-2 px-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Đặt lịch chi nhánh này</span>
                          </button>
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SpaHygieneCompareModal;
