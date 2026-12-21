import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PawPrint,
  QrCode,
  BellRing,
  Star,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Share2,
  Calendar,
  Plus,
} from 'lucide-react';
import {
  spaPetCrmService,
  PET_ALLERGY_OPTIONS,
  PET_TEMPERAMENT_OPTIONS,
} from '../../services/spaPetCrmService';
import { formatCurrency } from '../../utils/helpers';

// Compact deterministic SVG QR pattern driven by qrToken so customers have a scannable visual card
const SimpleQrGraphic = ({ token = 'PTK-0000' }) => {
  const seed = String(token).split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 7), 17);
  const cells = [];
  for (let r = 0; r < 9; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3);
      const filled = isCorner || ((seed + r * 13 + c * 29 + r * c * 7) % 3 === 0);
      if (filled) cells.push(<rect key={`${r}-${c}`} x={c * 8 + 4} y={r * 8 + 4} width="6.5" height="6.5" rx="1" fill="currentColor" />);
    }
  }
  return (
    <svg viewBox="0 0 80 80" className="w-20 h-20 text-slate-900 dark:text-white bg-white dark:bg-slate-950 p-1.5 rounded-xl border border-slate-300 dark:border-slate-600 shrink-0">
      {cells}
    </svg>
  );
};

export const CustomerPetCrmHub = ({ onToast }) => {
  const [crm, setCrm] = useState(() => spaPetCrmService.getStateSync());
  const [activeTab, setActiveTab] = useState('passports'); // 'passports' | 'combos' | 'reminders'
  const [busy, setBusy] = useState('');

  // Quick Add Pet Passport form
  const [showAddForm, setShowAddForm] = useState(false);
  const [petName, setPetName] = useState('');
  const [species, setSpecies] = useState('dog');
  const [breed, setBreed] = useState('');
  const [weightKg, setWeightKg] = useState('5.5');
  const [selectedAllergies, setSelectedAllergies] = useState([]);
  const [selectedTraits, setSelectedTraits] = useState([]);
  const [shareWithShops, setShareWithShops] = useState(true);

  // Two-Way Review (Spa + Groomer)
  const [spaRating, setSpaRating] = useState(5);
  const [groomerRating, setGroomerRating] = useState(5);
  const [groomerName, setGroomerName] = useState('Lê Minh Thư (Master Groomer)');
  const [reviewComment, setReviewComment] = useState('');

  const loadCrm = async () => {
    const data = await spaPetCrmService.getState();
    setCrm(data);
  };

  useEffect(() => {
    loadCrm();
    const onUpd = () => loadCrm();
    window.addEventListener('petosory:spa-pet-crm-updated', onUpd);
    return () => window.removeEventListener('petosory:spa-pet-crm-updated', onUpd);
  }, []);

  const passports = crm.passports || [];
  const combos = crm.combos || [];
  const passes = crm.passes || [];
  const reminders = crm.reminderLogs || [];
  const reviews = crm.twoWayReviews || [];

  const handleToggleShareShop = async (pp) => {
    setBusy(`share-${pp.id}`);
    try {
      await spaPetCrmService.upsertCustomerPassport({
        ...pp,
        shareWithShops: !pp.shareWithShops,
      });
      await loadCrm();
      onToast?.(
        !pp.shareWithShops
          ? `Đã bật chia sẻ Hộ chiếu bé ${pp.petName} cho Shop để tư vấn hạt & phụ kiện chuẩn hơn!`
          : `Đã tắt chia sẻ Hộ chiếu bé ${pp.petName} với Shop.`
      );
    } catch (err) {
      alert(err?.message || 'Không thể cập nhật quyền chia sẻ.');
    } finally {
      setBusy('');
    }
  };

  const handleCreatePassport = async (e) => {
    e.preventDefault();
    if (!petName.trim()) return;
    setBusy('add-pp');
    try {
      await spaPetCrmService.upsertCustomerPassport({
        petName: petName.trim(),
        species,
        breed: breed.trim() || (species === 'cat' ? 'Mèo Anh Lông Ngắn' : 'Poodle'),
        weightKg: Number(weightKg) || 5,
        allergies: selectedAllergies,
        temperamentTraits: selectedTraits,
        shareWithShops,
      });
      setPetName('');
      setBreed('');
      setSelectedAllergies([]);
      setSelectedTraits([]);
      setShowAddForm(false);
      await loadCrm();
      onToast?.(`Đã tạo Hộ chiếu thú cưng dùng chung cho bé ${petName.trim()}!`);
    } catch (err) {
      alert(err?.message || 'Không thể tạo Hộ chiếu thú cưng.');
    } finally {
      setBusy('');
    }
  };

  const handleBuyCombo = async (combo) => {
    setBusy(`buy-${combo.id}`);
    try {
      const firstPet = passports[0];
      const res = await spaPetCrmService.purchaseCombo(combo.id, {
        petPassportId: firstPet?.id || null,
        petName: firstPet?.petName || 'Mochi',
      });
      await loadCrm();
      onToast?.(
        `Đã mua "${combo.title}"! Tiền được Admin giữ ký quỹ an toàn & mã QR check-in của bạn là ${res.pass.qrToken}.`
      );
    } catch (err) {
      alert(err?.message || 'Không thể mua gói combo.');
    } finally {
      setBusy('');
    }
  };

  const handleSubmitTwoWayReview = async (e) => {
    e.preventDefault();
    setBusy('rev2');
    try {
      await spaPetCrmService.submitTwoWayReview({
        petName: passports[0]?.petName || 'Mochi',
        groomerName: groomerName.trim(),
        spaRating,
        groomerRating,
        comment: reviewComment.trim() || 'Spa sạch sẽ, thợ cắt tỉa khéo tay và nhẹ nhàng với bé!',
      });
      setReviewComment('');
      await loadCrm();
      onToast?.(`Đã gửi đánh giá 2 chiều (Spa ${spaRating}★ • Thợ ${groomerRating}★)!`);
    } catch (err) {
      alert(err?.message || 'Không thể gửi đánh giá.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div
      data-testid="customer-pet-crm-hub"
      className="bg-white dark:bg-[#111928] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5"
    >
      {/* Header & Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <PawPrint className="w-5 h-5 text-orange-500" />
            Hộ chiếu Thú cưng, Gói Combo Ký quỹ &amp; Nhắc lịch chăm sóc
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Đồng bộ lịch sử chăm sóc &amp; ảnh Before/After xuyên suốt • Thẻ liệu trình QR giải ngân từng buổi • Ưu đãi đặt lại chu kỳ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'passports', label: `Hộ chiếu Pet (${passports.length})`, icon: PawPrint, testId: 'cust-crm-tab-passports' },
            { id: 'combos', label: `Gói Combo & Mã QR (${passes.length})`, icon: QrCode, testId: 'cust-crm-tab-combos' },
            { id: 'reminders', label: `Nhắc lịch (${reminders.length}) & Đánh giá`, icon: BellRing, testId: 'cust-crm-tab-reminders' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={t.testId}
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === t.id
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== TAB 1: SHARED PET PASSPORT ==================== */}
      {activeTab === 'passports' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-slate-600 dark:text-slate-300">
              Spa xem sẵn dị ứng, sổ tiêm &amp; nỗi sợ của bé trước giờ hẹn. Bạn chủ động bật/tắt chia sẻ cho <strong>Shop</strong> để được tư vấn hạt &amp; phụ kiện chính xác hơn.
            </p>
            <button
              type="button"
              data-testid="cust-pp-add-toggle"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddForm ? 'Đóng form' : 'Tạo Hộ chiếu Pet mới'}</span>
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleCreatePassport}
              className="p-4 rounded-2xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  data-testid="cust-pp-new-name"
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  placeholder="Tên bé (VD: Bông)"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
                />
                <select
                  value={species}
                  onChange={(e) => setSpecies(e.target.value)}
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                >
                  <option value="dog">🐶 Chó</option>
                  <option value="cat">🐱 Mèo</option>
                </select>
                <input
                  type="text"
                  data-testid="cust-pp-new-breed"
                  value={breed}
                  onChange={(e) => setBreed(e.target.value)}
                  placeholder="Giống (VD: Corgi, ALN...)"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
                />
                <input
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="Cân nặng (kg)"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PET_ALLERGY_OPTIONS.slice(0, 4).map((al) => {
                  const active = selectedAllergies.includes(al);
                  return (
                    <button
                      key={al}
                      type="button"
                      onClick={() =>
                        setSelectedAllergies((p) => (p.includes(al) ? p.filter((x) => x !== al) : [...p, al]))
                      }
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        active ? 'bg-rose-600 text-white border-rose-600' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {al}
                    </button>
                  );
                })}
                {PET_TEMPERAMENT_OPTIONS.slice(0, 3).map((tr) => {
                  const active = selectedTraits.includes(tr);
                  return (
                    <button
                      key={tr}
                      type="button"
                      onClick={() =>
                        setSelectedTraits((p) => (p.includes(tr) ? p.filter((x) => x !== tr) : [...p, tr]))
                      }
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        active ? 'bg-amber-600 text-white border-amber-600' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {tr}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareWithShops}
                    onChange={(e) => setShareWithShops(e.target.checked)}
                    className="rounded text-orange-500"
                  />
                  <span>Đồng ý chia sẻ Hộ chiếu cho Shop để tư vấn hạt/phụ kiện phù hợp</span>
                </label>
                <button
                  type="submit"
                  data-testid="cust-pp-new-submit"
                  disabled={busy === 'add-pp'}
                  className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold cursor-pointer"
                >
                  Lưu Hộ chiếu thú cưng
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {passports.map((pp) => (
              <div
                key={pp.id}
                data-testid={`cust-pp-card-${pp.id}`}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      {pp.species === 'cat' ? '🐱' : '🐶'} Bé {pp.petName} — {pp.breed} ({pp.weightKg} kg)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Độ nhạy cảm: <strong>{pp.sensitivityLevel}</strong> • Cập nhật: {pp.updatedAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid={`cust-pp-share-toggle-${pp.id}`}
                    disabled={busy === `share-${pp.id}`}
                    onClick={() => handleToggleShareShop(pp)}
                    className={`px-3 py-1 rounded-full text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer border ${
                      pp.shareWithShops
                        ? 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-slate-200 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Share2 className="w-3 h-3" />
                    {pp.shareWithShops ? 'Đang chia sẻ Shop' : 'Chưa chia sẻ Shop'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10.5px]">
                  {(pp.allergies || []).map((al, i) => (
                    <span key={`a-${i}`} className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-bold">
                      Dị ứng: {al}
                    </span>
                  ))}
                  {(pp.temperamentTraits || []).map((tr, i) => (
                    <span key={`t-${i}`} className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-bold">
                      {tr}
                    </span>
                  ))}
                </div>

                {/* Timeline: Spa Professional Notes + Style Photos + Before/After */}
                {(pp.spaProfessionalNotes?.length > 0 || pp.beforeAfterTimeline?.length > 0) && (
                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700 space-y-2">
                    <p className="text-[11px] font-black text-purple-700 dark:text-purple-300 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      Dòng thời gian chăm sóc &amp; Ảnh kiểu cắt mẫu từ Spa:
                    </p>
                    {(pp.spaProfessionalNotes || []).slice(0, 3).map((n) => (
                      <div key={n.id} className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-purple-200/60 dark:border-purple-800/50 text-[11px]">
                        <p className="font-bold text-slate-800 dark:text-white">{n.note}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{n.addedBy} • {n.at}</p>
                      </div>
                    ))}
                    {pp.styleReferencePhotos?.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {pp.styleReferencePhotos.slice(0, 2).map((ph, idx) => (
                          <div key={idx} className="w-32 rounded-lg overflow-hidden border border-slate-200 bg-white dark:bg-slate-800">
                            <img src={ph.url} alt={ph.caption} className="w-full h-16 object-cover" />
                            <p className="p-1 text-[9.5px] text-slate-500 truncate">{ph.caption}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {pp.beforeAfterTimeline?.length > 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        <img src={pp.beforeAfterTimeline[0].beforePhotoUrl} alt="Before" className="w-full h-16 object-cover rounded-lg border border-slate-200" />
                        <img src={pp.beforeAfterTimeline[0].afterPhotoUrl} alt="After" className="w-full h-16 object-cover rounded-lg border border-emerald-300" />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: PREPAID COMBOS & SCANNABLE QR PASSES ==================== */}
      {activeTab === 'combos' && (
        <div className="space-y-5 text-xs">
          {/* Customer's Active Passes with QR Code */}
          {passes.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-purple-600" />
                Thẻ liệu trình của bạn — Đưa mã QR cho Spa quét trừ buổi khi Check-in ({passes.length})
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {passes.map((ps) => (
                  <div
                    key={ps.id}
                    data-testid={`cust-pass-card-${ps.id}`}
                    className="p-4 rounded-2xl border-2 border-purple-300 dark:border-purple-700 bg-gradient-to-br from-purple-50/70 via-white to-sky-50/70 dark:from-purple-950/30 dark:via-slate-900 dark:to-sky-950/20 flex flex-col sm:flex-row items-start gap-4"
                  >
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <SimpleQrGraphic token={ps.qrToken} />
                      <span
                        data-testid={`cust-pass-qr-${ps.id}`}
                        className="font-mono text-[11px] font-black text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/60 px-2 py-0.5 rounded-md"
                      >
                        {ps.qrToken}
                      </span>
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="font-black text-slate-900 dark:text-white text-sm">{ps.comboTitle}</p>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">
                          Còn {ps.remainingSessions}/{ps.totalSessions} buổi
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Bé <strong>{ps.petName}</strong> • Đã dùng: <strong>{ps.usedSessions} buổi</strong> • HSD: {ps.expiresAt}
                      </p>
                      <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-[10.5px] text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
                        <span>
                          Bảo vệ Ký quỹ Admin: còn giữ <strong>{formatCurrency(ps.escrowHeldAmount)}</strong> (chỉ giải ngân cho Spa từng buổi sau khi bạn đưa mã QR check-in!)
                        </span>
                      </div>
                      {ps.redemptionHistory?.length > 0 && (
                        <div className="text-[10.5px] text-slate-500 space-y-0.5">
                          {ps.redemptionHistory.slice(0, 2).map((h, i) => (
                            <p key={i}>• Buổi #{h.sessionNumber}: {h.note} ({h.at})</p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Available Prepaid Combos to Buy */}
          <div className="space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Gói Combo ưu đãi trả trước đang mở bán ({combos.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {combos.map((cmb) => (
                <div
                  key={cmb.id}
                  data-testid={`cust-combo-offer-${cmb.id}`}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-black text-slate-900 dark:text-white text-sm">{cmb.title}</h4>
                      <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 text-[10px] font-black shrink-0">
                        {cmb.totalSessions} buổi / {cmb.validityDays} ngày
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">{cmb.description}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700">
                    <div>
                      <span className="text-base font-black text-orange-600">{formatCurrency(cmb.totalPrice)}</span>
                      <span className="block text-[10px] text-slate-500">
                        ~{formatCurrency(Math.round(cmb.totalPrice / (cmb.totalSessions || 1)))}/buổi • Ký quỹ an toàn
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid={`cust-buy-combo-${cmb.id}`}
                      disabled={busy === `buy-${cmb.id}`}
                      onClick={() => handleBuyCombo(cmb)}
                      className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {busy === `buy-${cmb.id}` ? 'Đang mua...' : 'Mua gói ngay'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: AUTO-REMINDERS & TWO-WAY REVIEWS ==================== */}
      {activeTab === 'reminders' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          {/* Reminders received */}
          <div className="lg:col-span-6 space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <BellRing className="w-4 h-4 text-sky-600" />
              Lời nhắc đặt lại theo chu kỳ chăm sóc ({reminders.length})
            </h3>
            {reminders.length === 0 ? (
              <p className="text-slate-400 p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
                Chưa có lời nhắc đặt lịch định kỳ nào.
              </p>
            ) : (
              reminders.map((r) => (
                <div
                  key={r.id}
                  data-testid={`cust-rem-item-${r.id}`}
                  className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sky-900 dark:text-sky-200">
                      Bé {r.petName} • Chu kỳ {r.cycleDays} ngày ({r.spaName})
                    </span>
                    {r.promoCode && (
                      <span className="font-mono px-2 py-0.5 rounded bg-orange-100 text-orange-700 font-black">
                        Mã: {r.promoCode}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">{r.message}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                      {r.promoOffer}
                    </span>
                    <Link
                      to="/map"
                      className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center gap-1"
                    >
                      <Calendar className="w-3 h-3" />
                      Đặt lại ngay
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Two-Way Review Form (Spa + Groomer) */}
          <div className="lg:col-span-6 space-y-3">
            <form
              onSubmit={handleSubmitTwoWayReview}
              className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-3"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                Đánh giá 2 chiều: Chất lượng Spa &amp; Thợ Grooming
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Chấm điểm cơ sở Spa ({spaRating}★)
                  </label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        data-testid={`cust-rv2-spa-${s}`}
                        onClick={() => setSpaRating(s)}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star className={`w-5 h-5 ${s <= spaRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Chấm điểm Thợ Groomer ({groomerRating}★)
                  </label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        data-testid={`cust-rv2-groomer-${s}`}
                        onClick={() => setGroomerRating(s)}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star className={`w-5 h-5 ${s <= groomerRating ? 'fill-purple-500 text-purple-500' : 'text-slate-300'}`} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <input
                type="text"
                data-testid="cust-rv2-groomer-name"
                value={groomerName}
                onChange={(e) => setGroomerName(e.target.value)}
                placeholder="Tên thợ Grooming..."
                className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
              <textarea
                rows={2}
                data-testid="cust-rv2-comment"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Nhận xét về vệ sinh cơ sở Spa và thao tác nhẹ nhàng của thợ..."
                className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <button
                type="submit"
                data-testid="cust-rv2-submit-btn"
                disabled={busy === 'rev2'}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold cursor-pointer disabled:opacity-50"
              >
                Gửi đánh giá Spa &amp; Thợ
              </button>
            </form>

            {reviews.length > 0 && (
              <div className="space-y-2">
                {reviews.slice(0, 3).map((rv) => (
                  <div
                    key={rv.id}
                    data-testid={`cust-rv2-item-${rv.id}`}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-[11px]"
                  >
                    <p className="font-black text-slate-800 dark:text-white flex items-center justify-between">
                      <span>{rv.spaName} • Thợ {rv.groomerName}</span>
                      <span className="text-amber-600">Spa {rv.spaRating}★ / Thợ {rv.groomerRating}★</span>
                    </p>
                    {rv.comment && <p className="italic text-slate-600 dark:text-slate-300 mt-0.5">"{rv.comment}"</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerPetCrmHub;
