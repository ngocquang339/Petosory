import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, HelpCircle, Phone, Mail } from 'lucide-react';
import { cmsService, applyDocumentSeo } from '../services/cmsService';

export const StaticPageView = () => {
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [siteContact, setSiteContact] = useState(() => cmsService.getCachedSiteMeta().siteContact);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const [pg, meta] = await Promise.all([
        cmsService.getPublicStaticPage(slug),
        cmsService.getPublicSiteMeta(),
      ]);
      if (!active) return;
      setPage(pg);
      if (meta?.siteContact) setSiteContact(meta.siteContact);
      if (pg) {
        applyDocumentSeo({
          title: pg.seoTitle || `${pg.title} | Petosory`,
          description: pg.seoDescription || pg.summary,
          ogTitle: pg.seoTitle || pg.title,
          ogDescription: pg.seoDescription || pg.summary,
          ogImage: pg.ogImage || undefined,
        });
      }
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-xs text-slate-500">
        Đang tải nội dung trang...
      </div>
    );
  }

  if (!page) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
        <h1 className="text-xl font-black text-slate-900 dark:text-white">
          Không tìm thấy trang nội dung
        </h1>
        <Link to="/help" className="text-xs font-bold text-orange-600 underline">
          Đi tới Trung tâm Trợ giúp (FAQ)
        </Link>
      </div>
    );
  }

  return (
    <article
      data-testid={`static-page-${page.slug}`}
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6"
    >
      <div className="flex items-center justify-between text-xs text-slate-500">
        <Link to="/" className="inline-flex items-center gap-1 hover:text-orange-600 font-semibold">
          <ArrowLeft className="w-3.5 h-3.5" /> Quay về Trang chủ
        </Link>
        <Link to="/help" className="inline-flex items-center gap-1 text-orange-600 font-bold hover:underline">
          <HelpCircle className="w-3.5 h-3.5" /> Trung tâm Trợ giúp (FAQ)
        </Link>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 p-6 sm:p-10 shadow-xs space-y-6">
        <div className="space-y-2 border-b border-slate-100 dark:border-slate-700 pb-5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300 text-[11px] font-bold uppercase">
            <FileText className="w-3.5 h-3.5" />
            {page.sectionGroup === 'POLICY'
              ? 'Chính sách & Quy chế'
              : page.sectionGroup === 'GUIDE'
              ? 'Hướng dẫn sử dụng'
              : 'Về Petosory'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
            {page.title}
          </h1>
          {page.summary && (
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{page.summary}</p>
          )}
        </div>

        <div className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
          {page.content}
        </div>

        <div className="pt-5 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-orange-500" />
            Hotline CSKH: <strong className="text-slate-800 dark:text-white">{siteContact?.hotline}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-emerald-500" />
            Email: <strong className="text-slate-800 dark:text-white">{siteContact?.supportEmail}</strong>
          </span>
        </div>
      </div>
    </article>
  );
};

export default StaticPageView;
