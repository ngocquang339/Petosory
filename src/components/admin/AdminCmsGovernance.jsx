import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutTemplate,
  CalendarClock,
  BookOpen,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Save,
  Sparkles,
  Megaphone,
  Search,
  ShoppingBag,
  MapPin,
  Edit3,
  RefreshCw,
  Globe,
  HelpCircle,
} from 'lucide-react';
import {
  cmsService,
  CAMPAIGN_THEME_PRESETS,
  BLOG_CATEGORIES,
  DEFAULT_CMS_HOMEPAGE_CONFIG,
  DEFAULT_SITE_CONTACT,
  slugifyVi,
} from '../../services/cmsService';
import { formatCurrency } from '../../utils/helpers';
import AdminSeoToolsPanel from './AdminSeoToolsPanel';
import AdminStaticPagesFaqPanel from './AdminStaticPagesFaqPanel';

const CATEGORY_LABELS = {
  food: 'Thức ăn & Hạt dinh dưỡng',
  hygiene: 'Sữa tắm & Grooming',
  accessories: 'Phụ kiện & Đồ chơi',
  health: 'Y tế & Bổ sung đề kháng',
};

const CAMPAIGN_STATUS_META = {
  ACTIVE: { label: '🟢 ĐANG CHẠY TỰ ĐỘNG', cls: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  UPCOMING: { label: '🕒 HẸN GIỜ SẮP CHẠY', cls: 'bg-sky-100 text-sky-700 border-sky-300' },
  ENDED: { label: '⚪ ĐÃ TỰ ĐỘNG GỠ', cls: 'bg-slate-200 text-slate-600 border-slate-300' },
  DISABLED: { label: 'Đang tắt', cls: 'bg-slate-100 text-slate-500 border-slate-200' },
};

const toDateTimeLocalValue = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const EMPTY_CAMPAIGN = {
  id: '',
  name: '',
  themePreset: 'TET_LUNAR',
  ribbonText: '',
  spotlightBadge: '🎉 SỰ KIỆN ĐẶC BIỆT',
  spotlightTitle: '',
  spotlightSubtitle: '',
  bannerImage: '',
  ctaLabel: 'Khám phá ưu đãi ngay',
  ctaLink: '/shop',
  popupTitle: '',
  popupBody: '',
  startAt: '',
  endAt: '',
  isEnabled: true,
};

const EMPTY_BLOG = {
  id: '',
  slug: '',
  title: '',
  category: 'Chọn Thức Ăn',
  author: 'BS. Nguyễn Văn Hùng',
  status: 'PUBLISHED',
  publishAt: '',
  image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=800&auto=format&fit=crop&q=80',
  excerpt: '',
  content: '',
  linkedProductIds: [],
  linkedSpaIds: [],
  seoTitle: '',
  seoDescription: '',
  seoKeywords: '',
};

export const AdminCmsGovernance = ({ onNotify }) => {
  const [subTab, setSubTab] = useState('layout'); // layout | campaigns | blogs
  const [loading, setLoading] = useState(false);

  const [homepageConfig, setHomepageConfig] = useState(() =>
    structuredClone(DEFAULT_CMS_HOMEPAGE_CONFIG)
  );
  const [campaigns, setCampaigns] = useState([]);
  const [blogs, setBlogs] = useState([]);
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [catalogSpas, setCatalogSpas] = useState([]);
  const [seoStatic, setSeoStatic] = useState({
    siteContact: DEFAULT_SITE_CONTACT,
    pageSeoRules: [],
    redirects: [],
    staticPages: [],
    faqs: [],
    sitemapUrlCount: 0,
    sitemapXml: '',
  });

  // Drag & Drop state for Homepage Layout Blocks
  const [dragIndex, setDragIndex] = useState(null);
  const [savingLayout, setSavingLayout] = useState(false);

  // Scheduled Campaign form state
  const [campForm, setCampForm] = useState(EMPTY_CAMPAIGN);
  const [savingCamp, setSavingCamp] = useState(false);

  // Blog Editor form state
  const [blogForm, setBlogForm] = useState(EMPTY_BLOG);
  const [savingBlog, setSavingBlog] = useState(false);

  const loadCmsOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [data, seoData] = await Promise.all([
        cmsService.getAdminCmsOverview(),
        cmsService.getAdminSeoStaticOverview().catch(() => null),
      ]);
      if (data?.homepageConfig) setHomepageConfig(data.homepageConfig);
      if (Array.isArray(data?.campaigns)) setCampaigns(data.campaigns);
      if (Array.isArray(data?.blogs)) setBlogs(data.blogs);
      if (Array.isArray(data?.catalogProducts)) setCatalogProducts(data.catalogProducts);
      if (Array.isArray(data?.catalogSpas)) setCatalogSpas(data.catalogSpas);
      if (seoData) setSeoStatic(seoData);
    } catch {
      // Keep defaults silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCmsOverview();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadCmsOverview]);

  // ===================== LAYOUT & SLIDER HELPERS =====================
  const moveBlock = (fromIdx, toIdx) => {
    const list = [...(homepageConfig.layoutBlocks || [])];
    if (toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    setHomepageConfig((prev) => ({ ...prev, layoutBlocks: list }));
  };

  const toggleBlockVisibility = (blockId) => {
    setHomepageConfig((prev) => ({
      ...prev,
      layoutBlocks: (prev.layoutBlocks || []).map((b) =>
        b.id === blockId ? { ...b, visible: !b.visible } : b
      ),
    }));
  };

  const updateSlide = (idx, patch) => {
    setHomepageConfig((prev) => ({
      ...prev,
      bannerSlides: (prev.bannerSlides || []).map((sl, i) => (i === idx ? { ...sl, ...patch } : sl)),
    }));
  };

  const addSlide = () => {
    setHomepageConfig((prev) => ({
      ...prev,
      bannerSlides: [
        ...(prev.bannerSlides || []),
        {
          id: `slide-${Date.now().toString(36)}`,
          badge: 'MỚI RA MẮT',
          title: 'Ưu đãi đặc biệt từ Petosory',
          subtitle: 'Đặt lịch Spa & mua thức ăn chính hãng giao hỏa tốc 2H.',
          imageUrl:
            'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=1200&auto=format&fit=crop&q=80',
          ctaLabel: 'Xem ngay',
          ctaLink: '/shop',
          active: true,
        },
      ],
    }));
  };

  const removeSlide = (idx) => {
    setHomepageConfig((prev) => ({
      ...prev,
      bannerSlides: (prev.bannerSlides || []).filter((_, i) => i !== idx),
    }));
  };

  const togglePriorityCategory = (catId) => {
    setHomepageConfig((prev) => {
      const cur = prev.priorityCategoryIds || [];
      const exists = cur.includes(catId);
      const next = exists ? cur.filter((x) => x !== catId) : [...cur, catId];
      return { ...prev, priorityCategoryIds: next.length > 0 ? next : [catId] };
    });
  };

  const toggleFlashSaleProduct = (prodId) => {
    setHomepageConfig((prev) => {
      const cur = prev.flashSaleConfig?.productIds || [];
      const next = cur.includes(prodId) ? cur.filter((x) => x !== prodId) : [...cur, prodId];
      return { ...prev, flashSaleConfig: { ...prev.flashSaleConfig, productIds: next } };
    });
  };

  const handleSaveHomepageLayout = async () => {
    setSavingLayout(true);
    try {
      await cmsService.saveHomepageConfig(homepageConfig);
      await loadCmsOverview();
      onNotify?.(
        'success',
        'Đã lưu cấu hình Bố cục Trang chủ, Banner Slider, Pop-up & SEO — áp dụng ngay lập tức!'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu cấu hình giao diện Trang chủ.');
    } finally {
      setSavingLayout(false);
    }
  };

  // ===================== SCHEDULED CAMPAIGN HANDLERS =====================
  const handleEditCampaign = (c) => {
    setCampForm({
      id: c.id,
      name: c.name || '',
      themePreset: c.themePreset || 'TET_LUNAR',
      ribbonText: c.ribbonText || '',
      spotlightBadge: c.spotlightBadge || '',
      spotlightTitle: c.spotlightTitle || '',
      spotlightSubtitle: c.spotlightSubtitle || '',
      bannerImage: c.bannerImage || '',
      ctaLabel: c.ctaLabel || 'Khám phá ngay',
      ctaLink: c.ctaLink || '/shop',
      popupTitle: c.popupTitle || '',
      popupBody: c.popupBody || '',
      startAt: toDateTimeLocalValue(c.startAt),
      endAt: toDateTimeLocalValue(c.endAt),
      isEnabled: c.isEnabled !== false,
    });
  };

  const handleSaveCampaign = async (e) => {
    e.preventDefault();
    setSavingCamp(true);
    try {
      await cmsService.saveScheduledCampaign({
        ...campForm,
        startAt: campForm.startAt ? new Date(campForm.startAt).toISOString() : '',
        endAt: campForm.endAt ? new Date(campForm.endAt).toISOString() : '',
      });
      await loadCmsOverview();
      setCampForm(EMPTY_CAMPAIGN);
      onNotify?.(
        'success',
        'Đã lưu lịch hẹn giờ Chiến dịch giao diện — hệ thống sẽ tự bật đúng giờ bắt đầu và tự gỡ khi hết hạn!'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu chiến dịch hẹn giờ.');
    } finally {
      setSavingCamp(false);
    }
  };

  const handleDeleteCampaign = async (id) => {
    try {
      await cmsService.deleteScheduledCampaign(id);
      await loadCmsOverview();
      if (campForm.id === id) setCampForm(EMPTY_CAMPAIGN);
      onNotify?.('success', 'Đã xóa chiến dịch hẹn giờ.');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xóa chiến dịch.');
    }
  };

  // ===================== BLOG / PET CARE GUIDES CMS HANDLERS =====================
  const handleEditBlog = (b) => {
    setBlogForm({
      id: b.id,
      slug: b.slug || '',
      title: b.title || '',
      category: b.category || 'Sức Khỏe',
      author: b.author || 'Ban biên tập Petosory',
      status: b.status || 'PUBLISHED',
      publishAt: toDateTimeLocalValue(b.publishAt),
      image: b.image || '',
      excerpt: b.excerpt || '',
      content: b.content || '',
      linkedProductIds: Array.isArray(b.linkedProductIds) ? [...b.linkedProductIds] : [],
      linkedSpaIds: Array.isArray(b.linkedSpaIds) ? [...b.linkedSpaIds] : [],
      seoTitle: b.seoTitle || '',
      seoDescription: b.seoDescription || '',
      seoKeywords: b.seoKeywords || '',
    });
  };

  const toggleBlogProduct = (pid) => {
    setBlogForm((prev) => ({
      ...prev,
      linkedProductIds: prev.linkedProductIds.includes(pid)
        ? prev.linkedProductIds.filter((x) => x !== pid)
        : [...prev.linkedProductIds, pid],
    }));
  };

  const toggleBlogSpa = (sid) => {
    setBlogForm((prev) => ({
      ...prev,
      linkedSpaIds: prev.linkedSpaIds.includes(sid)
        ? prev.linkedSpaIds.filter((x) => x !== sid)
        : [...prev.linkedSpaIds, sid],
    }));
  };

  const handleSaveBlog = async (e) => {
    e.preventDefault();
    setSavingBlog(true);
    try {
      await cmsService.saveCmsBlog({
        ...blogForm,
        slug: blogForm.slug || slugifyVi(blogForm.title),
        publishAt:
          blogForm.status === 'SCHEDULED' && blogForm.publishAt
            ? new Date(blogForm.publishAt).toISOString()
            : null,
      });
      await loadCmsOverview();
      setBlogForm(EMPTY_BLOG);
      onNotify?.(
        'success',
        'Đã xuất bản / cập nhật bài viết Cẩm nang kèm sản phẩm & dịch vụ gợi ý!'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu bài viết Cẩm nang.');
    } finally {
      setSavingBlog(false);
    }
  };

  const handleDeleteBlog = async (id) => {
    try {
      await cmsService.deleteCmsBlog(id);
      await loadCmsOverview();
      if (blogForm.id === id) setBlogForm(EMPTY_BLOG);
      onNotify?.('success', 'Đã xóa bài viết Cẩm nang.');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xóa bài viết.');
    }
  };

  const activeCampaignsCount = campaigns.filter((c) => c.liveStatus === 'ACTIVE').length;

  return (
    <div className="space-y-5">
      {/* Top Sub-tab Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="admin-cms-sub-layout"
            onClick={() => {
              setSubTab('layout');
              loadCmsOverview();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
              subTab === 'layout'
                ? 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>1. Bố cục Trang chủ, Slider & Pop-up</span>
          </button>

          <button
            type="button"
            data-testid="admin-cms-sub-campaigns"
            onClick={() => {
              setSubTab('campaigns');
              loadCmsOverview();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
              subTab === 'campaigns'
                ? 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>2. Hẹn giờ Chiến dịch Theo mùa (Auto 0h)</span>
            {activeCampaignsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-500 text-white tabular-nums">
                {activeCampaignsCount} live
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="admin-cms-sub-blogs"
            onClick={() => {
              setSubTab('blogs');
              loadCmsOverview();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
              subTab === 'blogs'
                ? 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>3. Quản lý Blog / Cẩm nang & SEO</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/15 tabular-nums">
              {blogs.length}
            </span>
          </button>

          <button
            type="button"
            data-testid="admin-cms-sub-seo"
            onClick={() => {
              setSubTab('seo');
              loadCmsOverview();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
              subTab === 'seo'
                ? 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>4. SEO Toàn trang, Sitemap & 301</span>
          </button>

          <button
            type="button"
            data-testid="admin-cms-sub-static"
            onClick={() => {
              setSubTab('static');
              loadCmsOverview();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
              subTab === 'static'
                ? 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>5. Trang tĩnh, FAQ & Header/Footer</span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadCmsOverview}
          disabled={loading}
          className="self-start lg:self-auto px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới CMS</span>
        </button>
      </div>

      {/* ===================== SUB-TAB 1: DYNAMIC HOMEPAGE LAYOUT, SLIDER, POPUP & SEO ===================== */}
      {subTab === 'layout' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left Column: Drag-and-Drop Block Order + Priority Categories + Flash Sale */}
          <div className="xl:col-span-6 space-y-5">
            {/* Drag & Drop Homepage Blocks */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <LayoutTemplate className="w-4 h-4 text-orange-500" />
                    Sắp xếp Khối Nội dung Trang chủ (Kéo-thả hoặc Lên/Xuống)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Thứ tự bên dưới quyết định trực tiếp thứ tự hiển thị ngoài Trang chủ cho khách hàng.
                  </p>
                </div>
              </div>

              <div className="space-y-2" data-testid="admin-cms-blocks-list">
                {(homepageConfig.layoutBlocks || []).map((block, idx) => (
                  <div
                    key={block.id}
                    draggable
                    data-testid={`admin-cms-block-${block.id}`}
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) moveBlock(dragIndex, idx);
                      setDragIndex(null);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-grab active:cursor-grabbing ${
                      block.visible
                        ? 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700'
                        : 'bg-slate-100/60 dark:bg-slate-900/30 border-dashed border-slate-300 dark:border-slate-700 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="w-5 h-5 rounded-md bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300 text-[10px] font-black flex items-center justify-center tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {block.label}
                        </p>
                        <p className="font-mono text-[10px] text-slate-400">{block.id}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Đưa khối ${block.label} lên trên`}
                        data-testid={`admin-cms-block-up-${block.id}`}
                        disabled={idx === 0}
                        onClick={() => moveBlock(idx, idx - 1)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-orange-400 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Đưa khối ${block.label} xuống dưới`}
                        data-testid={`admin-cms-block-down-${block.id}`}
                        disabled={idx === homepageConfig.layoutBlocks.length - 1}
                        onClick={() => moveBlock(idx, idx + 1)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-orange-400 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-cms-block-toggle-${block.id}`}
                        onClick={() => toggleBlockVisibility(block.id)}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          block.visible
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {block.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{block.visible ? 'Hiện' : 'Ẩn'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Flash Sale & Priority Categories */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Khối Flash Sale &amp; Danh mục Ưu tiên
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Tiêu đề khối Flash Sale</label>
                  <input
                    type="text"
                    data-testid="admin-cms-flash-title"
                    value={homepageConfig.flashSaleConfig?.title || ''}
                    onChange={(e) =>
                      setHomepageConfig((prev) => ({
                        ...prev,
                        flashSaleConfig: { ...prev.flashSaleConfig, title: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Nhãn ưu đãi Flash Sale</label>
                  <input
                    type="text"
                    value={homepageConfig.flashSaleConfig?.badgeText || ''}
                    onChange={(e) =>
                      setHomepageConfig((prev) => ({
                        ...prev,
                        flashSaleConfig: { ...prev.flashSaleConfig, badgeText: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Chọn sản phẩm nổi bật trong khối Flash Sale (để trống = tự động lấy SP đang giảm giá):
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {catalogProducts.slice(0, 8).map((p) => {
                    const checked = (homepageConfig.flashSaleConfig?.productIds || []).includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleFlashSaleProduct(p.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          checked
                            ? 'bg-orange-500 text-white border-orange-600'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {p.name.slice(0, 32)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Danh mục Ưu tiên hiển thị trên Trang chủ:
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(CATEGORY_LABELS).map(([cid, label]) => {
                    const active = (homepageConfig.priorityCategoryIds || []).includes(cid);
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => togglePriorityCategory(cid)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          active
                            ? 'bg-slate-900 dark:bg-orange-500 text-white border-slate-900'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Banner Slider + Announcement Popup + Home SEO */}
          <div className="xl:col-span-6 space-y-5">
            {/* Banner Slider Manager */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Quản lý Banner Slider Trang chủ ({(homepageConfig.bannerSlides || []).length})
                </h3>
                <button
                  type="button"
                  onClick={addSlide}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-orange-50 text-orange-600 hover:bg-orange-100 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm Slide
                </button>
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {(homepageConfig.bannerSlides || []).map((sl, idx) => (
                  <div
                    key={sl.id || idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-orange-600">Slide #{idx + 1}</span>
                      {(homepageConfig.bannerSlides || []).length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSlide(idx)}
                          className="text-rose-500 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={sl.title}
                      onChange={(e) => updateSlide(idx, { title: e.target.value })}
                      placeholder="Tiêu đề banner"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={sl.ctaLabel}
                        onChange={(e) => updateSlide(idx, { ctaLabel: e.target.value })}
                        placeholder="Chữ nút CTA"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                      <input
                        type="text"
                        value={sl.ctaLink}
                        onChange={(e) => updateSlide(idx, { ctaLink: e.target.value })}
                        placeholder="Link (/shop, /map)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Announcement Pop-up Config */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-rose-500" />
                  Pop-up Thông báo / Khuyến mãi Trang chủ
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="admin-cms-popup-enabled"
                    checked={Boolean(homepageConfig.popupConfig?.enabled)}
                    onChange={(e) =>
                      setHomepageConfig((prev) => ({
                        ...prev,
                        popupConfig: { ...prev.popupConfig, enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>Bật Pop-up</span>
                </label>
              </div>

              <input
                type="text"
                data-testid="admin-cms-popup-title"
                value={homepageConfig.popupConfig?.title || ''}
                onChange={(e) =>
                  setHomepageConfig((prev) => ({
                    ...prev,
                    popupConfig: { ...prev.popupConfig, title: e.target.value },
                  }))
                }
                placeholder="Tiêu đề Pop-up thông báo"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
              />
              <textarea
                rows={2}
                data-testid="admin-cms-popup-body"
                value={homepageConfig.popupConfig?.body || ''}
                onChange={(e) =>
                  setHomepageConfig((prev) => ({
                    ...prev,
                    popupConfig: { ...prev.popupConfig, body: e.target.value },
                  }))
                }
                placeholder="Nội dung thông báo ngắn gọn..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            {/* Homepage SEO Config */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Search className="w-4 h-4 text-sky-500" />
                Tối ưu SEO Trang chủ (Meta Title &amp; Description)
              </h3>
              <input
                type="text"
                data-testid="admin-cms-seo-title"
                value={homepageConfig.seoConfig?.siteTitle || ''}
                onChange={(e) =>
                  setHomepageConfig((prev) => ({
                    ...prev,
                    seoConfig: { ...prev.seoConfig, siteTitle: e.target.value },
                  }))
                }
                placeholder="Tiêu đề SEO (Title Tag)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <textarea
                rows={2}
                data-testid="admin-cms-seo-desc"
                value={homepageConfig.seoConfig?.metaDescription || ''}
                onChange={(e) =>
                  setHomepageConfig((prev) => ({
                    ...prev,
                    seoConfig: { ...prev.seoConfig, metaDescription: e.target.value },
                  }))
                }
                placeholder="Thẻ mô tả Meta Description (120–160 ký tự)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />

              <button
                type="button"
                data-testid="admin-cms-save-layout-btn"
                disabled={savingLayout}
                onClick={handleSaveHomepageLayout}
                className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>
                  {savingLayout ? 'Đang xuất bản cấu hình...' : 'Lưu & Áp dụng Bố cục Trang chủ + SEO'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 2: SCHEDULED SEASONAL CAMPAIGNS (AUTO 0H) ===================== */}
      {subTab === 'campaigns' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left: Scheduled Campaigns List */}
          <div className="xl:col-span-7 space-y-3.5">
            {campaigns.map((camp) => {
              const stMeta = CAMPAIGN_STATUS_META[camp.liveStatus] || CAMPAIGN_STATUS_META.DISABLED;
              const preset = CAMPAIGN_THEME_PRESETS[camp.themePreset] || CAMPAIGN_THEME_PRESETS.DEFAULT;
              return (
                <div
                  key={camp.id}
                  data-testid={`admin-cms-camp-card-${camp.id}`}
                  className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${stMeta.cls}`}>
                        {stMeta.label}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${preset.ribbonCls}`}>
                        {preset.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditCampaign(camp)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 hover:bg-sky-100 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" /> Sửa lịch
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCampaign(camp.id)}
                        className="p-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">{camp.name}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{camp.ribbonText}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl">
                    <p>
                      <strong className="text-emerald-600">Tự động BẬT:</strong>{' '}
                      <span className="font-mono">{camp.startAt}</span>
                    </p>
                    <p>
                      <strong className="text-rose-600">Tự động GỠ:</strong>{' '}
                      <span className="font-mono">{camp.endAt}</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Create / Edit Scheduled Campaign Form */}
          <div className="xl:col-span-5">
            <form
              onSubmit={handleSaveCampaign}
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3 sticky top-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4 text-orange-500" />
                  <span>{campForm.id ? 'Cập nhật Lịch Chiến dịch' : 'Hẹn giờ Chiến dịch Giao diện mới'}</span>
                </h4>
                {campForm.id && (
                  <button
                    type="button"
                    onClick={() => setCampForm(EMPTY_CAMPAIGN)}
                    className="text-[11px] font-bold text-slate-400 cursor-pointer"
                  >
                    Tạo mới
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Tên chiến dịch *</label>
                <input
                  type="text"
                  required
                  data-testid="admin-cms-camp-name"
                  value={campForm.name}
                  onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
                  placeholder="VD: Chiến dịch Tết Nguyên Đán 2027"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Bộ giao diện chủ đề (Theme Preset)</label>
                <select
                  data-testid="admin-cms-camp-theme"
                  value={campForm.themePreset}
                  onChange={(e) => setCampForm({ ...campForm, themePreset: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                >
                  {Object.values(CAMPAIGN_THEME_PRESETS).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Dải thông báo đầu Trang chủ (Ribbon)</label>
                <input
                  type="text"
                  data-testid="admin-cms-camp-ribbon"
                  value={campForm.ribbonText}
                  onChange={(e) => setCampForm({ ...campForm, ribbonText: e.target.value })}
                  placeholder="VD: 🧧 CHÚC MỪNG NĂM MỚI — Tự động bật lúc 00:00!"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Tiêu đề Mục nổi bật theo mùa *</label>
                <input
                  type="text"
                  required
                  data-testid="admin-cms-camp-title"
                  value={campForm.spotlightTitle}
                  onChange={(e) => setCampForm({ ...campForm, spotlightTitle: e.target.value })}
                  placeholder="VD: Sắm Tết Sang Xịn Cho Boss — Freeship 2H"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Pop-up tự bật kèm chiến dịch (tùy chọn)</label>
                <input
                  type="text"
                  data-testid="admin-cms-camp-popup-title"
                  value={campForm.popupTitle}
                  onChange={(e) => setCampForm({ ...campForm, popupTitle: e.target.value })}
                  placeholder="VD: 🧧 Lì xì đầu xuân 50.000đ cho Boss!"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1 text-emerald-700 dark:text-emerald-400">
                    Giờ tự động BẬT *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    data-testid="admin-cms-camp-start"
                    value={campForm.startAt}
                    onChange={(e) => setCampForm({ ...campForm, startAt: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1 text-rose-700 dark:text-rose-400">
                    Giờ tự động GỠ *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    data-testid="admin-cms-camp-end"
                    value={campForm.endAt}
                    onChange={(e) => setCampForm({ ...campForm, endAt: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                data-testid="admin-cms-camp-save-btn"
                disabled={savingCamp}
                className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {savingCamp ? 'Đang hẹn giờ chiến dịch...' : 'Lưu Lịch Hẹn Giờ Chiến Dịch'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 3: BLOG / PET CARE GUIDES + PRODUCT/SPA LINKS + SEO ===================== */}
      {subTab === 'blogs' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left: Existing Blogs List */}
          <div className="xl:col-span-6 space-y-3.5">
            {blogs.map((b) => (
              <div
                key={b.id}
                data-testid={`admin-cms-blog-card-${b.id}`}
                className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex gap-3.5"
              >
                {b.image && (
                  <img
                    src={b.image}
                    alt={b.title}
                    className="w-24 h-24 rounded-xl object-cover shrink-0 bg-slate-100"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700">
                        {b.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          b.status === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : b.status === 'SCHEDULED'
                            ? 'bg-sky-100 text-sky-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {b.status === 'PUBLISHED'
                          ? 'Đã xuất bản'
                          : b.status === 'SCHEDULED'
                          ? 'Hẹn giờ đăng'
                          : 'Bản nháp'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditBlog(b)}
                        className="px-2 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBlog(b.id)}
                        className="p-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                    {b.title}
                  </h4>
                  <p className="font-mono text-[10px] text-slate-400 truncate">/blogs/{b.slug}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 text-orange-600 font-semibold">
                      <ShoppingBag className="w-3 h-3" /> {(b.linkedProductIds || []).length} SP gợi ý
                    </span>
                    <span className="inline-flex items-center gap-1 text-purple-600 font-semibold">
                      <MapPin className="w-3 h-3" /> {(b.linkedSpaIds || []).length} Dịch vụ Spa
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Right: Blog Editor with Product/Service Linker & SEO */}
          <div className="xl:col-span-6">
            <form
              onSubmit={handleSaveBlog}
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3 sticky top-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-orange-500" />
                  <span>{blogForm.id ? 'Biên tập Bài viết Cẩm nang' : 'Đăng Bài Cẩm nang Thú cưng mới'}</span>
                </h4>
                {blogForm.id && (
                  <button
                    type="button"
                    onClick={() => setBlogForm(EMPTY_BLOG)}
                    className="text-[11px] font-bold text-slate-400 cursor-pointer"
                  >
                    Viết bài mới
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Tiêu đề bài viết *</label>
                <input
                  type="text"
                  required
                  data-testid="admin-blog-title"
                  value={blogForm.title}
                  onChange={(e) =>
                    setBlogForm({
                      ...blogForm,
                      title: e.target.value,
                      slug: blogForm.id ? blogForm.slug : slugifyVi(e.target.value),
                    })
                  }
                  placeholder="VD: Hướng dẫn chọn hạt dinh dưỡng cho Mèo con 2–6 tháng tuổi"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">Chuyên mục</label>
                  <select
                    data-testid="admin-blog-category"
                    value={blogForm.category}
                    onChange={(e) => setBlogForm({ ...blogForm, category: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                  >
                    {BLOG_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Trạng thái</label>
                  <select
                    data-testid="admin-blog-status"
                    value={blogForm.status}
                    onChange={(e) => setBlogForm({ ...blogForm, status: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                  >
                    <option value="PUBLISHED">Xuất bản ngay</option>
                    <option value="DRAFT">Lưu bản nháp</option>
                    <option value="SCHEDULED">Hẹn giờ đăng</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Tác giả</label>
                  <input
                    type="text"
                    data-testid="admin-blog-author"
                    value={blogForm.author}
                    onChange={(e) => setBlogForm({ ...blogForm, author: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              {blogForm.status === 'SCHEDULED' && (
                <div>
                  <label className="block text-xs font-bold mb-1">Thời điểm tự động đăng bài</label>
                  <input
                    type="datetime-local"
                    value={blogForm.publishAt}
                    onChange={(e) => setBlogForm({ ...blogForm, publishAt: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">Ảnh bìa bài viết (URL https://)</label>
                <input
                  type="url"
                  data-testid="admin-blog-image"
                  value={blogForm.image}
                  onChange={(e) => setBlogForm({ ...blogForm, image: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Đoạn tóm tắt (Excerpt)</label>
                <input
                  type="text"
                  data-testid="admin-blog-excerpt"
                  value={blogForm.excerpt}
                  onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })}
                  placeholder="Tóm tắt ngắn hiển thị ở danh sách bài viết..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Nội dung bài viết *</label>
                <textarea
                  rows={4}
                  required
                  data-testid="admin-blog-content"
                  value={blogForm.content}
                  onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
                  placeholder="Viết hướng dẫn chi tiết nuôi dưỡng, chọn thức ăn, chăm sóc sức khỏe..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              {/* Linked Products Selector */}
              <div className="p-3 rounded-xl bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-800/50 space-y-2">
                <p className="text-xs font-bold text-orange-900 dark:text-orange-200 flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-orange-600" />
                  Gắn Sản phẩm gợi ý trực tiếp trong bài viết ({blogForm.linkedProductIds.length})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-28 overflow-y-auto">
                  {catalogProducts.slice(0, 8).map((p) => {
                    const checked = blogForm.linkedProductIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                          checked
                            ? 'bg-orange-500 text-white border-orange-600 font-bold'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          data-testid={`admin-blog-link-prod-${p.id}`}
                          checked={checked}
                          onChange={() => toggleBlogProduct(p.id)}
                        />
                        <span className="truncate">
                          {p.name} ({formatCurrency(p.price)})
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Linked Spa Services Selector */}
              <div className="p-3 rounded-xl bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-800/50 space-y-2">
                <p className="text-xs font-bold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-purple-600" />
                  Gắn Dịch vụ Spa / Thú y gợi ý ({blogForm.linkedSpaIds.length})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-24 overflow-y-auto">
                  {catalogSpas.slice(0, 6).map((s) => {
                    const checked = blogForm.linkedSpaIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                          checked
                            ? 'bg-purple-600 text-white border-purple-700 font-bold'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          data-testid={`admin-blog-link-spa-${s.id}`}
                          checked={checked}
                          onChange={() => toggleBlogSpa(s.id)}
                        />
                        <span className="truncate">{s.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Article SEO Metadata */}
              <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200/70 dark:border-sky-800/50 space-y-2">
                <p className="text-xs font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-sky-600" />
                  Tối ưu SEO bài viết (Slug, Meta Title &amp; Description)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    data-testid="admin-blog-slug"
                    value={blogForm.slug}
                    onChange={(e) => setBlogForm({ ...blogForm, slug: e.target.value })}
                    placeholder="slug-seo-bai-viet"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                  <input
                    type="text"
                    data-testid="admin-blog-seo-title"
                    value={blogForm.seoTitle}
                    onChange={(e) => setBlogForm({ ...blogForm, seoTitle: e.target.value })}
                    placeholder="SEO Meta Title"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
                <input
                  type="text"
                  data-testid="admin-blog-seo-desc"
                  value={blogForm.seoDescription}
                  onChange={(e) => setBlogForm({ ...blogForm, seoDescription: e.target.value })}
                  placeholder="SEO Meta Description (hiển thị trên Google Search)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              <button
                type="submit"
                data-testid="admin-cms-blog-save-btn"
                disabled={savingBlog}
                className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {savingBlog ? 'Đang lưu bài viết...' : 'Xuất bản / Lưu Bài viết Cẩm nang'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* ===================== SUB-TAB 4: SITE-WIDE SEO, SITEMAP & 301 REDIRECTS ===================== */}
      {subTab === 'seo' && (
        <AdminSeoToolsPanel
          pageSeoRules={seoStatic.pageSeoRules}
          redirects={seoStatic.redirects}
          sitemapUrlCount={seoStatic.sitemapUrlCount}
          sitemapXml={seoStatic.sitemapXml}
          onRefresh={loadCmsOverview}
          onNotify={onNotify}
        />
      )}

      {/* ===================== SUB-TAB 5: STATIC PAGES, FAQ & HEADER/FOOTER ===================== */}
      {subTab === 'static' && (
        <AdminStaticPagesFaqPanel
          key={JSON.stringify(seoStatic.siteContact || {})}
          siteContact={seoStatic.siteContact}
          staticPages={seoStatic.staticPages}
          faqs={seoStatic.faqs}
          onRefresh={loadCmsOverview}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};

export default AdminCmsGovernance;
