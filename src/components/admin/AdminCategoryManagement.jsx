import React, { useEffect, useMemo, useState } from 'react';
import {
  FolderTree,
  Plus,
  Edit3,
  Trash2,
  Check,
  X,
  Package,
  Award,
  Sparkles,
  CheckCircle2,
  XCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { productService } from '@/features/catalog/services/productService';
import {
  catalogGovernanceService,
  PET_SPECIES,
  PET_LIFE_STAGES,
  PET_HEALTH_TAGS,
} from '@/features/spa/services/catalogGovernanceService';
import Button from '@/shared/components/common/Button';

export const AdminCategoryManagement = ({
  categories = [],
  products = [],
  onCategoriesChanged,
  onNotify,
}) => {
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Master Brands + Proposals state
  const [gov, setGov] = useState(() => catalogGovernanceService.getGovernanceStateSync());
  const [newBrandName, setNewBrandName] = useState('');
  const [rejectDrafts, setRejectDrafts] = useState({});

  const loadGov = async () => {
    const data = await catalogGovernanceService.getGovernanceState();
    setGov(data);
  };

  useEffect(() => {
    loadGov();
    const onGov = () => loadGov();
    window.addEventListener('petosory:catalog-governance-updated', onGov);
    return () => window.removeEventListener('petosory:catalog-governance-updated', onGov);
  }, []);

  const masterBrands = gov?.config?.masterBrands || [];
  const proposals = gov?.proposals || [];
  const pendingProposals = proposals.filter((p) => p.status === 'PENDING');

  const productCountByCat = useMemo(() => {
    const counts = { all: products.length };
    products.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [products]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    try {
      const created = await productService.addCategory({
        name: newName,
        id: newSlug,
      });
      setNewName('');
      setNewSlug('');
      if (onCategoriesChanged) await onCategoriesChanged();
      if (onNotify) {
        onNotify(
          'success',
          `Đã thêm danh mục gốc "${created.name}" (${created.id}) — hiển thị ngay trên Cửa hàng & Chủ Shop.`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể thêm danh mục');
    } finally {
      setAdding(false);
    }
  };

  const handleSaveRename = async (categoryId) => {
    setBusyId(categoryId);
    try {
      const updated = await productService.updateCategory(categoryId, {
        name: editingName,
      });
      setEditingId(null);
      setEditingName('');
      if (onCategoriesChanged) await onCategoriesChanged();
      if (onNotify) onNotify('success', `Đã đổi tên danh mục thành "${updated.name}".`);
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể đổi tên danh mục');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (cat) => {
    setBusyId(cat.id);
    try {
      await productService.deleteCategory(cat.id);
      if (onCategoriesChanged) await onCategoriesChanged();
      if (onNotify) onNotify('info', `Đã xóa danh mục "${cat.name}".`);
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể xóa danh mục');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddBrand = async (e) => {
    e.preventDefault();
    const clean = newBrandName.trim();
    if (clean.length < 2) return;
    try {
      const next = Array.from(new Set([...masterBrands, clean]));
      await catalogGovernanceService.updateGovernanceConfig({ masterBrands: next });
      setNewBrandName('');
      await loadGov();
      if (onNotify) onNotify('success', `Đã bổ sung Thương hiệu chuẩn "${clean}" vào thư viện sàn.`);
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể thêm thương hiệu');
    }
  };

  const handleRemoveBrand = async (brand) => {
    try {
      const next = masterBrands.filter((b) => b !== brand);
      await catalogGovernanceService.updateGovernanceConfig({ masterBrands: next });
      await loadGov();
      if (onNotify) onNotify('info', `Đã gỡ thương hiệu "${brand}" khỏi danh sách chọn.`);
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể gỡ thương hiệu');
    }
  };

  const handleReviewProposal = async (proposal, decision) => {
    const note =
      decision === 'REJECTED'
        ? String(rejectDrafts[proposal.id] || 'Chưa đủ thông tin xác minh nguồn gốc thương hiệu/ngành hàng').trim()
        : 'Đã xác minh hợp lệ và đồng bộ vào dữ liệu chuẩn toàn sàn.';
    setBusyId(proposal.id);
    try {
      const res = await catalogGovernanceService.reviewProposal(proposal.id, {
        decision,
        adminNote: note,
      });
      await loadGov();
      if (res.addedCategory && onCategoriesChanged) {
        await onCategoriesChanged();
      }
      if (onNotify) {
        onNotify(
          decision === 'APPROVED' ? 'success' : 'info',
          decision === 'APPROVED'
            ? `Đã duyệt & thêm "${proposal.proposedName}" vào ${
                proposal.proposalType === 'BRAND' ? 'Thư viện Thương hiệu chuẩn' : 'Danh mục gốc toàn sàn'
              }!`
            : `Đã từ chối đề xuất "${proposal.proposedName}".`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể xử lý đề xuất');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: SHOP OWNER BRAND / CATEGORY PROPOSALS QUEUE */}
      <div
        data-testid="admin-proposals-section"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-amber-200 dark:border-amber-800/70 shadow-xs overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Đề xuất Thương hiệu / Danh mục mới từ Chủ Shop
            </h3>
            {pendingProposals.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                {pendingProposals.length} chờ xác minh
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-400">
            Khi Admin duyệt sẽ tự động thêm vào dữ liệu chuẩn toàn hệ thống
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-700">
          {proposals.length === 0 ? (
            <p className="p-6 text-xs text-slate-400 text-center italic">
              Chưa có đề xuất Thương hiệu / Danh mục mới nào từ các gian hàng.
            </p>
          ) : (
            proposals.map((prop) => (
              <div
                key={prop.id}
                data-testid={`admin-proposal-item-${prop.id}`}
                className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-700 text-white text-[10px] font-black uppercase">
                      {prop.proposalType === 'BRAND' ? 'Thương hiệu' : 'Danh mục'}
                    </span>
                    <strong className="text-sm text-slate-900 dark:text-white">
                      {prop.proposedName}
                    </strong>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        prop.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : prop.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {prop.status === 'APPROVED'
                        ? 'Đã duyệt & Đồng bộ'
                        : prop.status === 'REJECTED'
                        ? 'Đã từ chối'
                        : 'Chờ xác minh'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Đề xuất bởi <strong>{prop.shopName}</strong> ({prop.createdAt})
                    {prop.description ? ` — ${prop.description}` : ''}
                  </p>
                  {prop.proofUrl && (
                    <p className="text-[11px] text-sky-600 dark:text-sky-400 font-mono truncate">
                      Link xác minh: {prop.proofUrl}
                    </p>
                  )}
                </div>

                {prop.status === 'PENDING' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={rejectDrafts[prop.id] || ''}
                      onChange={(e) =>
                        setRejectDrafts((prev) => ({ ...prev, [prop.id]: e.target.value }))
                      }
                      placeholder="Lý do (nếu từ chối)..."
                      className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs w-44"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      icon={CheckCircle2}
                      data-testid={`admin-approve-proposal-${prop.id}`}
                      loading={busyId === prop.id}
                      onClick={() => handleReviewProposal(prop, 'APPROVED')}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      Duyệt &amp; Thêm
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={XCircle}
                      data-testid={`admin-reject-proposal-${prop.id}`}
                      loading={busyId === prop.id}
                      onClick={() => handleReviewProposal(prop, 'REJECTED')}
                      className="border-rose-300 text-rose-600 dark:border-rose-800 dark:text-rose-400"
                    >
                      Từ chối
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* SECTION 2: MASTER CATEGORIES */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <form
            onSubmit={handleAdd}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                <Plus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Thêm danh mục gốc
                </h3>
                <p className="text-[11px] text-slate-400">
                  Chuẩn hóa Master Category toàn sàn
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tên danh mục hiển thị *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="VD: Chuồng & Balo vận chuyển"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mã định danh (tùy chọn — tự tạo từ tên)
                </label>
                <input
                  type="text"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  placeholder="VD: carriers"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </div>
            </div>

            <Button type="submit" variant="primary" size="md" icon={Plus} loading={adding} className="w-full">
              Tạo danh mục
            </Button>
          </form>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-orange-500" />
              Bộ Danh mục gốc toàn sàn ({categories.length})
            </h3>
            <span className="text-[11px] text-slate-400">
              Không thể xóa danh mục đang chứa sản phẩm
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {categories.map((cat) => {
              const isDefaultAll = cat.id === 'all';
              const isEditing = editingId === cat.id;
              const count = productCountByCat[cat.id] || 0;

              return (
                <div
                  key={cat.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                >
                  <div className="flex-1 min-w-[200px]">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          autoFocus
                          className="flex-1 px-3 py-1.5 rounded-lg border border-orange-400 bg-white dark:bg-slate-900 text-xs font-bold focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busyId === cat.id}
                          onClick={() => handleSaveRename(cat.id)}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                          title="Lưu"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setEditingName('');
                          }}
                          className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300 cursor-pointer"
                          title="Hủy"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {cat.name}
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300">
                          {cat.id}
                        </span>
                        {isDefaultAll && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300">
                            Mặc định
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      <Package className="w-3.5 h-3.5 text-slate-400" />
                      {count} sản phẩm
                    </span>

                    {!isDefaultAll && !isEditing && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditingName(cat.name);
                          }}
                          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-orange-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-orange-600 transition-colors cursor-pointer"
                          title="Đổi tên danh mục"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === cat.id || count > 0}
                          onClick={() => handleDelete(cat)}
                          className={`p-2 rounded-xl border transition-colors ${
                            count > 0
                              ? 'border-slate-100 dark:border-slate-800 text-slate-300 dark:text-slate-600 cursor-not-allowed'
                              : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer'
                          }`}
                          title={count > 0 ? `Đang có ${count} sản phẩm` : 'Xóa danh mục'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SECTION 3: MASTER BRANDS & STANDARDIZED PET FILTER ATTRIBUTES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-teal-500" />
              Thư viện Thương hiệu chuẩn ({masterBrands.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Hiển thị trực tiếp trong dropdown Thương hiệu của Chủ Shop.
            </p>
          </div>
          <form onSubmit={handleAddBrand} className="flex gap-2">
            <input
              type="text"
              data-testid="admin-new-brand-input"
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              placeholder="Thêm thương hiệu chính hãng mới..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <Button type="submit" variant="primary" size="sm" icon={Plus}>
              Thêm hãng
            </Button>
          </form>
          <div className="flex flex-wrap gap-1.5" data-testid="admin-master-brands-list">
            {masterBrands.map((b) => (
              <span
                key={b}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs font-bold"
              >
                <span>{b}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveBrand(b)}
                  className="hover:text-rose-600 cursor-pointer"
                  aria-label={`Gỡ hãng ${b}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-orange-500" />
            Bộ thuộc tính lọc Thú cưng chuẩn toàn sàn
          </h3>
          <div className="space-y-2.5 text-xs">
            <div>
              <span className="font-bold text-slate-500 block mb-1">Loài ({PET_SPECIES.length}):</span>
              <div className="flex flex-wrap gap-1">
                {PET_SPECIES.map((s) => (
                  <span
                    key={s.id}
                    className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold"
                  >
                    {s.emoji} {s.label}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <span className="font-bold text-slate-500 block mb-1">Độ tuổi ({PET_LIFE_STAGES.length}):</span>
              <div className="flex flex-wrap gap-1">
                {PET_LIFE_STAGES.map((ls) => (
                  <span
                    key={ls.id}
                    className="px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-semibold"
                  >
                    {ls.label}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <span className="font-bold text-slate-500 block mb-1">
                Thẻ tình trạng sức khỏe ({PET_HEALTH_TAGS.length}):
              </span>
              <div className="flex flex-wrap gap-1">
                {PET_HEALTH_TAGS.map((ht) => (
                  <span
                    key={ht.id}
                    className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-semibold"
                  >
                    {ht.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminCategoryManagement;
