import React, { useEffect, useState } from 'react';
import { ShieldCheck, FileSignature, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { trustLegalHelpdeskService } from '../../services/trustLegalHelpdeskService';

/**
 * Global mandatory Re-Consent Gate mounted in App.jsx.
 * Checks pending required legal policy versions whenever a non-admin user is authenticated.
 */
export const LegalReconsentModal = () => {
  const { user, isAuthenticated, role } = useAuth();
  const [pendingPolicies, setPendingPolicies] = useState([]);
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!isAuthenticated || !user || role === 'admin') {
      setPendingPolicies([]);
      return;
    }
    trustLegalHelpdeskService
      .getPendingConsents()
      .then((res) => {
        if (!active) return;
        setPendingPolicies(Array.isArray(res?.pendingPolicies) ? res.pendingPolicies : []);
        setChecked(false);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, user, role]);

  if (pendingPolicies.length === 0) return null;

  const handleAccept = async () => {
    if (!checked) {
      setError('Vui lòng đánh dấu xác nhận đã đọc và đồng ý với điều khoản cập nhật.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await trustLegalHelpdeskService.submitConsents(pendingPolicies.map((p) => p.id));
      setPendingPolicies([]);
    } catch (err) {
      setError(err.message || 'Không thể lưu xác nhận đồng ý. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="legal-reconsent-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="p-6 bg-gradient-to-r from-indigo-600 to-rose-600 text-white">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/90">
            <FileSignature className="w-4 h-4" /> Cập nhật Pháp lý Quan trọng
          </div>
          <h2 className="text-lg sm:text-xl font-black mt-1">
            Vui lòng xem và xác nhận Điều khoản / Chính sách mới của Petosory
          </h2>
        </div>

        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto text-xs">
          {pendingPolicies.map((pol) => (
            <div
              key={pol.id}
              data-testid={`legal-reconsent-item-${pol.policyType}`}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">{pol.title}</h3>
                <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-mono text-[10px] font-bold">
                  Phiên bản {pol.version}
                </span>
              </div>
              {pol.changeSummary && (
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  Điểm cập nhật chính: {pol.changeSummary}
                </p>
              )}
              <div className="whitespace-pre-line text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                {pol.content}
              </div>
            </div>
          ))}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 font-bold border border-rose-200">
              {error}
            </div>
          )}

          <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 cursor-pointer">
            <input
              type="checkbox"
              data-testid="legal-reconsent-checkbox"
              checked={checked}
              onChange={(e) => {
                setChecked(e.target.checked);
                if (error) setError('');
              }}
              className="mt-0.5 rounded accent-emerald-600"
            />
            <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
              Tôi đã đọc kỹ và đồng ý với toàn bộ phiên bản Điều khoản / Chính sách mới nhất của Petosory (hệ thống sẽ ghi nhận dấu thời gian xác nhận).
            </span>
          </label>
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/80">
          <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Tuân thủ NĐ 13/2023/NĐ-CP
          </span>
          <button
            type="button"
            data-testid="legal-reconsent-submit-btn"
            disabled={submitting}
            onClick={handleAccept}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? 'Đang ghi nhận...' : 'Tôi Đồng ý & Tiếp tục'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default LegalReconsentModal;
