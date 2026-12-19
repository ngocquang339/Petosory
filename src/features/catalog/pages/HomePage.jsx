import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Star,
  ChevronRight,
  Heart,
  MapPin,
  BookOpen,
  CheckCircle2,
  Store,
  Maximize2,
  Quote,
  PawPrint,
  UserPlus,
} from 'lucide-react';
import { productService } from '../services/productService';
import { blogService } from '@/features/blog/services/blogService';
import PetMapHeroView from '@/features/spa/components/map/PetMapHeroView';
import DailyLoginStreakBanner from '@/components/streak/DailyLoginStreakBanner';
import ProductCard from '@/features/catalog/components/ProductCard';
import Button from '@/shared/components/common/Button';

const ECOSYSTEM_CATEGORIES = [
  {
    id: 'food',
    title: 'Thức ăn & Hạt dinh dưỡng',
    subtitle: 'Royal Canin, Zenith, hạt hữu cơ chuẩn quốc tế',
    badge: '40+ sản phẩm',
    to: '/shop?category=food',
    image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'hygiene',
    title: 'Sữa tắm & Grooming',
    subtitle: 'Dưỡng lông mượt, khử mùi dịu nhẹ cho da nhạy cảm',
    badge: '25+ sản phẩm',
    to: '/shop?category=hygiene',
    image: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'accessories',
    title: 'Phụ kiện & Đồ chơi',
    subtitle: 'Nhà cây Cat Tree, yếm phản quang, đệm nằm cao cấp',
    badge: '60+ sản phẩm',
    to: '/shop?category=accessories',
    image: 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'health',
    title: 'Y tế & Bổ sung đề kháng',
    subtitle: 'Vitamin, men tiêu hóa, phòng ve rận được bác sĩ khuyên dùng',
    badge: 'Chính hãng 100%',
    to: '/shop?category=health',
    image: 'https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=600&auto=format&fit=crop&q=80',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Định vị & So sánh trên Pet Map',
    desc: 'Tìm chính xác tên tiệm Spa hoặc địa chỉ nhà bạn. Xem ngay khoảng cách, đánh giá thực tế và bảng giá minh bạch.',
  },
  {
    step: '02',
    title: 'Đặt lịch hẹn Real-time 30 giây',
    desc: 'Chọn dịch vụ, khung giờ phù hợp cho bé. Lịch được gửi tức thì tới chủ tiệm và cập nhật trạng thái xác nhận trực tiếp.',
  },
  {
    step: '03',
    title: 'Chăm sóc 5 sao & Giao hàng 2H',
    desc: 'Đưa Boss đi làm đẹp đúng giờ không phải chờ đợi, kết hợp đặt mua hạt & pate giao hỏa tốc ngay trong ngày.',
  },
];

const TESTIMONIALS = [
  {
    id: 'rev-1',
    name: 'Nguyễn Thị Hương',
    pet: 'Boss Mochi • Mèo Anh lông ngắn',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=160&auto=format&fit=crop&q=80',
    rating: 5,
    service: 'Tắm sục ozon tại Hoàng Cầu',
    quote:
      'Mình tìm thấy tiệm spa cách nhà chỉ 150m nhờ Pet Map. Đặt lịch trên web là chủ tiệm duyệt ngay, đưa Mochi qua không phải đợi một phút nào!',
  },
  {
    id: 'rev-2',
    name: 'Trần Minh Quân',
    pet: 'Boss Corgi Milo • 2 tuổi',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=160&auto=format&fit=crop&q=80',
    rating: 5,
    service: 'Mua hạt Royal Canin & Cắt tỉa',
    quote:
      'Điểm mình thích nhất là giá dịch vụ công khai rõ ràng trước khi đặt. Hạt Royal Canin đặt buổi sáng là trưa đã giao tới tận cửa, đóng gói cực kỹ.',
  },
  {
    id: 'rev-3',
    name: 'Lê Thảo Vy',
    pet: 'Boss Kem • Poodle Toy',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=160&auto=format&fit=crop&q=80',
    rating: 5,
    service: 'Grooming tạo kiểu Hàn Quốc',
    quote:
      'Groomer rất nhẹ nhàng, bé Kem nhà mình vốn sợ máy sấy mà lần này về thơm phức, lông bông xù siêu cưng. Chắc chắn sẽ đặt cố định qua Petosory.',
  },
  {
    id: 'rev-4',
    name: 'Phạm Hoàng Nam',
    pet: 'Chủ tiệm Paws Grooming',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=160&auto=format&fit=crop&q=80',
    rating: 5,
    service: 'Đối tác Spa trên Pet Map',
    quote:
      'Từ ngày ghim vị trí quán lên bản đồ Petosory, lượng khách quanh quận Đống Đa tăng đều mỗi tuần. Bảng quản lý lịch hẹn giúp team mình không bao giờ bị trùng ca.',
  },
];

const PRODUCT_FILTERS = [
  { id: 'all', label: 'Nổi bật' },
  { id: 'dog', label: 'Cho Cún' },
  { id: 'cat', label: 'Cho Mèo' },
  { id: 'sale', label: 'Đang giảm giá' },
];

export const HomePage = () => {
  const [allProducts, setAllProducts] = useState([]);
  const [productFilter, setProductFilter] = useState('all');
  const [blogs, setBlogs] = useState([]);

  useEffect(() => {
    const loadHomeData = async () => {
      const [prods, blogList] = await Promise.all([
        productService.getProducts(),
        blogService.getBlogs(),
      ]);
      setAllProducts(prods || []);
      setBlogs((blogList || []).slice(0, 3));
    };
    loadHomeData();
  }, []);

  const displayedProducts = useMemo(() => {
    let list = allProducts;
    if (productFilter === 'all') {
      const featured = allProducts.filter((p) => p.isFeatured);
      list = featured.length >= 4 ? featured : allProducts;
    } else if (productFilter === 'dog') {
      list = allProducts.filter((p) => p.petType === 'dog' || p.petType === 'all');
    } else if (productFilter === 'cat') {
      list = allProducts.filter((p) => p.petType === 'cat' || p.petType === 'all');
    } else if (productFilter === 'sale') {
      list = allProducts.filter((p) => p.originalPrice && p.originalPrice > p.price);
    }
    return list.slice(0, 4);
  }, [allProducts, productFilter]);

  const visibleTestimonials = TESTIMONIALS.slice(0, 4);

  const featuredBlog = blogs[0];
  const secondaryBlogs = blogs.slice(1, 3);

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-200 pb-20">
      {/* =================================================================
          0. DAILY LOGIN STREAK & REWARD BANNER (Visible immediately on arrival)
      ================================================================= */}
      <DailyLoginStreakBanner />

      {/* =================================================================
          1. EDITORIAL HERO SECTION
      ================================================================= */}
      <section className="relative border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy & CTA */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-500/15 border border-orange-200/80 dark:border-orange-500/30 text-orange-700 dark:text-orange-300 text-xs font-semibold tracking-wide">
                <PawPrint className="w-3.5 h-3.5 text-orange-500 shrink-0" aria-hidden="true" />
                <span>PETOSORY • Chăm sóc thú cưng tại Hà Nội</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.12]">
                Chăm sóc Boss yêu{' '}
                <span className="text-orange-600 dark:text-orange-400">
                  trọn vẹn
                </span>
                , từ Spa 5 sao đến Dinh dưỡng mỗi ngày.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Đặt lịch hẹn tại các Pet Spa uy tín quanh bạn trên{' '}
                <strong className="text-slate-900 dark:text-white font-semibold">Pet Map</strong>, kết hợp mua sắm hạt, pate và phụ kiện chính hãng giao hỏa tốc 2H.
              </p>

              {/* Primary Action Buttons */}
              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <a
                  href="#pet-map-hub"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold shadow-sm shadow-orange-500/20 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  <span>Đặt lịch Spa gần bạn</span>
                </a>

                <Link
                  to="/shop"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-sm font-bold active:scale-[0.98] transition-all cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4 text-orange-500" aria-hidden="true" />
                  <span>Mua sắm Pet Shop</span>
                  <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                </Link>
              </div>

              {/* Trust Metrics Strip */}
              <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">50+</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Spa & Phòng khám đối tác</p>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                    <span>4.9</span>
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Đánh giá từ cộng đồng</p>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">2H</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Giao hàng hỏa tốc</p>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">100%</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Hàng nhập khẩu chính hãng</p>
                </div>
              </div>
            </div>

            {/* Right Clean Photo Pair (no overlay clutter) */}
            <div className="lg:col-span-5">
              <div className="grid grid-cols-12 gap-3.5 items-stretch">
                <div className="col-span-7 rounded-3xl overflow-hidden shadow-md border border-slate-200/70 dark:border-slate-800 aspect-[4/5] bg-slate-200 dark:bg-slate-800">
                  <img
                    src="https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=800&auto=format&fit=crop&q=85"
                    alt="Chó cưng được tắm spa và chăm sóc lông chuyên nghiệp tại Petosory"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="col-span-5 flex flex-col gap-3.5">
                  <div className="flex-1 rounded-3xl overflow-hidden shadow-md border border-slate-200/70 dark:border-slate-800 min-h-[160px] bg-slate-200 dark:bg-slate-800">
                    <img
                      src="https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&auto=format&fit=crop&q=85"
                      alt="Mèo cưng khỏe mạnh với chế độ dinh dưỡng chuẩn tại Petosory"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 rounded-3xl overflow-hidden shadow-md border border-slate-200/70 dark:border-slate-800 min-h-[140px] bg-slate-200 dark:bg-slate-800">
                    <img
                      src="https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=600&auto=format&fit=crop&q=85"
                      alt="Thú cưng vui khỏe sau buổi chăm sóc tại Petosory"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          2. INTERACTIVE PET MAP HUB (FRAMED FLAGSHIP EXPERIENCE)
      ================================================================= */}
      <section id="pet-map-hub" className="scroll-mt-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              <span>Bản đồ GPS thời gian thực</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Tìm Pet Spa & Grooming gần bạn nhất
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Gõ tên tiệm hoặc địa chỉ cụ thể, lọc theo bán kính & dịch vụ và đặt lịch trực tiếp ngay trên bản đồ.
            </p>
          </div>

          <Link
            to="/map"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800/90 hover:bg-orange-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-orange-600 dark:hover:text-orange-400 border border-slate-200 dark:border-slate-700 text-xs font-bold shadow-xs transition-all shrink-0 self-start sm:self-auto"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mở toàn màn hình</span>
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-xl shadow-slate-200/60 dark:shadow-black/40 overflow-hidden bg-white dark:bg-slate-900">
          <PetMapHeroView embedded />
        </div>
      </section>

      {/* =================================================================
          3. ECOSYSTEM CATEGORIES (CLEAN BENTO STRIP)
      ================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider mb-1">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hệ sinh thái Petosory</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Mọi thứ Boss cần, trong một điểm chạm
            </h2>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-orange-600 dark:text-orange-400 hover:text-orange-500 transition-colors"
          >
            <span>Khám phá tất cả danh mục</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ECOSYSTEM_CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              to={cat.to}
              className="group rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-orange-400/70 dark:hover:border-orange-500/50 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col justify-between"
            >
              <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-block text-[11px] font-semibold text-orange-600 dark:text-orange-400">
                    {cat.badge}
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                    {cat.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {cat.subtitle}
                  </p>
                </div>

                <div className="flex items-center text-xs font-bold text-slate-700 dark:text-slate-300 group-hover:text-orange-600 dark:group-hover:text-orange-400 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                  <span>Xem sản phẩm</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* =================================================================
          4. HOW IT WORKS (3-STEP EDITORIAL PROCESS)
      ================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="p-7 sm:p-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1.5 max-w-xl">
              <span className="text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
                Quy trình đơn giản & Minh bạch
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Đặt lịch Spa & mua sắm chỉ trong 3 bước
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm">
              Không còn cảnh gọi điện hỏi giá hay chờ đợi — mọi lịch hẹn đều được đồng bộ tức thì.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div key={item.step} className="space-y-3">
                <span className="block text-3xl sm:text-4xl font-extrabold text-orange-500/85 dark:text-orange-400/90 tracking-tight select-none">
                  {item.step}
                </span>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================
          5. FEATURED PRODUCTS WITH INTERACTIVE FILTER TABS
      ================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Siêu thị Pet Shop</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Sản phẩm dinh dưỡng & phụ kiện nổi bật
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Cam kết 100% hàng chính hãng, đổi trả linh hoạt trong 7 ngày và giao nhanh nội thành 2H.
            </p>
          </div>

          {/* Filter Pills + View All */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Lọc sản phẩm nổi bật"
              className="inline-flex items-center p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs"
            >
              {PRODUCT_FILTERS.map((tab) => {
                const active = productFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setProductFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/25'
                        : 'text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Link to="/shop">
              <Button
                variant="outline"
                size="sm"
                icon={ArrowRight}
                className="border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
              >
                Xem cửa hàng
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {displayedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* =================================================================
          6. SOCIAL PROOF — VERIFIED TESTIMONIALS (STATIC 4-COLUMN GRID)
      ================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
              <Heart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đánh giá thực tế</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Cộng đồng Sen tin tưởng mỗi ngày
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {visibleTestimonials.map((rev) => (
            <article
              key={rev.id}
              className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1" aria-label={`Đánh giá ${rev.rating} trên 5 sao`}>
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="w-4 h-4 fill-amber-400 text-amber-400"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <Quote className="w-5 h-5 text-orange-500/30" aria-hidden="true" />
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  “{rev.quote}”
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3">
                <img
                  src={rev.avatar}
                  alt={rev.name}
                  className="w-11 h-11 rounded-full object-cover border-2 border-orange-200 dark:border-orange-500/40 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {rev.name}
                    </h3>
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-500 shrink-0"
                      aria-label="Đã xác thực"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{rev.pet}</p>
                  <p className="text-[10px] font-semibold text-orange-600 dark:text-orange-400 truncate mt-0.5">
                    {rev.service}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* =================================================================
          7. EDITORIAL PET CARE JOURNAL (MAGAZINE LAYOUT)
      ================================================================= */}
      {blogs.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kiến thức từ bác sĩ & groomer</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Cẩm nang chăm sóc Boss yêu
              </h2>
            </div>

            <Link to="/blogs">
              <Button
                variant="outline"
                size="sm"
                icon={ArrowRight}
                className="border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
              >
                Đọc tất cả bài viết
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Large Featured Article */}
            {featuredBlog && (
              <Link
                to={`/blogs/${featuredBlog.id}`}
                className="lg:col-span-7 group rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800 relative">
                  <img
                    src={featuredBlog.image}
                    alt={featuredBlog.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-4 left-4 bg-orange-600 text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-md">
                    {featuredBlog.category}
                  </span>
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{featuredBlog.author}</span>
                      <span>•</span>
                      <span>{featuredBlog.date}</span>
                      <span>•</span>
                      <span>{featuredBlog.readTime}</span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors leading-snug">
                      {featuredBlog.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {featuredBlog.excerpt}
                    </p>
                  </div>

                  <div className="flex items-center text-xs font-bold text-orange-600 dark:text-orange-400 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span>Đọc chi tiết bài viết</span>
                    <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                  </div>
                </div>
              </Link>
            )}

            {/* Right Stacked Articles */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              {secondaryBlogs.map((blog) => (
                <Link
                  key={blog.id}
                  to={`/blogs/${blog.id}`}
                  className="group flex-1 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col sm:flex-row"
                >
                  <div className="sm:w-44 aspect-video sm:aspect-auto overflow-hidden bg-slate-100 dark:bg-slate-800 relative shrink-0">
                    <img
                      src={blog.image}
                      alt={blog.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <span className="absolute top-3 left-3 bg-slate-900/85 backdrop-blur-xs text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                      {blog.category}
                    </span>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{blog.date}</span>
                        <span>•</span>
                        <span>{blog.readTime}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors line-clamp-2 leading-snug">
                        {blog.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {blog.excerpt}
                      </p>
                    </div>

                    <div className="flex items-center text-xs font-bold text-orange-600 dark:text-orange-400">
                      <span>Đọc tiếp</span>
                      <ChevronRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* =================================================================
          8. DUAL CONVERSION CTA BANNER (CUSTOMERS + SPA PARTNERS)
      ================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pet Parent Registration CTA */}
          <div className="p-8 rounded-3xl bg-orange-600 text-white shadow-sm flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dành cho khách hàng mới</span>
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Tham gia Petosory & nhận ưu đãi 20% cho lần đặt lịch đầu tiên
              </h3>
              <p className="text-xs sm:text-sm text-orange-50/90 leading-relaxed max-w-md">
                Đăng ký siêu nhanh chỉ với 1 chạm bằng tài khoản Google. Lưu hồ sơ thú cưng, nhắc lịch tắm định kỳ và theo dõi đơn hàng dễ dàng.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white hover:bg-orange-50 text-orange-600 text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Đăng ký miễn phí ngay</span>
              </Link>
            </div>
          </div>

          {/* Spa Owner Partner CTA */}
          <div className="p-8 rounded-3xl bg-slate-900 dark:bg-slate-900 border border-slate-800 text-white shadow-sm flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold">
                <Store className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dành cho chủ cơ sở Pet Spa</span>
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Đưa tiệm Spa của bạn lên bản đồ Petosory Map
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md">
                Tự chấm tọa độ cơ sở trên bản đồ, tiếp nhận & duyệt lịch hẹn khách đặt theo thời gian thực ngay trên Owner Dashboard.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/owner-dashboard"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
              >
                <MapPin className="w-4 h-4" aria-hidden="true" />
                <span>Mở Owner Dashboard</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
export default HomePage;
