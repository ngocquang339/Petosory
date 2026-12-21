import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Shield, Truck, Clock, Sparkles } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { isManagementRole, getRoleHomePath } from '../../utils/constants';
import { cmsService } from '../../services/cmsService';

export const Footer = () => {
  const { role } = useAuth();
  const isManager = isManagementRole(role);
  const [siteMeta, setSiteMeta] = useState(() => cmsService.getCachedSiteMeta());

  useEffect(() => {
    const sync = () => {
      cmsService.getPublicSiteMeta().then((m) => {
        if (m?.siteContact) setSiteMeta(m);
      });
    };
    sync();
    window.addEventListener('petosory:cms-updated', sync);
    return () => window.removeEventListener('petosory:cms-updated', sync);
  }, []);

  const contact = siteMeta?.siteContact || {};
  const staticPages = siteMeta?.staticPages || [];

  if (isManager) {
    return (
      <footer
        data-testid="management-footer"
        className="bg-slate-900 text-slate-400 py-6 border-t border-slate-800"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <Link to={getRoleHomePath(role)} className="flex items-center gap-2 text-white font-black">
            <span className="text-lg">🐾</span>
            <span>Petosory Partner &amp; Management Portal</span>
          </Link>
          <div className="flex flex-wrap items-center justify-center gap-4 text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-sky-400" />
              Hotline đối tác:{' '}
              <strong className="text-slate-200">{contact.hotline || '1900 6868'}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-emerald-400" />
              {contact.supportEmail || 'support@petosory.vn'}
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            {contact.copyrightText || '© 2026 Petosory Platform'}
          </span>
        </div>
      </footer>
    );
  }

  return (
    <footer className="bg-slate-900 text-slate-300 pt-16 pb-10 border-t border-slate-800">
      {/* Top features strip */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 border-b border-slate-800">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Giao hàng hỏa tốc</h4>
              <p className="text-xs text-slate-400">Nội thành 2H &amp; toàn quốc</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">100% Chính hãng</h4>
              <p className="text-xs text-slate-400">Cam kết nguồn gốc xuất xứ</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Spa thú cưng 5 sao</h4>
              <p className="text-xs text-slate-400">Đội ngũ groomer tận tâm</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Hỗ trợ 24/7</h4>
              <p className="text-xs text-slate-400">Tư vấn sức khỏe thú cưng</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main footer columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand & Live Contact Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="flex items-center gap-2">
              <span className="text-2xl">🐾</span>
              <span className="text-2xl font-black text-white tracking-tight">Petosory</span>
            </Link>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">
              {contact.footerAboutText ||
                'PETOSORY - Nền tảng chăm sóc thú cưng One For All. Kết nối khách hàng, spa làm đẹp, phòng khám thú y và mua sắm thông minh.'}
            </p>
            <div className="space-y-2 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-orange-400 shrink-0" />
                <span data-testid="footer-hq-address">
                  Trụ sở chính: {contact.headquartersAddress || '142 Hoàng Cầu, Đống Đa, Hà Nội'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-sky-400 shrink-0" />
                <span data-testid="footer-hotline">
                  Hotline: {contact.hotline || '1900 6868'} ({contact.workingHours || '8:00 - 21:00'})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                <span data-testid="footer-support-email">
                  Email hỗ trợ: {contact.supportEmail || 'support@petosory.vn'}
                </span>
              </div>
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h5 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Khám phá</h5>
            <ul className="space-y-2.5 text-xs text-slate-400">
              <li>
                <Link to="/map" className="hover:text-orange-400 transition-colors">
                  Bản đồ Spa gần nhất
                </Link>
              </li>
              <li>
                <Link to="/shop" className="hover:text-orange-400 transition-colors">
                  Cửa hàng phụ kiện &amp; thức ăn
                </Link>
              </li>
              <li>
                <Link to="/blogs" className="hover:text-orange-400 transition-colors">
                  Cẩm nang &amp; Cộng đồng Pet
                </Link>
              </li>
              <li>
                <Link
                  to="/help"
                  data-testid="footer-help-link"
                  className="hover:text-orange-400 transition-colors font-semibold text-orange-300"
                >
                  Trung tâm Trợ giúp (FAQ)
                </Link>
              </li>
            </ul>
          </div>

          {/* Dynamic Static Pages & Policies */}
          <div>
            <h5 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Về Petosory &amp; Chính sách
            </h5>
            <ul className="space-y-2.5 text-xs text-slate-400">
              {staticPages.slice(0, 5).map((pg) => (
                <li key={pg.id}>
                  <Link
                    to={`/page/${pg.slug}`}
                    data-testid={`footer-static-${pg.slug}`}
                    className="hover:text-orange-400 transition-colors"
                  >
                    {pg.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h5 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Nhận ưu đãi 20%
            </h5>
            <p className="text-xs text-slate-400 mb-3">
              Đăng ký email để nhận mã giảm giá và cẩm nang chăm sóc boss yêu mỗi tuần.
            </p>
            <div className="flex flex-col gap-2">
              <input
                type="email"
                placeholder="Nhập email của bạn..."
                className="bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-orange-500"
              />
              <button
                type="button"
                className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl py-2 text-xs font-semibold cursor-pointer transition-colors"
              >
                Đăng ký ngay
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Copyright */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 border-t border-slate-800 text-center text-xs text-slate-500">
        <p>{contact.copyrightText || '© 2026 Petosory Platform.'}</p>
      </div>
    </footer>
  );
};
export default Footer;
