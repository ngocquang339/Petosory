import React, { useMemo, useState } from 'react';
import { FolderTree, Plus, Edit3, Trash2, Check, X, Package } from 'lucide-react';
import { productService } from '../../services/productService';
import Button from '../common/Button';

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
          `Đã thêm danh mục "${created.name}" (${created.id}) — hiển thị ngay trên Cửa hàng & Owner Portal.`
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Add Category Card */}
      <div className="lg:col-span-1">
        <form
          onSubmit={handleAdd}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4 sticky top-24"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Thêm danh mục mới
              </h3>
              <p className="text-[11px] text-slate-400">
                Đồng bộ tức thì tới trang Cửa hàng & Chủ Shop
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

          <Button
            type="submit"
            variant="primary"
            size="md"
            icon={Plus}
            loading={adding}
            className="w-full"
          >
            Tạo danh mục
          </Button>
        </form>
      </div>

      {/* Categories List */}
      <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-orange-500" />
            Danh sách danh mục sản phẩm ({categories.length})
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
                        title={
                          count > 0
                            ? `Đang có ${count} sản phẩm trong danh mục này`
                            : 'Xóa danh mục'
                        }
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
  );
};

export default AdminCategoryManagement;
