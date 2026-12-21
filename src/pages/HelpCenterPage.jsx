import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  HelpCircle,
  Search,
  ChevronDown,
  FileText,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  Headphones,
  Send,
  Star,
  CheckCircle2,
} from 'lucide-react';
import { cmsService, applyDocumentSeo } from '../services/cmsService';
import { useAuth } from '../hooks/useAuth';
import {
  HELPDESK_CATEGORIES,
  HELPDESK_CATEGORY_MAP,
  trustLegalHelpdeskService,
} from '../services/trustLegalHelpdeskService';

export const HelpCenterPage = () => {
  const { isAuthenticated } = useAuth();
  const [meta, setMeta] = useState(() => cmsService.getCachedSiteMeta());
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [openFaqId, setOpenFaqId] = useState(null);

  // Customer Platform Helpdesk state
  const [myTickets, setMyTickets] = useState([]);
  const [hdForm, setHdForm] = useState({
    category: 'PAYMENT_ISSUE',
    subject: '',
    description: '',
  });
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [hdNotice, setHdNotice] = useState('');
  const [csatDrafts, setCsatDrafts] = useState({});
  const [ratingId, setRatingId] = useState(null);

  const loadMyTickets = useCallback(async () => {
    if (!isAuthenticated) {
      setMyTickets([]);
      return;
    }
    try {
      const res = await trustLegalHelpdeskService.getMyHelpdeskTickets();
      setMyTickets(Array.isArray(res?.tickets) ? res.tickets : []);
    } catch {
      // ignore
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadMyTickets();
  }, [loadMyTickets]);

  const handleSubmitHelpdesk = async (e) => {
    e.preventDefault();
    if (hdForm.subject.trim().length < 5 || hdForm.description.trim().length < 10) {
      setHdNotice('Vui lòng nhập tiêu đề (>= 5 ký tự) và mô tả sự cố (>= 10 ký tự).');
      return;
    }
    setSubmittingTicket(true);
    setHdNotice('');
    try {
      const res = await trustLegalHelpdeskService.createHelpdeskTicket(hdForm);
      setHdForm({ category: 'PAYMENT_ISSUE', subject: '', description: '' });
      setHdNotice(`Đã tiếp nhận yêu cầu ${res.ticket?.ticketCode || ''}! Đội CSKH cấp sàn sẽ phản hồi trong vòng 30 phút.`);
      await loadMyTickets();
    } catch (err) {
      setHdNotice(err.message || 'Không thể gửi yêu cầu hỗ trợ.');
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleRateTicket = async (tkId, score) => {
    setRatingId(tkId);
    try {
      await trustLegalHelpdeskService.rateHelpdeskTicket(tkId, {
        csatScore: score,
        csatComment: csatDrafts[tkId]?.trim() || 'Hỗ trợ nhiệt tình!',
      });
      await loadMyTickets();
      setHdNotice('Cảm ơn bạn đã đánh giá mức độ hài lòng sau hỗ trợ!');
    } catch (err) {
      setHdNotice(err.message || 'Không thể gửi đánh giá.');
    } finally {
      setRatingId(null);
    }
  };

  useEffect(() => {
    const load = async () => {
      const data = await cmsService.getPublicSiteMeta();
      if (data) setMeta(data);
    };
    load();
    applyDocumentSeo({
      title: 'Trung tâm Trợ giúp & Câu hỏi thường gặp (FAQ) | Petosory',
      description:
        'Giải đáp mọi thắc mắc về đặt lịch Pet Spa, mua sắm Pet Shop, thanh toán VietQR, đổi trả và quy chế hoạt động của Petosory.',
    });
    const onUpdated = () => load();
    window.addEventListener('petosory:cms-updated', onUpdated);
    return () => window.removeEventListener('petosory:cms-updated', onUpdated);
  }, []);

  const faqs = useMemo(() => meta?.faqs || [], [meta]);
  const staticPages = useMemo(() => meta?.staticPages || [], [meta]);
  const contact = meta?.siteContact || {};

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(faqs.map((f) => f.category).filter(Boolean)))],
    [faqs]
  );

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqs.filter((f) => {
      if (activeCategory !== 'ALL' && f.category !== activeCategory) return false;
      if (!q) return true;
      return `${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(q);
    });
  }, [faqs, activeCategory, searchQuery]);

  return (
    <div
      data-testid="help-center-page"
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10"
    >
      {/* Hero Search Header */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-orange-950 text-white p-8 sm:p-10 text-center space-y-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/20 border border-orange-400/30 text-orange-300 text-xs font-bold uppercase">
          <HelpCircle className="w-3.5 h-3.5" /> Trung tâm Trợ giúp Petosory
        </span>
        <h1 className="text-2xl sm:text-4xl font-black">Chúng tôi có thể hỗ trợ gì cho bạn &amp; Boss?</h1>
        <div className="relative max-w-xl mx-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            data-testid="help-faq-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm câu hỏi về đặt lịch Spa, VietQR, Click & Collect, Voucher..."
            className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>
      </section>

      {/* Static Pages Quick Directory */}
      {staticPages.length > 0 && (
        <section className="space-y-4" data-testid="help-static-pages-grid">
          <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-orange-500" />
            Thông tin, Quy chế &amp; Hướng dẫn chính thức
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {staticPages.map((pg) => (
              <Link
                key={pg.id}
                data-testid={`help-static-link-${pg.slug}`}
                to={`/page/${pg.slug}`}
                className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 hover:border-orange-400 shadow-xs transition-all flex flex-col justify-between gap-3 group"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-orange-600">{pg.sectionGroup}</span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-orange-600">
                    {pg.title}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-2">{pg.summary}</p>
                </div>
                <span className="text-xs font-bold text-orange-600 inline-flex items-center gap-1">
                  Đọc chi tiết <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* FAQ Accordion Section */}
      <section className="space-y-4" data-testid="help-faq-list">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-black text-slate-900 dark:text-white">
            Câu hỏi thường gặp (FAQ)
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-orange-500 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {cat === 'ALL' ? 'Tất cả' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredFaqs.map((faq) => {
            const isOpen = openFaqId === faq.id || filteredFaqs.length <= 6;
            return (
              <div
                key={faq.id}
                data-testid={`help-faq-item-${faq.id}`}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 overflow-hidden shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqId(openFaqId === faq.id ? null : faq.id)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <span className="text-[10px] font-bold text-purple-600 uppercase">
                      {faq.category}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {faq.question}
                    </h3>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-700/70 pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Customer Platform Helpdesk (Technical / OTP / Payment / Voucher / Feature Feedback) */}
      <section
        data-testid="customer-helpdesk-section"
        className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Headphones className="w-5 h-5 text-sky-500" />
              Trung tâm CSKH Cấp sàn (Báo lỗi giao diện, OTP, Thanh toán, Áp mã &amp; Góp ý)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Gửi yêu cầu trực tiếp tới đội vận hành Petosory cho các sự cố kỹ thuật hoặc tài khoản không liên quan đến tranh chấp hàng hóa.
            </p>
          </div>
        </div>

        {hdNotice && (
          <div
            data-testid="customer-helpdesk-notice"
            className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200"
          >
            {hdNotice}
          </div>
        )}

        {!isAuthenticated ? (
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Vui lòng đăng nhập để gửi phiếu hỗ trợ kỹ thuật, theo dõi tiến độ phản hồi và đánh giá chất lượng CSKH.
            </span>
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold shrink-0"
            >
              Đăng nhập ngay
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <form onSubmit={handleSubmitHelpdesk} className="lg:col-span-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Nhóm vấn đề cần hỗ trợ</label>
                <select
                  data-testid="helpdesk-category-select"
                  value={hdForm.category}
                  onChange={(e) => setHdForm((p) => ({ ...p, category: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                >
                  {HELPDESK_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Tiêu đề sự cố / góp ý</label>
                <input
                  type="text"
                  data-testid="helpdesk-subject-input"
                  value={hdForm.subject}
                  onChange={(e) => setHdForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="VD: Thanh toán VietQR báo lỗi trên Safari..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Mô tả chi tiết</label>
                <textarea
                  rows={3}
                  data-testid="helpdesk-desc-input"
                  value={hdForm.description}
                  onChange={(e) => setHdForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Mô tả bước thao tác gặp lỗi, thiết bị hoặc đề xuất cải tiến..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                data-testid="helpdesk-submit-btn"
                disabled={submittingTicket}
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingTicket ? 'Đang gửi phiếu...' : 'Gửi yêu cầu CSKH cấp sàn'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 space-y-2.5">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Phiếu hỗ trợ của bạn ({myTickets.length})
              </h3>
              {myTickets.length === 0 ? (
                <p className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 text-slate-500">
                  Bạn chưa gửi phiếu hỗ trợ nào.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {myTickets.map((tk) => (
                    <div
                      key={tk.id}
                      data-testid={`customer-helpdesk-ticket-${tk.id}`}
                      className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-extrabold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-sky-600">{tk.ticketCode}</span>
                          <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px]">
                            {HELPDESK_CATEGORY_MAP[tk.category]?.label || tk.category}
                          </span>
                          <span>{tk.subject}</span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            tk.status === 'RESOLVED' || tk.status === 'CLOSED'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                          }`}
                        >
                          {tk.status}
                        </span>
                      </div>

                      {tk.adminReply && (
                        <div className="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200">
                          <div className="font-extrabold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Phản hồi từ CSKH Petosory:
                          </div>
                          <p className="mt-0.5">{tk.adminReply}</p>
                        </div>
                      )}

                      {(tk.status === 'RESOLVED' || tk.status === 'CLOSED') && !tk.csatScore && (
                        <div className="pt-1 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            data-testid={`customer-csat-comment-${tk.id}`}
                            value={csatDrafts[tk.id] || ''}
                            onChange={(e) => setCsatDrafts((p) => ({ ...p, [tk.id]: e.target.value }))}
                            placeholder="Nhận xét chất lượng hỗ trợ..."
                            className="flex-1 min-w-36 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]"
                          />
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                data-testid={`customer-csat-star-${tk.id}-${star}`}
                                disabled={ratingId === tk.id}
                                onClick={() => handleRateTicket(tk.id, star)}
                                className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-400 text-amber-900 hover:text-white font-black text-[11px] inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                {star}
                                <Star className="w-3 h-3 fill-current" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {tk.csatScore && (
                        <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          Đã đánh giá hài lòng: {tk.csatScore}/5 ★ {tk.csatComment ? `— "${tk.csatComment}"` : ''}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Live Contact Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xs text-xs">
        <div className="flex items-center gap-3">
          <Phone className="w-5 h-5 text-orange-500 shrink-0" />
          <div>
            <p className="text-slate-400 font-semibold">Hotline CSKH ({contact.workingHours})</p>
            <p className="text-sm font-black text-slate-900 dark:text-white">{contact.hotline}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Mail className="w-5 h-5 text-emerald-500 shrink-0" />
          <div>
            <p className="text-slate-400 font-semibold">Email hỗ trợ</p>
            <p className="text-sm font-black text-slate-900 dark:text-white">{contact.supportEmail}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <MapPin className="w-5 h-5 text-sky-500 shrink-0" />
          <div>
            <p className="text-slate-400 font-semibold">Trụ sở chính</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {contact.headquartersAddress}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HelpCenterPage;
