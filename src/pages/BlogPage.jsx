import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Calendar, Clock, User, ChevronRight, Search, Radio, ShoppingBag, Store } from 'lucide-react';
import { blogService } from '../services/blogService';
import { marketingService } from '../services/marketingService';
import { BLOG_CATEGORIES, applyDocumentSeo } from '../services/cmsService';
import { formatCurrency } from '../utils/helpers';
import PetCommunityHub from '../components/community/PetCommunityHub';

export const BlogPage = () => {
  const [blogs, setBlogs] = useState([]);
  const [marketingState, setMarketingState] = useState(() => marketingService.getStateSync());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  useEffect(() => {
    const fetch = async () => {
      const [data, mkt] = await Promise.all([
        blogService.getBlogs(),
        marketingService.getState(),
      ]);
      setBlogs(data);
      if (mkt) setMarketingState(mkt);
    };
    fetch();
    applyDocumentSeo({
      title: 'Cẩm nang & Cộng đồng Thú cưng | Petosory',
      description:
        'Kiến thức nuôi dưỡng, chọn thức ăn, chăm sóc sức khỏe thú cưng kèm sản phẩm và dịch vụ Spa gợi ý chính hãng từ Petosory.',
    });
    const onCmsUpdated = () => {
      blogService.getBlogs().then((data) => setBlogs(data || []));
    };
    window.addEventListener('petosory:cms-updated', onCmsUpdated);
    return () => window.removeEventListener('petosory:cms-updated', onCmsUpdated);
  }, []);

  // Only show genuine active livestreams (hide seed/demo livestream when nobody is live)
  const liveStreams = useMemo(
    () =>
      (marketingState?.communityContents || []).filter(
        (c) => c.contentType === 'LIVESTREAM' && c.status === 'LIVE' && c.id !== 'comm-seed-2'
      ),
    [marketingState]
  );

  const shopFeedPosts = useMemo(
    () =>
      (marketingState?.communityContents || []).filter(
        (c) => c.contentType === 'FEED_POST' && c.status === 'APPROVED'
      ),
    [marketingState]
  );

  const categories = ['all', ...BLOG_CATEGORIES];

  const filteredBlogs = blogs.filter((b) => {
    const matchesCat = selectedCategory === 'all' || b.category === selectedCategory;
    const matchesSearch =
      !searchQuery.trim() ||
      b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.excerpt.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="bg-orange-100 dark:bg-orange-950 text-orange-600 text-xs font-bold px-3 py-1 rounded-full uppercase">
          Cẩm nang thú cưng (Pet Blogs)
        </span>
        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
          Kiến thức & Kinh nghiệm chăm sóc thú cưng
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Tổng hợp lời khuyên từ bác sĩ thú y hàng đầu về chế độ dinh dưỡng, phòng ngừa bệnh tật và huấn luyện tại nhà.
        </p>
      </div>

      {/* Live Master Pet Taxonomy Reference + Community Q&A & Photo Sharing (UGC) */}
      <PetCommunityHub />

      {/* Shop Livestreams (Admin-Permitted & Moderated) */}
      {liveStreams.length > 0 && (
        <section className="space-y-4" data-testid="blog-live-streams-section">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Radio className="w-5 h-5 text-rose-600 animate-pulse" />
              Livestream Bán hàng &amp; Tư vấn Trực tiếp từ Shop
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {liveStreams.map((ls) => (
              <div
                key={ls.id}
                data-testid={`blog-livestream-${ls.id}`}
                className="bg-gradient-to-br from-rose-50 via-white to-orange-50 dark:from-rose-950/35 dark:via-slate-800 dark:to-orange-950/25 rounded-2xl border border-rose-200 dark:border-rose-800/70 p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-black inline-flex items-center gap-1">
                    <Radio className="w-3 h-3" /> ĐANG PHÁT LIVE • {ls.viewerCount || 120} người xem
                  </span>
                  <span className="font-bold text-slate-500">{ls.streamSchedule}</span>
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">{ls.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{ls.body}</p>
                <p className="text-[11px] font-bold text-orange-600 inline-flex items-center gap-1">
                  <Store className="w-3.5 h-3.5" /> {ls.shopName}
                </p>
                {(ls.taggedProducts || []).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-rose-200/60 dark:border-rose-800/50">
                    {ls.taggedProducts.map((tp) => (
                      <Link
                        key={tp.id}
                        to={`/product/${tp.id}`}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-800 text-xs font-bold text-slate-800 dark:text-white hover:border-orange-500 inline-flex items-center gap-1.5"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-orange-500" />
                        <span>{tp.name}</span>
                        <span className="text-orange-600 font-black">{formatCurrency(tp.price)}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Approved Shop Community Feed Posts (with Tagged Products) */}
      {shopFeedPosts.length > 0 && (
        <section className="space-y-4" data-testid="blog-shop-feed-section">
          <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-orange-500" />
            Cộng đồng Chủ Shop Chia sẻ Kinh nghiệm (Đã kiểm duyệt an toàn thú y)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {shopFeedPosts.map((post) => (
              <div
                key={post.id}
                data-testid={`blog-shop-post-${post.id}`}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-black text-orange-600 inline-flex items-center gap-1">
                    <Store className="w-3.5 h-3.5" /> {post.shopName}
                  </span>
                  <span>{post.createdAt}</span>
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">{post.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{post.body}</p>
                {(post.taggedProducts || []).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                    {post.taggedProducts.map((tp) => (
                      <Link
                        key={tp.id}
                        to={`/product/${tp.id}`}
                        className="px-2.5 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 text-[11px] font-bold text-orange-800 dark:text-orange-200 hover:bg-orange-100 inline-flex items-center gap-1.5"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-orange-600" />
                        <span>{tp.name}</span>
                        <span className="font-black">{formatCurrency(tp.price)}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 max-w-4xl mx-auto">
        <div className="flex items-center gap-2 overflow-x-auto">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setSelectedCategory(c)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer ${
                selectedCategory === c
                  ? 'bg-orange-500 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {c === 'all' ? 'Tất cả chủ đề' : c}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm bài viết..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </div>
      </div>

      {/* Blogs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8" data-testid="blogs-editorial-grid">
        {filteredBlogs.map((blog) => (
          <Link
            key={blog.id}
            data-testid={`blog-card-${blog.id}`}
            to={`/blogs/${blog.slug || blog.id}`}
            className="group bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/60 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col"
          >
            <div className="aspect-video overflow-hidden bg-slate-100 relative">
              <img
                src={blog.image}
                alt={blog.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <span className="absolute top-3 left-3 bg-orange-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-xs">
                {blog.category}
              </span>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {blog.date}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {blog.readTime}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-orange-600 transition-colors line-clamp-2">
                  {blog.title}
                </h3>

                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                  {blog.excerpt}
                </p>

                {((blog.linkedProducts?.length || 0) > 0 || (blog.linkedSpas?.length || 0) > 0) && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(blog.linkedProducts?.length || 0) > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300">
                        🛍️ {blog.linkedProducts.length} SP gợi ý
                      </span>
                    )}
                    {(blog.linkedSpas?.length || 0) > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300">
                        🐾 {blog.linkedSpas.length} Dịch vụ Spa
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-100 dark:border-slate-700 text-slate-400">
                <span className="flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-orange-500" /> {blog.author}
                </span>
                <span className="font-bold text-orange-600 group-hover:translate-x-1 transition-transform flex items-center">
                  Đọc <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
export default BlogPage;

