import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PawPrint,
  Scale,
  Syringe,
  ShieldAlert,
  MessageSquare,
  Pin,
  Tag,
  Flag,
  Send,
  Plus,
  CheckCircle2,
  Image as ImageIcon,
  LogIn,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  customerGovernanceService,
  COMMUNITY_TOPIC_TAGS,
  COMMUNITY_REPORT_REASONS,
  UGC_POST_STATUS_META,
} from '../../services/customerGovernanceService';
import { compressChatImageFile } from '../../services/crmService';
import Modal from '../common/Modal';

export const PetCommunityHub = () => {
  const { user, isAuthenticated } = useAuth();
  const [taxonomy, setTaxonomy] = useState(() => customerGovernanceService.getCachedPetTaxonomy());
  const [selectedSpeciesId, setSelectedSpeciesId] = useState('tax-dog');

  const [posts, setPosts] = useState([]);
  const [topicFilter, setTopicFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [postForm, setPostForm] = useState({
    title: '',
    speciesCode: 'dog',
    body: '',
    imageUrl: '',
    topicTag: '#HỏiĐápThúY',
  });
  const [submittingPost, setSubmittingPost] = useState(false);
  const [imageUploadError, setImageUploadError] = useState('');
  const postImageInputRef = useRef(null);

  const handleSelectPostImageFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageUploadError('');
    try {
      const compressed = await compressChatImageFile(file);
      setPostForm((prev) => ({ ...prev, imageUrl: compressed }));
    } catch (err) {
      setImageUploadError(err?.message || 'Không thể tải ảnh từ thiết bị.');
    }
  };

  const [commentDrafts, setCommentDrafts] = useState({});
  const [submittingCmtId, setSubmittingCmtId] = useState(null);

  const [reportTarget, setReportTarget] = useState(null); // { targetType, targetId, label }
  const [reportReason, setReportReason] = useState('SPAM');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [taxList, feed] = await Promise.all([
        customerGovernanceService.getPublicPetTaxonomy(),
        customerGovernanceService.getCommunityFeed(),
      ]);
      if (Array.isArray(taxList) && taxList.length > 0) {
        setTaxonomy(taxList);
        setSelectedSpeciesId((prev) =>
          taxList.some((t) => t.id === prev) ? prev : taxList[0].id
        );
      }
      if (Array.isArray(feed?.posts)) {
        setPosts(feed.posts);
      }
    } catch {
      // Keep current state silently
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAll();
    }, 0);
    const onUpdated = () => loadAll();
    window.addEventListener('petosory:customer-gov-updated', onUpdated);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('petosory:customer-gov-updated', onUpdated);
    };
  }, [loadAll]);

  const activeTax = useMemo(
    () => taxonomy.find((t) => t.id === selectedSpeciesId) || taxonomy[0] || null,
    [taxonomy, selectedSpeciesId]
  );

  const filteredPosts = useMemo(() => {
    if (topicFilter === 'ALL') return posts;
    return posts.filter(
      (p) =>
        p.featuredTopicTag === topicFilter ||
        (Array.isArray(p.topicTags) && p.topicTags.includes(topicFilter))
    );
  }, [posts, topicFilter]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setSubmittingPost(true);
    setErrorMsg('');
    setNotice('');
    try {
      await customerGovernanceService.createCommunityPost({
        title: postForm.title,
        speciesCode: postForm.speciesCode,
        body: postForm.body,
        imageUrl: postForm.imageUrl,
        topicTags: postForm.topicTag ? [postForm.topicTag] : [],
      });
      await loadAll();
      setPostForm({ title: '', speciesCode: 'dog', body: '', imageUrl: '', topicTag: '#HỏiĐápThúY' });
      setCreateOpen(false);
      setNotice('Đã gửi bài viết thành công! Bài viết đang chờ Admin kiểm duyệt trước khi hiển thị công khai.');
    } catch (err) {
      setErrorMsg(err.message || 'Không thể đăng bài viết mới.');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleAddComment = async (postId) => {
    const text = String(commentDrafts[postId] || '').trim();
    if (!text) return;
    setSubmittingCmtId(postId);
    setErrorMsg('');
    try {
      await customerGovernanceService.addCommunityComment(postId, { body: text });
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      await loadAll();
      setNotice('Đã gửi bình luận trao đổi thành công.');
    } catch (err) {
      setErrorMsg(err.message || 'Không thể gửi bình luận.');
    } finally {
      setSubmittingCmtId(null);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    setSubmittingReport(true);
    setErrorMsg('');
    try {
      const res = await customerGovernanceService.reportCommunityContent({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        reasonCategory: reportReason,
        details: reportDetails,
      });
      setReportTarget(null);
      setReportDetails('');
      setNotice(
        `Đã gửi báo cáo vi phạm (${res?.report?.reportCode || ''}) tới đội ngũ Quản trị viên để kiểm tra và xử lý.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Không thể gửi báo cáo vi phạm.');
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* ===================== 1. MASTER PET TAXONOMY PUBLIC REFERENCE ===================== */}
      <section
        data-testid="public-pet-taxonomy-ref"
        className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 p-5 sm:p-6 shadow-xs space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              <PawPrint className="w-3.5 h-3.5" /> Kho Dữ liệu chuẩn Thú cưng Petosory
            </span>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
              Tra cứu Giống, Cân nặng chuẩn &amp; Lịch Tiêm phòng / Tẩy giun
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {taxonomy.map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`public-tax-tab-${t.id}`}
                onClick={() => setSelectedSpeciesId(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTax?.id === t.id
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-orange-50 dark:hover:bg-slate-700'
                }`}
              >
                {t.species}
              </button>
            ))}
          </div>
        </div>

        {activeTax && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Breeds & Health Traits */}
            <div className="lg:col-span-5 space-y-3.5">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/70 space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Danh sách giống chuẩn ({(activeTax.breeds || []).length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(activeTax.breeds || []).map((b) => (
                    <span
                      key={b}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white dark:bg-slate-800 border border-orange-200/70 dark:border-orange-800/50 text-orange-700 dark:text-orange-300"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-800/50 space-y-2">
                <p className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" /> Đặc điểm sức khỏe &amp; dị ứng thường gặp
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(activeTax.standardAllergies || []).map((a) => (
                    <span
                      key={a}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Weight-by-Age + Vaccine & Deworming */}
            <div className="lg:col-span-7 space-y-3.5">
              <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200/60 dark:border-sky-800/50 space-y-2">
                <p className="text-xs font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-sky-600" /> Khung cân nặng chuẩn theo độ tuổi
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(activeTax.weightByAgeRanges || []).map((w, idx) => (
                    <div
                      key={`${w.ageGroup}-${idx}`}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-sky-100 dark:border-slate-700 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-100">{w.ageGroup}</span>
                        <span className="font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                          {w.minKg}–{w.maxKg} kg
                        </span>
                      </div>
                      {w.note && <p className="text-[11px] text-slate-500 mt-0.5">{w.note}</p>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/50 space-y-1.5">
                  <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <Syringe className="w-3.5 h-3.5" /> Lịch tiêm phòng tham khảo
                  </p>
                  {(activeTax.vaccinationSchedule || []).map((v, i) => (
                    <p key={`${v.ageLabel}-${i}`} className="text-[11px] text-slate-700 dark:text-slate-300">
                      • <strong>{v.ageLabel}:</strong> {v.vaccineName}
                    </p>
                  ))}
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/50 space-y-1.5">
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                    Lịch tẩy giun định kỳ tham khảo
                  </p>
                  {(activeTax.dewormingSchedule || []).map((d, i) => (
                    <p key={`${d.ageLabel}-${i}`} className="text-[11px] text-slate-700 dark:text-slate-300">
                      • <strong>{d.ageLabel}:</strong> {d.protocol} ({d.intervalNote})
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ===================== 2. COMMUNITY Q&A & PHOTO SHARING (UGC) ===================== */}
      <section data-testid="community-ugc-section" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-orange-500" />
              Góc Hỏi đáp &amp; Cộng đồng Chia sẻ Thú cưng
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Trao đổi kinh nghiệm chăm sóc, khoe ảnh thú cưng — được đội ngũ Petosory kiểm duyệt chống spam &amp; bảo vệ an toàn động vật.
            </p>
          </div>

          {isAuthenticated && (
            <button
              type="button"
              data-testid="ugc-open-create-btn"
              onClick={() => setCreateOpen(true)}
              className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Đăng bài Hỏi đáp / Chia sẻ</span>
            </button>
          )}
        </div>

        {notice && (
          <div
            data-testid="ugc-notice"
            className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Featured Topic Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTopicFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              topicFilter === 'ALL'
                ? 'bg-slate-900 dark:bg-orange-500 text-white'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
            }`}
          >
            Tất cả bài viết ({posts.length})
          </button>
          {COMMUNITY_TOPIC_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setTopicFilter(tag)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                topicFilter === tag
                  ? 'bg-orange-500 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Community Posts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredPosts.map((post) => {
            const stMeta = UGC_POST_STATUS_META[post.moderationStatus];
            return (
              <article
                key={post.id}
                data-testid={`ugc-post-card-${post.id}`}
                className={`bg-white dark:bg-slate-800 rounded-2xl border p-5 shadow-xs space-y-3.5 flex flex-col justify-between ${
                  post.isPinned
                    ? 'border-amber-300 dark:border-amber-700 ring-1 ring-amber-200/70 dark:ring-amber-900/50'
                    : 'border-slate-100 dark:border-slate-700'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {post.isPinned && (
                        <span
                          data-testid={`ugc-pinned-badge-${post.id}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-300"
                        >
                          <Pin className="w-3 h-3" /> Bài hữu ích đã ghim
                        </span>
                      )}
                      {post.featuredTopicTag && (
                        <span
                          data-testid={`ugc-featured-tag-${post.id}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 border border-orange-300"
                        >
                          <Tag className="w-3 h-3" /> {post.featuredTopicTag}
                        </span>
                      )}
                      {post.moderationStatus === 'PENDING' && stMeta && (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${stMeta.cls}`}>
                          {stMeta.label}
                        </span>
                      )}
                    </div>

                    {isAuthenticated && post.moderationStatus === 'APPROVED' && (
                      <button
                        type="button"
                        data-testid={`ugc-report-post-btn-${post.id}`}
                        onClick={() => {
                          setReportTarget({ targetType: 'POST', targetId: post.id, label: post.title });
                          setReportReason('SPAM');
                          setReportDetails('');
                        }}
                        className="text-[11px] font-bold text-slate-400 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Flag className="w-3 h-3" /> Báo cáo
                      </button>
                    )}
                  </div>

                  <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">
                    {post.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {post.body}
                  </p>

                  {post.imageUrl && (
                    <div className="aspect-video rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900">
                      <img
                        src={post.imageUrl}
                        alt={post.title}
                        onError={(e) => {
                          e.currentTarget.parentElement.style.display = 'none';
                        }}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400">
                    Đăng bởi <strong className="text-slate-700 dark:text-slate-300">{post.authorName}</strong> · {post.createdAt}
                  </p>
                </div>

                {/* Comments Section */}
                {post.moderationStatus === 'APPROVED' && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-2.5">
                    {(post.comments || []).length > 0 && (
                      <div className="space-y-1.5">
                        {post.comments.map((cmt) => (
                          <div
                            key={cmt.id}
                            data-testid={`ugc-comment-${cmt.id}`}
                            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs flex items-start justify-between gap-2"
                          >
                            <div>
                              <span className="font-bold text-slate-800 dark:text-slate-100">
                                {cmt.authorName}:
                              </span>{' '}
                              <span className="text-slate-600 dark:text-slate-300">{cmt.body}</span>
                            </div>
                            {isAuthenticated && (
                              <button
                                type="button"
                                aria-label="Báo cáo bình luận"
                                onClick={() => {
                                  setReportTarget({
                                    targetType: 'COMMENT',
                                    targetId: cmt.id,
                                    label: cmt.body.slice(0, 60),
                                  });
                                  setReportReason('SPAM');
                                  setReportDetails('');
                                }}
                                className="text-slate-400 hover:text-rose-500 shrink-0 cursor-pointer"
                              >
                                <Flag className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {isAuthenticated && user ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          data-testid={`ugc-comment-input-${post.id}`}
                          value={commentDrafts[post.id] || ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Viết bình luận chia sẻ kinh nghiệm..."
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                        />
                        <button
                          type="button"
                          data-testid={`ugc-comment-submit-${post.id}`}
                          disabled={submittingCmtId === post.id}
                          onClick={() => handleAddComment(post.id)}
                          className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-orange-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div
                        data-testid={`ugc-comment-login-prompt-${post.id}`}
                        className="px-3 py-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-amber-900 dark:text-amber-200 font-medium">
                          Vui lòng đăng nhập để bình luận và chia sẻ kinh nghiệm.
                        </span>
                        <Link
                          to="/login"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-bold text-[11px] shrink-0"
                        >
                          <LogIn className="w-3 h-3" /> Đăng nhập
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Modal: Create Community Post */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Đăng bài Hỏi đáp / Chia sẻ ảnh Thú cưng"
      >
        <form onSubmit={handleCreatePost} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold mb-1">Tiêu đề bài viết *</label>
            <input
              type="text"
              required
              data-testid="ugc-create-title"
              value={postForm.title}
              onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
              placeholder="VD: Kinh nghiệm chăm sóc mèo con mới đón về nhà"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold mb-1">Loài thú cưng (Master Data)</label>
              <select
                data-testid="ugc-create-species"
                value={postForm.speciesCode}
                onChange={(e) => setPostForm({ ...postForm, speciesCode: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              >
                {taxonomy.map((t) => (
                  <option key={t.id} value={t.speciesCode || t.id}>
                    {t.species}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Chủ đề</label>
              <select
                data-testid="ugc-create-topic"
                value={postForm.topicTag}
                onChange={(e) => setPostForm({ ...postForm, topicTag: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              >
                {COMMUNITY_TOPIC_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Nội dung chi tiết *</label>
            <textarea
              rows={4}
              required
              data-testid="ugc-create-body"
              value={postForm.body}
              onChange={(e) => setPostForm({ ...postForm, body: e.target.value })}
              placeholder="Chia sẻ câu hỏi, kinh nghiệm dinh dưỡng hoặc hành trình chăm bé..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold inline-flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5 text-slate-400" /> Ảnh thú cưng (Chọn từ máy/thư viện hoặc dán URL, tùy chọn)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                ref={postImageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                data-testid="ugc-create-image-file"
                onChange={handleSelectPostImageFile}
                className="hidden"
              />
              <button
                type="button"
                data-testid="ugc-create-image-upload-btn"
                onClick={() => postImageInputRef.current?.click()}
                className="px-3 py-2 rounded-xl border border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 hover:bg-orange-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Chọn ảnh từ máy / thư viện
              </button>
              <input
                type="text"
                data-testid="ugc-create-image"
                value={postForm.imageUrl.startsWith('data:image/') ? '' : postForm.imageUrl}
                onChange={(e) => {
                  setImageUploadError('');
                  setPostForm({ ...postForm, imageUrl: e.target.value });
                }}
                placeholder="Hoặc dán link ảnh https://..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
            {imageUploadError && (
              <p className="text-[11px] font-bold text-rose-500">{imageUploadError}</p>
            )}
            {postForm.imageUrl && (
              <div className="relative inline-block">
                <img
                  src={postForm.imageUrl}
                  alt="Xem trước ảnh bài viết"
                  data-testid="ugc-create-image-preview"
                  className="h-28 w-auto max-w-full rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                />
                <button
                  type="button"
                  onClick={() => setPostForm((prev) => ({ ...prev, imageUrl: '' }))}
                  aria-label="Xóa ảnh đã chọn"
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-rose-500 text-white flex items-center justify-center shadow cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              data-testid="ugc-create-submit-btn"
              disabled={submittingPost}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white cursor-pointer disabled:opacity-50"
            >
              {submittingPost ? 'Đang gửi duyệt...' : 'Gửi bài chờ Admin duyệt'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Report Abuse / Spam / Illegal Ad / Animal Cruelty */}
      <Modal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title="Báo cáo nội dung vi phạm cộng đồng"
      >
        <form onSubmit={handleSubmitReport} className="space-y-3.5">
          <p className="text-xs text-slate-500">
            Đối tượng báo cáo: <strong className="text-slate-800 dark:text-slate-200">{reportTarget?.label}</strong>
          </p>

          <div>
            <label className="block text-xs font-bold mb-1">Nhóm hành vi vi phạm *</label>
            <select
              data-testid="ugc-report-reason"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
            >
              {COMMUNITY_REPORT_REASONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Mô tả chi tiết bằng chứng</label>
            <textarea
              rows={3}
              data-testid="ugc-report-details"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Mô tả nội dung rác, quảng cáo trái phép hoặc dấu hiệu ngược đãi động vật..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReportTarget(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              data-testid="ugc-report-submit-btn"
              disabled={submittingReport}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
            >
              {submittingReport ? 'Đang gửi...' : 'Gửi báo cáo vi phạm'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default PetCommunityHub;
