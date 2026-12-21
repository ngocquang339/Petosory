import React, { useEffect, useMemo, useState } from 'react';
import {
  PawPrint,
  QrCode,
  BellRing,
  ShieldCheck,
  Lock,
  Sparkles,
  Flag,
  Star,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  Camera,
} from 'lucide-react';
import {
  spaPetCrmService,
  SENSITIVITY_LEVELS,
  INTERNAL_FLAG_TYPES,
} from '../../services/spaPetCrmService';
import { formatCurrency } from '../../utils/helpers';

const SAMPLE_STYLE_PHOTO =
  'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=800&q=80';

export const SpaPetCrmPanel = () => {
  const [crm, setCrm] = useState(() => spaPetCrmService.getStateSync());
  const [subTab, setSubTab] = useState('passports'); // 'passports' | 'combos' | 'retention'
  const [selectedPassportId, setSelectedPassportId] = useState('');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState('');

  // Passport note form
  const [noteText, setNoteText] = useState('');
  const [noteSens, setNoteSens] = useState('MEDIUM');
  const [styleUrl, setStyleUrl] = useState(SAMPLE_STYLE_PHOTO);
  const [styleCaption, setStyleCaption] = useState('Kiểu cắt Teddy đầu tròn 10mm — giữ tai xù tự nhiên');

  // Prepaid Combo create + QR redeem
  const [cmbTitle, setCmbTitle] = useState('');
  const [cmbPaid, setCmbPaid] = useState('5');
  const [cmbBonus, setCmbBonus] = useState('1');
  const [cmbPrice, setCmbPrice] = useState('850000');
  const [cmbDays, setCmbDays] = useState('90');
  const [qrInput, setQrInput] = useState('');
  const [qrNote, setQrNote] = useState('');

  // Reminder rules & send
  const [remTitle, setRemTitle] = useState('Nhắc tắm dưỡng lông định kỳ 14 ngày');
  const [remCycle, setRemCycle] = useState('14');
  const [remPromo, setRemPromo] = useState('QUAYLAI20');
  const [remOffer, setRemOffer] = useState('Giảm 20% khách quen đặt lịch lại trong 5 ngày');
  const [selectedRuleId, setSelectedRuleId] = useState('');

  // Internal customer/pet flag
  const [flagType, setFlagType] = useState('PET_CARE_NOTE');
  const [flagNote, setFlagNote] = useState('');

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const loadState = async () => {
    const data = await spaPetCrmService.getState();
    setCrm(data);
  };

  useEffect(() => {
    loadState();
    const handler = () => loadState();
    window.addEventListener('petosory:spa-pet-crm-updated', handler);
    return () => window.removeEventListener('petosory:spa-pet-crm-updated', handler);
  }, []);

  const passports = crm.passports || [];
  const activePassport = useMemo(
    () => passports.find((p) => p.id === selectedPassportId) || passports[0] || null,
    [passports, selectedPassportId]
  );

  const combos = crm.combos || [];
  const passes = crm.passes || [];
  const reminderRules = crm.reminderRules || [];
  const activeRuleId = selectedRuleId || reminderRules[0]?.id || '';
  const internalFlags = crm.internalFlags || [];
  const reviews = crm.twoWayReviews || [];

  const handleAppendSpaNote = async (e) => {
    e.preventDefault();
    if (!activePassport || noteText.trim().length < 3) return;
    setBusy('note');
    try {
      await spaPetCrmService.spaAppendPassportNote(activePassport.id, {
        note: noteText.trim(),
        sensitivityLevel: noteSens,
        stylePhotoUrl: styleUrl.trim(),
        styleCaption: styleCaption.trim(),
      });
      setNoteText('');
      await loadState();
      notify(
        'success',
        `Đã lưu ghi chú chuyên môn & ảnh kiểu cắt mẫu vào Hộ chiếu dùng chung của bé ${activePassport.petName}!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể cập nhật Hộ chiếu thú cưng.');
    } finally {
      setBusy('');
    }
  };

  const handleCreateCombo = async (e) => {
    e.preventDefault();
    if (cmbTitle.trim().length < 4) return;
    setBusy('combo');
    try {
      await spaPetCrmService.createCombo({
        title: cmbTitle.trim(),
        paidSessions: Number(cmbPaid) || 5,
        bonusSessions: Number(cmbBonus) || 0,
        totalPrice: Number(cmbPrice) || 850000,
        validityDays: Number(cmbDays) || 90,
      });
      setCmbTitle('');
      await loadState();
      notify('success', 'Đã mở bán Gói Combo liệu trình mới (doanh thu được Admin bảo vệ qua tài khoản Ký quỹ)!');
    } catch (err) {
      notify('error', err?.message || 'Không thể tạo gói combo.');
    } finally {
      setBusy('');
    }
  };

  const handleRedeemQr = async (e) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    setBusy('qr');
    try {
      const res = await spaPetCrmService.redeemPassByQr({
        qrToken: qrInput.trim(),
        note: qrNote.trim(),
      });
      setQrInput('');
      setQrNote('');
      await loadState();
      notify(
        'success',
        `Quét QR thành công! Đã trừ buổi #${res.redemption.sessionNumber} (còn ${res.redemption.remainingAfter} buổi) — Admin giải ngân dần +${formatCurrency(res.redemption.netReleasedToSpa)} cho Spa!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể quét mã QR trừ buổi.');
    } finally {
      setBusy('');
    }
  };

  const handleCreateRule = async (e) => {
    e.preventDefault();
    setBusy('rule');
    try {
      await spaPetCrmService.createReminderRule({
        title: remTitle.trim(),
        cycleDays: Number(remCycle) || 21,
        promoCode: remPromo.trim(),
        promoOffer: remOffer.trim(),
      });
      await loadState();
      notify('success', 'Đã lưu kịch bản nhắc lịch định kỳ kèm ưu đãi khách quen!');
    } catch (err) {
      notify('error', err?.message || 'Không thể tạo kịch bản nhắc lịch.');
    } finally {
      setBusy('');
    }
  };

  const handleSendReminder = async () => {
    if (!activePassport) return;
    setBusy('send-rem');
    try {
      const res = await spaPetCrmService.sendAutoReminder({
        ruleId: activeRuleId,
        petPassportId: activePassport.id,
      });
      await loadState();
      notify(
        'success',
        `Đã gửi lời nhắc đặt lịch lại tới bé ${activePassport.petName} (${res.sentThisWeek}/${res.maxPerWeek} lượt/tuần theo giới hạn Admin)!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể gửi nhắc lịch tự động.');
    } finally {
      setBusy('');
    }
  };

  const handleCreateFlag = async (e) => {
    e.preventDefault();
    if (!activePassport || flagNote.trim().length < 4) return;
    setBusy('flag');
    try {
      await spaPetCrmService.createInternalFlag({
        petPassportId: activePassport.id,
        flagType,
        note: flagNote.trim(),
      });
      setFlagNote('');
      await loadState();
      notify('success', 'Đã lưu ghi chú/đánh dấu nội bộ (được Admin giám sát tính khách quan).');
    } catch (err) {
      notify('error', err?.message || 'Không thể lưu ghi chú nội bộ.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div
          data-testid="spa-crm-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header & Sub-tab Switcher */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <PawPrint className="w-5 h-5 text-purple-600" />
              Hồ sơ Thú cưng dùng chung, Gói liệu trình &amp; Giữ chân (Pet CRM)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tra cứu Hộ chiếu thú cưng trước giờ hẹn • Quét QR trừ buổi Combo Ký quỹ • Nhắc lịch chu kỳ &amp; Đánh giá 2 chiều
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'passports', label: `1. Hộ chiếu Thú cưng (${passports.length})`, icon: PawPrint, testId: 'spa-crm-sub-passports' },
              { id: 'combos', label: `2. Gói Combo & Quét QR (${passes.length})`, icon: QrCode, testId: 'spa-crm-sub-combos' },
              { id: 'retention', label: '3. Nhắc lịch, Ghi chú & Đánh giá', icon: BellRing, testId: 'spa-crm-sub-retention' },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={t.testId}
                  onClick={() => setSubTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    subTab === t.id
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {subTab === 'passports' ? (
        /* ==================== SUB-TAB 1: SHARED PET PASSPORT ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Pet Passport list */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5 shadow-xs">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Danh sách Hộ chiếu thú cưng ({passports.length})
            </h3>
            {passports.map((pp) => {
              const selected = activePassport?.id === pp.id;
              const sensMeta = SENSITIVITY_LEVELS.find((s) => s.id === pp.sensitivityLevel) || SENSITIVITY_LEVELS[0];
              return (
                <button
                  key={pp.id}
                  type="button"
                  data-testid={`spa-pp-item-${pp.id}`}
                  onClick={() => {
                    setSelectedPassportId(pp.id);
                    setNoteSens(pp.sensitivityLevel || 'MEDIUM');
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1 text-xs ${
                    selected
                      ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40'
                      : 'border-slate-200 dark:border-slate-700 hover:border-purple-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-slate-900 dark:text-white">
                      {pp.species === 'cat' ? '🐱' : '🐶'} {pp.petName} ({pp.breed})
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${sensMeta.cls}`}>
                      {pp.sensitivityLevel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Chủ: <strong>{pp.ownerName}</strong> • {pp.weightKg} kg
                  </p>
                  <p
                    data-testid={`spa-pp-phone-${pp.id}`}
                    className="text-[10.5px] font-mono text-slate-500 flex items-center gap-1"
                  >
                    {pp.phoneMasked && <Lock className="w-3 h-3 text-amber-600" />}
                    <span>SĐT: {pp.ownerPhone}</span>
                    {pp.phoneMasked && (
                      <span className="text-amber-700 dark:text-amber-300 font-sans font-bold">
                        (Đã ẩn sau dịch vụ)
                      </span>
                    )}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Selected Pet Passport detail & Spa Professional Note Form */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs text-xs">
            {activePassport ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Hộ chiếu bé {activePassport.petName} — {activePassport.breed} ({activePassport.weightKg} kg)
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Chủ nuôi: <strong>{activePassport.ownerName}</strong> • SĐT:{' '}
                      <strong className="font-mono">{activePassport.ownerPhone}</strong>
                      {activePassport.phoneMasked && ' (Admin đã ẩn số thật sau khi hoàn tất dịch vụ)'}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold ${
                      activePassport.shareWithShops
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {activePassport.shareWithShops
                      ? '✓ Khách đồng ý chia sẻ Shop tư vấn hạt'
                      : '🔒 Chỉ chia sẻ Spa (không chia sẻ Shop)'}
                  </span>
                </div>

                {/* Pre-appointment medical & temperament summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-1">
                    <p className="font-black text-rose-800 dark:text-rose-200">Dị ứng &amp; Da nhạy cảm</p>
                    {(activePassport.allergies || []).length > 0 ? (
                      activePassport.allergies.map((al, i) => <p key={i}>• {al}</p>)
                    ) : (
                      <p className="text-slate-400">Chưa ghi nhận dị ứng</p>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1">
                    <p className="font-black text-amber-800 dark:text-amber-200">Tính cách &amp; Nỗi sợ</p>
                    {(activePassport.temperamentTraits || []).length > 0 ? (
                      activePassport.temperamentTraits.map((tr, i) => <p key={i}>• {tr}</p>)
                    ) : (
                      <p className="text-slate-400">Thân thiện, bình thường</p>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1">
                    <p className="font-black text-emerald-800 dark:text-emerald-200">Lịch sử Tiêm phòng</p>
                    {(activePassport.vaccinationHistory || []).length > 0 ? (
                      activePassport.vaccinationHistory.map((vc, i) => (
                        <p key={i}>• {vc.name} (HSD: {vc.validUntil})</p>
                      ))
                    ) : (
                      <p className="text-slate-400">Chưa có sổ tiêm</p>
                    )}
                  </div>
                </div>

                {/* Append Spa Professional Note & Style Reference Photo */}
                <form
                  onSubmit={handleAppendSpaNote}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <p className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    Cập nhật Ghi chú chuyên môn sau buổi làm, Độ nhạy cảm &amp; Ảnh kiểu cắt mẫu
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Ghi chú chuyên môn (lưu xuyên suốt Hộ chiếu cho lần hẹn sau)
                      </label>
                      <input
                        type="text"
                        required
                        data-testid="spa-pp-note-input"
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="VD: Dùng lược 10mm cho thân, cắt kéo vùng mặt, sấy tốc độ thấp tránh làm bé sợ..."
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Độ nhạy cảm
                      </label>
                      <select
                        data-testid="spa-pp-sens-select"
                        value={noteSens}
                        onChange={(e) => setNoteSens(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                      >
                        {SENSITIVITY_LEVELS.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                        <Camera className="w-3.5 h-3.5 text-purple-600" />
                        URL Ảnh kiểu cắt mẫu
                      </label>
                      <input
                        type="url"
                        data-testid="spa-pp-style-url"
                        value={styleUrl}
                        onChange={(e) => setStyleUrl(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Mô tả kiểu cắt mẫu
                      </label>
                      <input
                        type="text"
                        data-testid="spa-pp-style-caption"
                        value={styleCaption}
                        onChange={(e) => setStyleCaption(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    data-testid="spa-pp-save-note-btn"
                    disabled={busy === 'note'}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    + Lưu ghi chú chuyên môn &amp; Ảnh mẫu vào Hộ chiếu bé
                  </button>
                </form>

                {/* Existing Spa Notes & Style Photos */}
                <div className="space-y-2">
                  <p className="font-black text-slate-700 dark:text-slate-300">
                    Lịch sử ghi chú chuyên môn ({activePassport.spaProfessionalNotes?.length || 0}) &amp; Ảnh kiểu cắt mẫu ({activePassport.styleReferencePhotos?.length || 0}):
                  </p>
                  {(activePassport.spaProfessionalNotes || []).map((n) => (
                    <div
                      key={n.id}
                      data-testid={`spa-pp-saved-note-${n.id}`}
                      className="p-2.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800 flex items-center justify-between gap-2"
                    >
                      <span>
                        <strong>{n.addedBy}:</strong> {n.note}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">{n.at}</span>
                    </div>
                  ))}
                  {activePassport.styleReferencePhotos?.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      {activePassport.styleReferencePhotos.map((ph, idx) => (
                        <div key={idx} className="w-40 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                          <img src={ph.url} alt={ph.caption} className="w-full h-24 object-cover" />
                          <p className="p-1.5 text-[10px] text-slate-600 dark:text-slate-300 line-clamp-2">
                            {ph.caption}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="text-slate-400 text-center py-8">Chưa có Hộ chiếu thú cưng nào.</p>
            )}
          </div>
        </div>
      ) : subTab === 'combos' ? (
        /* ==================== SUB-TAB 2: PREPAID COMBOS & QR SESSION REDEMPTION ==================== */
        <div className="space-y-5 text-xs">
          {/* QR Redemption Scanner Box */}
          <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-sky-50 dark:from-indigo-950/40 dark:via-purple-950/30 dark:to-slate-900 rounded-2xl border-2 border-purple-300 dark:border-purple-700 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-purple-900 dark:text-purple-200 flex items-center gap-2">
                <QrCode className="w-5 h-5 text-purple-600" />
                Quét mã QR trên màn hình Khách để trừ 1 buổi liệu trình (Giải ngân Ký quỹ từng buổi)
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-black">
                ESCROW RELEASE PER SESSION
              </span>
            </div>
            <form onSubmit={handleRedeemQr} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                required
                data-testid="spa-qr-token-input"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Nhập / quét mã QR thẻ liệu trình (VD: PTK-A1B2C3D4)..."
                className="md:col-span-5 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono font-black uppercase"
              />
              <input
                type="text"
                data-testid="spa-qr-note-input"
                value={qrNote}
                onChange={(e) => setQrNote(e.target.value)}
                placeholder="Ghi chú check-in buổi này (VD: Tắm sục Ozone + cắt móng)..."
                className="md:col-span-4 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <button
                type="submit"
                data-testid="spa-qr-redeem-btn"
                disabled={busy === 'qr'}
                className="md:col-span-3 py-2 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
              >
                {busy === 'qr' ? 'Đang trừ buổi...' : '✓ Quét QR & Trừ 1 buổi'}
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Create Prepaid Combo */}
            <form
              onSubmit={handleCreateCombo}
              className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-purple-600" />
                Mở bán Gói Combo / Thẻ liệu trình trả trước
              </h3>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Tên gói liệu trình</label>
                <input
                  type="text"
                  required
                  data-testid="spa-cmb-title"
                  value={cmbTitle}
                  onChange={(e) => setCmbTitle(e.target.value)}
                  placeholder="VD: Combo 5 buổi Tắm Spa — Tặng 1 buổi"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Số buổi mua</label>
                  <input
                    type="number"
                    min="1"
                    data-testid="spa-cmb-paid"
                    value={cmbPaid}
                    onChange={(e) => setCmbPaid(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Số buổi tặng thêm</label>
                  <input
                    type="number"
                    min="0"
                    data-testid="spa-cmb-bonus"
                    value={cmbBonus}
                    onChange={(e) => setCmbBonus(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giá bán cả gói (₫)</label>
                  <input
                    type="number"
                    min="50000"
                    step="10000"
                    data-testid="spa-cmb-price"
                    value={cmbPrice}
                    onChange={(e) => setCmbPrice(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold text-orange-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn sử dụng (ngày)</label>
                  <input
                    type="number"
                    min="7"
                    data-testid="spa-cmb-days"
                    value={cmbDays}
                    onChange={(e) => setCmbDays(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                data-testid="spa-cmb-create-btn"
                disabled={busy === 'combo'}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
              >
                + Mở bán Gói Combo mới
              </button>
            </form>

            {/* Active Customer Passes & Escrow Breakdown */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Thẻ liệu trình Khách đã mua ({passes.length}) &amp; Gói đang mở bán ({combos.length})
              </h3>
              {passes.length === 0 ? (
                <p className="text-slate-400 py-4 text-center">
                  Chưa có khách nào mua gói liệu trình. Khi khách mua, mã QR và tiến độ giải ngân ký quỹ từng buổi sẽ hiện tại đây.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {passes.map((ps) => (
                    <div
                      key={ps.id}
                      data-testid={`spa-pass-row-${ps.id}`}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-black text-slate-900 dark:text-white">
                          {ps.comboTitle} — Bé {ps.petName} ({ps.customerName})
                        </span>
                        <span className="font-mono px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 font-black">
                          QR: {ps.qrToken}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-[11px]">
                        <span>
                          Buổi: <strong>{ps.usedSessions}/{ps.totalSessions} đã dùng</strong> (Còn <strong>{ps.remainingSessions}</strong>)
                        </span>
                        <span className="text-sky-700 dark:text-sky-300">
                          Admin giữ ký quỹ: <strong>{formatCurrency(ps.escrowHeldAmount)}</strong>
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-300">
                          Đã giải ngân Spa: <strong>{formatCurrency(ps.escrowReleasedAmount)}</strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ==================== SUB-TAB 3: AUTO-REMINDERS, INTERNAL FLAGS & TWO-WAY REVIEWS ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          {/* Auto-Reminder Script & Trigger */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <BellRing className="w-4 h-4 text-sky-600" />
              Nhắc lịch đặt lại tự động theo chu kỳ (14–30 ngày)
            </h3>
            <p className="text-[11px] text-slate-500">
              Admin giới hạn tối đa <strong>{crm.config?.maxAutoRemindersPerWeek || 2} tin/tuần</strong> cho mỗi khách để chống spam làm phiền.
            </p>

            <form onSubmit={handleCreateRule} className="space-y-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
              <input
                type="text"
                data-testid="spa-rem-title"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Tên kịch bản nhắc lịch..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min="7"
                  max="90"
                  data-testid="spa-rem-cycle"
                  value={remCycle}
                  onChange={(e) => setRemCycle(e.target.value)}
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold"
                  title="Chu kỳ (ngày)"
                />
                <input
                  type="text"
                  data-testid="spa-rem-promo"
                  value={remPromo}
                  onChange={(e) => setRemPromo(e.target.value)}
                  placeholder="Mã ưu đãi"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono uppercase"
                />
                <button
                  type="submit"
                  data-testid="spa-rem-create-btn"
                  disabled={busy === 'rule'}
                  className="rounded-xl bg-slate-900 dark:bg-sky-600 text-white font-extrabold cursor-pointer"
                >
                  + Lưu kịch bản
                </button>
              </div>
              <input
                type="text"
                value={remOffer}
                onChange={(e) => setRemOffer(e.target.value)}
                placeholder="Mô tả ưu đãi khách quen..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </form>

            {/* Trigger reminder to selected Pet */}
            <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2.5">
              <p className="font-black text-sky-900 dark:text-sky-200">Gửi lời nhắc đặt lại cho khách đến chu kỳ:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={activeRuleId}
                  onChange={(e) => setSelectedRuleId(e.target.value)}
                  className="rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                >
                  {reminderRules.map((r) => (
                    <option key={r.id} value={r.id}>
                      Chu kỳ {r.cycleDays}d • {r.title} ({r.promoCode})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="spa-rem-send-btn"
                  disabled={busy === 'send-rem' || !activePassport}
                  onClick={handleSendReminder}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Gửi nhắc lịch cho bé {activePassport?.petName || '...'}
                </button>
              </div>
            </div>
          </div>

          {/* Internal Customer/Pet Flags & Two-Way Reviews */}
          <div className="lg:col-span-6 space-y-5">
            <form
              onSubmit={handleCreateFlag}
              className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Flag className="w-4 h-4 text-amber-600" />
                Ghi chú nội bộ đặc tính bé &amp; Đánh dấu lịch sử khách hàng
              </h3>
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                Admin giám sát toàn bộ nhãn gắn để gỡ bỏ các ghi chú cảm tính, sai sự thật.
              </p>
              <select
                data-testid="spa-flag-type"
                value={flagType}
                onChange={(e) => setFlagType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
              >
                {INTERNAL_FLAG_TYPES.map((ft) => (
                  <option key={ft.id} value={ft.id}>{ft.label}</option>
                ))}
              </select>
              <input
                type="text"
                required
                data-testid="spa-flag-note"
                value={flagNote}
                onChange={(e) => setFlagNote(e.target.value)}
                placeholder="Mô tả khách quan (VD: Bé nhạy cảm khi cắt móng, cần rọ mõm nhẹ; hoặc đến trễ 25 phút)..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <button
                type="submit"
                data-testid="spa-flag-submit-btn"
                disabled={busy === 'flag' || !activePassport}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
              >
                + Lưu ghi chú / Đánh dấu nội bộ cho {activePassport?.ownerName || 'Khách'}
              </button>

              {internalFlags.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-700">
                  {internalFlags.map((fl) => (
                    <div
                      key={fl.id}
                      data-testid={`spa-flag-item-${fl.id}`}
                      className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span>
                        <strong>[{fl.flagType}]</strong> {fl.petName} ({fl.customerName}): {fl.note}
                      </span>
                      <span className="text-[10px] font-bold text-slate-500 shrink-0">{fl.moderationStatus}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>

            {/* Two-Way Reviews received */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-2.5 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                Đánh giá 2 chiều (Chất lượng Spa &amp; Thợ Grooming) ({reviews.length})
              </h3>
              {reviews.length === 0 ? (
                <p className="text-slate-400 py-3 text-center">Chưa có đánh giá 2 chiều nào.</p>
              ) : (
                reviews.map((rv) => (
                  <div
                    key={rv.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-1 text-[11px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-black text-slate-900 dark:text-white">
                        {rv.customerName} (Bé {rv.petName})
                      </span>
                      <span className="font-bold text-amber-600">
                        Spa: {rv.spaRating}★ • Thợ ({rv.groomerName}): {rv.groomerRating}★
                      </span>
                    </div>
                    {rv.comment && <p className="italic text-slate-600 dark:text-slate-300">"{rv.comment}"</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SpaPetCrmPanel;
