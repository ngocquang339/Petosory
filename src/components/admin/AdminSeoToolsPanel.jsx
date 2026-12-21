import React, { useState } from 'react';
import {
  Globe,
  Share2,
  FileCode2,
  ArrowRightLeft,
  Download,
  ExternalLink,
  Trash2,
  Edit3,
  Plus,
} from 'lucide-react';
import { cmsService } from '../../services/cmsService';

const EMPTY_SEO_RULE = {
  id: '',
  path: '',
  pageLabel: '',
  metaTitle: '',
  metaDescription: '',
  ogTitle: '',
  ogDescription: '',
  ogImage: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=1200&auto=format&fit=crop&q=80',
};

const EMPTY_REDIRECT = {
  id: '',
  fromPath: '',
  toPath: '',
  note: '',
  isActive: true,
};

export const AdminSeoToolsPanel = ({
  pageSeoRules = [],
  redirects = [],
  sitemapUrlCount = 0,
  sitemapXml = '',
  onRefresh,
  onNotify,
}) => {
  const [seoForm, setSeoForm] = useState(EMPTY_SEO_RULE);
  const [savingSeo, setSavingSeo] = useState(false);

  const [redirForm, setRedirForm] = useState(EMPTY_REDIRECT);
  const [savingRedir, setSavingRedir] = useState(false);

  const [showXml, setShowXml] = useState(false);

  const handleSaveSeoRule = async (e) => {
    e.preventDefault();
    setSavingSeo(true);
    try {
      await cmsService.adminSavePageSeoRule(seoForm);
      await onRefresh?.();
      setSeoForm(EMPTY_SEO_RULE);
      onNotify?.('success', 'Đã lưu cấu hình Meta SEO & Open Graph (Facebook/Zalo) cho đường dẫn!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu cấu hình SEO trang.');
    } finally {
      setSavingSeo(false);
    }
  };

  const handleDeleteSeoRule = async (id) => {
    try {
      await cmsService.adminDeletePageSeoRule(id);
      await onRefresh?.();
      if (seoForm.id === id) setSeoForm(EMPTY_SEO_RULE);
      onNotify?.('success', 'Đã xóa quy tắc SEO trang.');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xóa quy tắc SEO.');
    }
  };

  const handleSaveRedirect = async (e) => {
    e.preventDefault();
    setSavingRedir(true);
    try {
      await cmsService.adminSaveRedirect301(redirForm);
      await onRefresh?.();
      setRedirForm(EMPTY_REDIRECT);
      onNotify?.(
        'success',
        'Đã lưu chuyển hướng 301 vĩnh viễn — tự động giữ thứ hạng tìm kiếm khi người dùng/bot truy cập URL cũ!'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu chuyển hướng 301.');
    } finally {
      setSavingRedir(false);
    }
  };

  const handleDeleteRedirect = async (id) => {
    try {
      await cmsService.adminDeleteRedirect301(id);
      await onRefresh?.();
      if (redirForm.id === id) setRedirForm(EMPTY_REDIRECT);
      onNotify?.('success', 'Đã xóa quy tắc chuyển hướng 301.');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xóa chuyển hướng 301.');
    }
  };

  const handleDownloadSitemap = () => {
    try {
      const blob = new Blob([sitemapXml || ''], { type: 'application/xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sitemap.xml';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // ignore
    }
  };

  const previewTitle = seoForm.ogTitle || seoForm.metaTitle || 'Petosory — Nền tảng Chăm sóc Thú cưng One For All';
  const previewDesc =
    seoForm.ogDescription ||
    seoForm.metaDescription ||
    'Đặt lịch Pet Spa trên Pet Map thời gian thực & mua thức ăn chính hãng giao nhanh 2H tại Hà Nội.';

  return (
    <div className="space-y-5">
      {/* 1. Auto Sitemap XML Card */}
      <div
        data-testid="admin-seo-sitemap-card"
        className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-emerald-500" />
              Sitemap XML Tự động toàn trang ({sitemapUrlCount} URLs đã lập chỉ mục)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tự động gom toàn bộ Trang chính, Danh mục, Sản phẩm, Cơ sở Spa, Bài viết Blog theo slug và Trang tĩnh đang xuất bản.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Mở /sitemap.xml
            </a>
            <button
              type="button"
              onClick={() => setShowXml((prev) => !prev)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 cursor-pointer"
            >
              {showXml ? 'Ẩn mã XML' : 'Xem nhanh XML'}
            </button>
            <button
              type="button"
              data-testid="admin-seo-download-sitemap-btn"
              onClick={handleDownloadSitemap}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Tải sitemap.xml
            </button>
          </div>
        </div>

        {showXml && (
          <pre
            data-testid="admin-seo-sitemap-preview"
            className="p-3 rounded-xl bg-slate-950 text-emerald-300 text-[11px] font-mono overflow-x-auto max-h-56"
          >
            {sitemapXml}
          </pre>
        )}
      </div>

      {/* 2. Per-Page Meta & Open Graph (Facebook / Zalo) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 space-y-3">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-500" />
                Cấu hình Meta &amp; Open Graph theo từng trang ({pageSeoRules.length})
              </h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {pageSeoRules.map((rule) => (
                <div
                  key={rule.id}
                  data-testid={`admin-seo-rule-${rule.id}`}
                  className="p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 px-2 py-0.5 rounded-md">
                        {rule.path}
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {rule.pageLabel}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                      Title: {rule.metaTitle}
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{rule.metaDescription}</p>
                    {rule.ogTitle && (
                      <p className="text-[10px] font-bold text-orange-600">
                        OG Share: {rule.ogTitle}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSeoForm({ ...rule })}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 hover:bg-sky-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSeoRule(rule.id)}
                      className="p-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="xl:col-span-6 space-y-4">
          <form
            onSubmit={handleSaveSeoRule}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Share2 className="w-4 h-4 text-orange-500" />
                <span>{seoForm.id ? 'Sửa Meta & Open Graph' : 'Thêm cấu hình SEO & Open Graph cho URL'}</span>
              </h4>
              {seoForm.id && (
                <button
                  type="button"
                  onClick={() => setSeoForm(EMPTY_SEO_RULE)}
                  className="text-[11px] font-bold text-slate-400 cursor-pointer"
                >
                  Tạo mới
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">Đường dẫn (URL Path) *</label>
                <input
                  type="text"
                  required
                  data-testid="admin-seo-rule-path"
                  value={seoForm.path}
                  onChange={(e) => setSeoForm({ ...seoForm, path: e.target.value })}
                  placeholder="VD: /shop hoặc /help"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Tên trang hiển thị</label>
                <input
                  type="text"
                  data-testid="admin-seo-rule-label"
                  value={seoForm.pageLabel}
                  onChange={(e) => setSeoForm({ ...seoForm, pageLabel: e.target.value })}
                  placeholder="VD: Cửa hàng Pet Shop"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Meta Title (Google Search) *</label>
              <input
                type="text"
                required
                data-testid="admin-seo-rule-title"
                value={seoForm.metaTitle}
                onChange={(e) => setSeoForm({ ...seoForm, metaTitle: e.target.value })}
                placeholder="Tiêu đề tối ưu SEO (< 65 ký tự)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Meta Description</label>
              <textarea
                rows={2}
                data-testid="admin-seo-rule-desc"
                value={seoForm.metaDescription}
                onChange={(e) => setSeoForm({ ...seoForm, metaDescription: e.target.value })}
                placeholder="Mô tả hiển thị trên kết quả tìm kiếm..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">Open Graph Title (Facebook/Zalo)</label>
                <input
                  type="text"
                  data-testid="admin-seo-rule-og-title"
                  value={seoForm.ogTitle}
                  onChange={(e) => setSeoForm({ ...seoForm, ogTitle: e.target.value })}
                  placeholder="Tiêu đề khi chia sẻ link..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Open Graph Image URL</label>
                <input
                  type="url"
                  data-testid="admin-seo-rule-og-image"
                  value={seoForm.ogImage}
                  onChange={(e) => setSeoForm({ ...seoForm, ogImage: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            {/* Live Facebook / Zalo Open Graph Share Preview Card */}
            <div
              data-testid="admin-seo-og-preview"
              className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-700">
                Xem trước thẻ chia sẻ Facebook / Zalo (Open Graph)
              </p>
              <div className="flex items-center gap-3 p-3">
                {seoForm.ogImage && (
                  <img
                    src={seoForm.ogImage}
                    alt="OG Preview"
                    className="w-20 h-16 rounded-lg object-cover shrink-0 bg-slate-200"
                  />
                )}
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[10px] uppercase text-slate-400 font-semibold">
                    petosory.vn{seoForm.path || '/'}
                  </p>
                  <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                    {previewTitle}
                  </p>
                  <p className="text-[11px] text-slate-500 line-clamp-2">{previewDesc}</p>
                </div>
              </div>
            </div>

            <button
              type="submit"
              data-testid="admin-seo-rule-save-btn"
              disabled={savingSeo}
              className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {savingSeo ? 'Đang lưu cấu hình SEO...' : 'Lưu Meta & Open Graph'}
            </button>
          </form>
        </div>
      </div>

      {/* 3. 301 Permanent Redirects Manager */}
      <div
        data-testid="admin-seo-redirects-section"
        className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4"
      >
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-orange-500" />
            Quản lý Chuyển hướng 301 Vĩnh viễn (Bảo toàn thứ hạng SEO khi đổi tên danh mục / xóa trang cũ)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tự động chống vòng lặp chuyển hướng (Redirect Loop) và ghi nhận số lượt chuyển hướng thực tế.
          </p>
        </div>

        <form onSubmit={handleSaveRedirect} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            required
            data-testid="admin-seo-redir-from"
            value={redirForm.fromPath}
            onChange={(e) => setRedirForm({ ...redirForm, fromPath: e.target.value })}
            placeholder="Đường dẫn cũ (VD: /hat-cho-cu)"
            className="md:col-span-3 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
          />
          <input
            type="text"
            required
            data-testid="admin-seo-redir-to"
            value={redirForm.toPath}
            onChange={(e) => setRedirForm({ ...redirForm, toPath: e.target.value })}
            placeholder="Đích mới (VD: /shop?category=food)"
            className="md:col-span-4 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
          />
          <input
            type="text"
            data-testid="admin-seo-redir-note"
            value={redirForm.note}
            onChange={(e) => setRedirForm({ ...redirForm, note: e.target.value })}
            placeholder="Ghi chú lý do đổi URL..."
            className="md:col-span-3 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
          />
          <button
            type="submit"
            data-testid="admin-seo-redir-save-btn"
            disabled={savingRedir}
            className="md:col-span-2 py-2 px-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm 301
          </button>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-700 border border-slate-100 dark:border-slate-700 rounded-xl overflow-hidden">
          {redirects.map((r) => (
            <div
              key={r.id}
              data-testid={`admin-seo-redir-row-${r.id}`}
              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-slate-50/40 dark:bg-slate-900/30"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 font-mono text-[10px] font-black">
                  301
                </span>
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{r.fromPath}</span>
                <span className="text-slate-400">→</span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{r.toPath}</span>
                {r.note && <span className="text-slate-500 truncate">({r.note})</span>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                  {r.hitCount || 0} lượt
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteRedirect(r.id)}
                  className="p-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminSeoToolsPanel;
