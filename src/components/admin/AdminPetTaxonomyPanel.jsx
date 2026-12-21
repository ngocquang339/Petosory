import React, { useState } from 'react';
import { PawPrint, Plus, Scale, Syringe, ShieldAlert, Trash2, Edit3 } from 'lucide-react';
import { customerGovernanceService } from '../../services/customerGovernanceService';

const formatWeightLines = (ranges = []) =>
  (ranges || [])
    .map((r) => `${r.ageGroup} | ${r.minKg} | ${r.maxKg} | ${r.note || ''}`.trim())
    .join('\n');

const formatScheduleLines = (items = [], mainKey = 'vaccineName') =>
  (items || [])
    .map((s) => `${s.ageLabel} | ${s[mainKey] || ''} | ${s.intervalNote || ''}`.trim())
    .join('\n');

const EMPTY_FORM = {
  id: '',
  speciesCode: '',
  species: '',
  breeds: '',
  lifeStages: '',
  weightByAgeRanges: '',
  standardAllergies: '',
  vaccinationSchedule: '',
  dewormingSchedule: '',
};

export const AdminPetTaxonomyPanel = ({ petTaxonomy = [], onRefresh, onNotify }) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const handleLoadEdit = (tax) => {
    setForm({
      id: tax.id || '',
      speciesCode: tax.speciesCode || '',
      species: tax.species || '',
      breeds: (tax.breeds || []).join(', '),
      lifeStages: (tax.lifeStages || []).join(', '),
      weightByAgeRanges: formatWeightLines(tax.weightByAgeRanges),
      standardAllergies: (tax.standardAllergies || []).join(', '),
      vaccinationSchedule: formatScheduleLines(tax.vaccinationSchedule, 'vaccineName'),
      dewormingSchedule: formatScheduleLines(tax.dewormingSchedule, 'protocol'),
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.species.trim()) return;
    setSaving(true);
    try {
      await customerGovernanceService.adminSavePetTaxonomy({
        id: form.id || undefined,
        speciesCode: form.speciesCode || form.species.toLowerCase().slice(0, 12),
        species: form.species,
        breeds: form.breeds,
        lifeStages: form.lifeStages,
        weightByAgeRanges: form.weightByAgeRanges,
        standardAllergies: form.standardAllergies,
        vaccinationSchedule: form.vaccinationSchedule,
        dewormingSchedule: form.dewormingSchedule,
      });
      await onRefresh?.();
      setForm(EMPTY_FORM);
      onNotify?.(
        'success',
        'Đã lưu Kho Dữ liệu chuẩn Thú cưng — đồng bộ ngay tới toàn bộ bộ lọc, hồ sơ thú cưng & lịch chăm sóc.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu dữ liệu gốc thú cưng.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tax) => {
    setDeletingId(tax.id);
    try {
      await customerGovernanceService.adminDeletePetTaxonomy(tax.id);
      await onRefresh?.();
      if (form.id === tax.id) setForm(EMPTY_FORM);
      onNotify?.('success', `Đã xóa nhóm "${tax.species}" khỏi kho dữ liệu gốc.`);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xóa nhóm dữ liệu gốc.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/60 p-4 rounded-2xl text-xs text-orange-950 dark:text-orange-200">
        <p className="font-bold flex items-center gap-1.5">
          <PawPrint className="w-4 h-4 text-orange-600" />
          Kho Dữ liệu chuẩn Thú cưng toàn sàn (Pet Master Data / Taxonomy)
        </p>
        <p className="mt-1 text-orange-900/90 dark:text-orange-300/90">
          Chuẩn hóa đồng nhất Loài, Giống, <strong>Khung cân nặng chuẩn theo độ tuổi</strong>, Đặc điểm sức khỏe/dị ứng và{' '}
          <strong>Lịch tiêm phòng / tẩy giun tham khảo</strong> — đồng bộ tự động tới trang Hồ sơ thú cưng, Cẩm nang tra cứu &amp; Bộ lọc tìm kiếm.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Existing Master Taxonomy Cards */}
        <div className="xl:col-span-7 space-y-4">
          {petTaxonomy.map((tax) => (
            <div
              key={tax.id}
              data-testid={`admin-tax-card-${tax.id}`}
              className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PawPrint className="w-4 h-4 text-orange-500" />
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">{tax.species}</h4>
                  <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400">
                    {tax.speciesCode || 'other'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`admin-tax-edit-${tax.id}`}
                    onClick={() => handleLoadEdit(tax)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" /> Sửa
                  </button>
                  <button
                    type="button"
                    data-testid={`admin-tax-del-${tax.id}`}
                    disabled={deletingId === tax.id}
                    onClick={() => handleDelete(tax)}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 hover:bg-rose-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Breeds */}
              <div>
                <p className="text-[11px] font-bold text-slate-500 mb-1">
                  Danh sách giống chuẩn ({(tax.breeds || []).length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(tax.breeds || []).map((b) => (
                    <span
                      key={b}
                      className="px-2 py-0.5 rounded-full text-[11px] bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200/70 dark:border-orange-800/50"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              </div>

              {/* Weight by Age Ranges */}
              {(tax.weightByAgeRanges || []).length > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/70 space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5 text-sky-500" />
                    Khung cân nặng chuẩn theo từng độ tuổi:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {tax.weightByAgeRanges.map((w, i) => (
                      <div
                        key={`${w.ageGroup}-${i}`}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800 dark:text-slate-100">{w.ageGroup}</span>
                          <span className="font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                            {w.minKg}–{w.maxKg} kg
                          </span>
                        </div>
                        {w.note && <p className="text-[10px] text-slate-500 mt-0.5">{w.note}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Allergies & Health Traits */}
              <div>
                <p className="text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3 text-rose-500" />
                  Đặc điểm sức khỏe &amp; dị ứng thường gặp:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(tax.standardAllergies || []).map((a) => (
                    <span
                      key={a}
                      className="px-2 py-0.5 rounded-full text-[11px] bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>

              {/* Vaccination & Deworming Schedules */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/50 space-y-1">
                  <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                    <Syringe className="w-3.5 h-3.5" /> Lịch tiêm phòng tham khảo ({(tax.vaccinationSchedule || []).length})
                  </p>
                  {(tax.vaccinationSchedule || []).map((v, i) => (
                    <p key={`${v.ageLabel}-${i}`} className="text-[11px] text-slate-700 dark:text-slate-300">
                      • <strong>{v.ageLabel}:</strong> {v.vaccineName}
                      {v.intervalNote ? <span className="text-slate-500"> ({v.intervalNote})</span> : ''}
                    </p>
                  ))}
                </div>

                <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/50 space-y-1">
                  <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    Lịch tẩy giun / ký sinh trùng ({(tax.dewormingSchedule || []).length})
                  </p>
                  {(tax.dewormingSchedule || []).map((d, i) => (
                    <p key={`${d.ageLabel}-${i}`} className="text-[11px] text-slate-700 dark:text-slate-300">
                      • <strong>{d.ageLabel}:</strong> {d.protocol}
                      {d.intervalNote ? <span className="text-slate-500"> ({d.intervalNote})</span> : ''}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Right: Master Taxonomy Create / Update Form */}
        <div className="xl:col-span-5">
          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3 sticky top-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-orange-500" />
                <span>{form.id ? 'Chỉnh sửa Nhóm Loài chuẩn' : 'Thêm Nhóm Loài vào Master Data'}</span>
              </h4>
              {form.id && (
                <button
                  type="button"
                  onClick={() => setForm(EMPTY_FORM)}
                  className="text-[11px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Hủy sửa
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tên nhóm loài *
                </label>
                <input
                  type="text"
                  required
                  data-testid="admin-tax-species"
                  value={form.species}
                  onChange={(e) => setForm({ ...form, species: e.target.value })}
                  placeholder="VD: Cá cảnh (Aquatic)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mã loài
                </label>
                <input
                  type="text"
                  data-testid="admin-tax-code"
                  value={form.speciesCode}
                  onChange={(e) => setForm({ ...form, speciesCode: e.target.value })}
                  placeholder="VD: fish"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Danh sách giống chuẩn (cách nhau dấu phẩy)
              </label>
              <textarea
                rows={2}
                data-testid="admin-tax-breeds"
                value={form.breeds}
                onChange={(e) => setForm({ ...form, breeds: e.target.value })}
                placeholder="VD: Cá Koi Nhật, Cá Betta Halfmoon, Cá Vàng Ranchu"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Khung cân nặng chuẩn theo độ tuổi (mỗi dòng: Độ tuổi | Min kg | Max kg | Ghi chú)
              </label>
              <textarea
                rows={3}
                data-testid="admin-tax-weights"
                value={form.weightByAgeRanges}
                onChange={(e) => setForm({ ...form, weightByAgeRanges: e.target.value })}
                placeholder="VD: Con non (< 6 tháng) | 0.2 | 0.8 | Theo dõi phát triển đều"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Đặc điểm sức khỏe &amp; dị ứng thường gặp (dấu phẩy)
              </label>
              <input
                type="text"
                data-testid="admin-tax-allergies"
                value={form.standardAllergies}
                onChange={(e) => setForm({ ...form, standardAllergies: e.target.value })}
                placeholder="VD: Nhạy cảm sốc nhiệt, Nấm trắng do nước bẩn"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Lịch tiêm phòng tham khảo (mỗi dòng: Độ tuổi | Mũi tiêm / Tầm soát | Chu kỳ)
              </label>
              <textarea
                rows={2}
                data-testid="admin-tax-vaccines"
                value={form.vaccinationSchedule}
                onChange={(e) => setForm({ ...form, vaccinationSchedule: e.target.value })}
                placeholder="VD: 8 tuần tuổi | Mũi vaccine nền | Nhắc lại sau 28 ngày"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Lịch tẩy giun / ký sinh trùng (mỗi dòng: Độ tuổi | Phác đồ | Tần suất)
              </label>
              <textarea
                rows={2}
                data-testid="admin-tax-deworming"
                value={form.dewormingSchedule}
                onChange={(e) => setForm({ ...form, dewormingSchedule: e.target.value })}
                placeholder="VD: Định kỳ > 6 tháng | Tẩy nội ký sinh trùng phổ rộng | Mỗi 3 tháng/lần"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono"
              />
            </div>

            <button
              type="submit"
              data-testid="admin-tax-save-btn"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Đang lưu Master Pet Data...' : 'Lưu vào Kho Dữ liệu chuẩn toàn sàn'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AdminPetTaxonomyPanel;
