import React, { useState } from 'react';
import {
  FileText,
  HelpCircle,
  Phone,
  Save,
  Trash2,
  Edit3,
  ExternalLink,
  Plus,
} from 'lucide-react';
import {
  cmsService,
  FAQ_CATEGORIES,
  DEFAULT_SITE_CONTACT,
  slugifyVi,
} from '../../services/cmsService';

const EMPTY_PAGE = {
  id: '',
  slug: '',
  title: '',
  sectionGroup: 'COMPANY',
  summary: '',
  content: '',
  seoTitle: '',
  seoDescription: '',
  ogImage: '',
  isPublished: true,
};

const EMPTY_FAQ = {
  id: '',
  category: 'Mua hàng & Giao nhận',
  question: '',
  answer: '',
  displayOrder: 1,
  isPublished: true,
};

export const AdminStaticPagesFaqPanel = ({
  siteContact,
  staticPages = [],
  faqs = [],
  onRefresh,
  onNotify,
}) => {
  const [contactForm, setContactForm] = useState(() => ({
    ...DEFAULT_SITE_CONTACT,
    ...(siteContact || {}),
  }));
  const [savingContact, setSavingContact] = useState(false);

  const [pageForm, setPageForm] = useState(EMPTY_PAGE);
  const [savingPage, setSavingPage] = useState(false);

  const [faqForm, setFaqForm] = useState(EMPTY_FAQ);
  const [savingFaq, setSavingFaq] = useState(false);

  const handleSaveSiteContact = async (e) => {
    e.preventDefault();
    setSavingContact(true);
    try {
      await cmsService.adminSaveSiteContact(contactForm);
      await onRefresh?.();
      onNotify?.(
        'success',
        'Đã cập nhật Thông tin liên hệ Header & Footer — đồng bộ ngay trên toàn bộ website!'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu thông tin Header/Footer.');
    } finally {
      setSavingContact(false);
    }
  };

  const handleSaveStaticPage = async (e) => {
    e.preventDefault();
    setSavingPage(true);
    try {
      await cmsService.adminSaveStaticPage({
        ...pageForm,
        slug: pageForm.slug || slugifyVi(pageForm.title),
      });
      await onRefresh?.();
      setPageForm(EMPTY_PAGE);
      onNotify?.('success', 'Đã lưu Trang tĩnh thành công!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu trang tĩnh.');
    } finally {
      setSavingPage(false);
    }
  };

  const handleDeleteStaticPage = async (id) => {
    try {
      await cmsService.adminDeleteStaticPage(id);
      await onRefresh?.();
      if (pageForm.id === id) setPageForm(EMPTY_PAGE);
      onNotify?.('success', 'Đã xóa trang tĩnh.');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xóa trang tĩnh.');
    }
  };

  const handleSaveFaq = async (e) => {
    e.preventDefault();
    setSavingFaq(true);
    try {
      await cmsService.adminSaveFaq(faqForm);
      await onRefresh?.();
      setFaqForm(EMPTY_FAQ);
      onNotify?.('success', 'Đã lưu câu hỏi thường gặp (FAQ) vào Trung tâm Trợ giúp!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu FAQ.');
    } finally {
      setSavingFaq(false);
    }
  };

  const handleDeleteFaq = async (id) => {
    try {
      await cmsService.adminDeleteFaq(id);
      await onRefresh?.();
      if (faqForm.id === id) setFaqForm(EMPTY_FAQ);
      onNotify?.('success', 'Đã xóa câu hỏi FAQ.');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xóa FAQ.');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Footer Dynamic Contact Info */}
      <form
        onSubmit={handleSaveSiteContact}
        data-testid="admin-site-contact-form"
        className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-500" />
              Quản lý Thông tin Liên hệ &amp; Thanh thông báo trên Header / Footer
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Chỉnh sửa Hotline, Email hỗ trợ, Địa chỉ trụ sở và khẩu hiệu thương hiệu đồng bộ toàn sàn.
            </p>
          </div>
          <button
            type="submit"
            data-testid="admin-contact-site-save-btn"
            disabled={savingContact}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingContact ? 'Đang lưu...' : 'Lưu Header & Footer'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold mb-1">Hotline CSKH (Header &amp; Footer)</label>
            <input
              type="text"
              data-testid="admin-contact-hotline"
              value={contactForm.hotline}
              onChange={(e) => setContactForm({ ...contactForm, hotline: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Email hỗ trợ</label>
            <input
              type="email"
              data-testid="admin-contact-support-email"
              value={contactForm.supportEmail}
              onChange={(e) => setContactForm({ ...contactForm, supportEmail: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Giờ làm việc</label>
            <input
              type="text"
              value={contactForm.workingHours}
              onChange={(e) => setContactForm({ ...contactForm, workingHours: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold mb-1">Địa chỉ trụ sở chính</label>
            <input
              type="text"
              data-testid="admin-contact-hq"
              value={contactForm.headquartersAddress}
              onChange={(e) =>
                setContactForm({ ...contactForm, headquartersAddress: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Dòng ưu đãi trên Header</label>
            <input
              type="text"
              data-testid="admin-contact-perk"
              value={contactForm.headerPerkText}
              onChange={(e) => setContactForm({ ...contactForm, headerPerkText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
        </div>
      </form>

      {/* 2. Static Pages Manager (Giới thiệu, Tuyển dụng, Quy chế, Hướng dẫn...) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 space-y-3">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-orange-500" />
                Danh sách Trang tĩnh ({staticPages.length})
              </h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {staticPages.map((pg) => (
                <div
                  key={pg.id}
                  data-testid={`admin-static-card-${pg.id}`}
                  className="p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700">
                        {pg.sectionGroup}
                      </span>
                      <a
                        href={`/page/${pg.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-[11px] font-bold text-sky-600 hover:underline inline-flex items-center gap-1"
                      >
                        /page/{pg.slug} <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{pg.title}</h4>
                    <p className="text-xs text-slate-500 line-clamp-2">{pg.summary}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`admin-static-edit-${pg.id}`}
                      onClick={() => setPageForm({ ...pg })}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 hover:bg-sky-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteStaticPage(pg.id)}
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

        <div className="xl:col-span-6">
          <form
            onSubmit={handleSaveStaticPage}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-orange-500" />
                <span>{pageForm.id ? 'Chỉnh sửa Trang tĩnh' : 'Tạo Trang tĩnh mới'}</span>
              </h4>
              {pageForm.id && (
                <button
                  type="button"
                  onClick={() => setPageForm(EMPTY_PAGE)}
                  className="text-[11px] font-bold text-slate-400 cursor-pointer"
                >
                  Tạo mới
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Tiêu đề trang *</label>
                <input
                  type="text"
                  required
                  data-testid="admin-static-title"
                  value={pageForm.title}
                  onChange={(e) =>
                    setPageForm({
                      ...pageForm,
                      title: e.target.value,
                      slug: pageForm.id ? pageForm.slug : slugifyVi(e.target.value),
                    })
                  }
                  placeholder="VD: Chính sách Bảo hành & Đổi trả 7 ngày"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Nhóm hiển thị</label>
                <select
                  data-testid="admin-static-group"
                  value={pageForm.sectionGroup}
                  onChange={(e) => setPageForm({ ...pageForm, sectionGroup: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="COMPANY">Về Petosory</option>
                  <option value="POLICY">Chính sách / Quy chế</option>
                  <option value="GUIDE">Hướng dẫn</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">Đường dẫn thân thiện (Slug)</label>
                <input
                  type="text"
                  data-testid="admin-static-slug"
                  value={pageForm.slug}
                  onChange={(e) => setPageForm({ ...pageForm, slug: e.target.value })}
                  placeholder="chinh-sach-doi-tra"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Tóm tắt ngắn</label>
                <input
                  type="text"
                  data-testid="admin-static-summary"
                  value={pageForm.summary}
                  onChange={(e) => setPageForm({ ...pageForm, summary: e.target.value })}
                  placeholder="Mô tả ngắn hiển thị ở Trung tâm trợ giúp..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Nội dung trang *</label>
              <textarea
                rows={4}
                required
                data-testid="admin-static-content"
                value={pageForm.content}
                onChange={(e) => setPageForm({ ...pageForm, content: e.target.value })}
                placeholder="Nhập toàn văn nội dung trang Giới thiệu / Tuyển dụng / Quy chế / Hướng dẫn..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            <button
              type="submit"
              data-testid="admin-static-save-btn"
              disabled={savingPage}
              className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {savingPage ? 'Đang lưu trang tĩnh...' : 'Lưu & Xuất bản Trang tĩnh'}
            </button>
          </form>
        </div>
      </div>

      {/* 3. Help Center / FAQ Manager */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-purple-500" />
              Trung tâm Trợ giúp — Câu hỏi thường gặp (FAQ: {faqs.length})
            </h3>
            <a
              href="/help"
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-purple-600 hover:underline inline-flex items-center gap-1"
            >
              Xem trang /help <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {faqs.map((faq) => (
              <div
                key={faq.id}
                data-testid={`admin-faq-card-${faq.id}`}
                className="p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700">
                    {faq.category}
                  </span>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {faq.question}
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">{faq.answer}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setFaqForm({ ...faq })}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                  >
                    Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFaq(faq.id)}
                    className="p-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5">
          <form
            onSubmit={handleSaveFaq}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-purple-500" />
                <span>{faqForm.id ? 'Sửa câu hỏi FAQ' : 'Thêm câu hỏi FAQ mới'}</span>
              </h4>
              {faqForm.id && (
                <button
                  type="button"
                  onClick={() => setFaqForm(EMPTY_FAQ)}
                  className="text-[11px] font-bold text-slate-400 cursor-pointer"
                >
                  Tạo mới
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Nhóm chủ đề FAQ</label>
              <select
                data-testid="admin-faq-category"
                value={faqForm.category}
                onChange={(e) => setFaqForm({ ...faqForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
              >
                {FAQ_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Câu hỏi thường gặp *</label>
              <input
                type="text"
                required
                data-testid="admin-faq-question"
                value={faqForm.question}
                onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
                placeholder="VD: Thời gian xử lý hoàn tiền khi hủy lịch Spa là bao lâu?"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Câu trả lời hướng dẫn chi tiết *</label>
              <textarea
                rows={4}
                required
                data-testid="admin-faq-answer"
                value={faqForm.answer}
                onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
                placeholder="Nhập câu trả lời rõ ràng, chính xác cho khách hàng..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            <button
              type="submit"
              data-testid="admin-faq-save-btn"
              disabled={savingFaq}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {savingFaq ? 'Đang lưu FAQ...' : 'Lưu Câu hỏi vào Trung tâm Trợ giúp'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AdminStaticPagesFaqPanel;
