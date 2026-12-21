import React, { useMemo, useState } from 'react';
import {
  MessageSquare,
  Pin,
  Tag,
  Flag,
  CheckCircle2,
  EyeOff,
  Eye,
  ShieldAlert,
  Ban,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  customerGovernanceService,
  COMMUNITY_TOPIC_TAGS,
  COMMUNITY_REPORT_REASONS,
  UGC_POST_STATUS_META,
} from '../../services/customerGovernanceService';

const REASON_MAP = Object.fromEntries(COMMUNITY_REPORT_REASONS.map((r) => [r.id, r]));

export const AdminCommunityModerationPanel = ({
  posts = [],
  reports = [],
  onRefresh,
  onNotify,
}) => {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState(null);

  const openReports = useMemo(() => reports.filter((r) => r.status === 'OPEN'), [reports]);

  const filteredPosts = useMemo(() => {
    if (statusFilter === 'ALL') return posts;
    return posts.filter((p) => p.moderationStatus === statusFilter);
  }, [posts, statusFilter]);

  const handleModeratePost = async (post, patch, successMsg) => {
    setBusyId(post.id);
    try {
      await customerGovernanceService.adminModeratePost(post.id, patch);
      await onRefresh?.();
      onNotify?.('success', successMsg);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể cập nhật bài viết cộng đồng.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleComment = async (cmt) => {
    const nextStatus = cmt.moderationStatus === 'APPROVED' ? 'HIDDEN' : 'APPROVED';
    setBusyId(cmt.id);
    try {
      await customerGovernanceService.adminModerateComment(cmt.id, {
        moderationStatus: nextStatus,
        moderationReason: nextStatus === 'HIDDEN' ? 'Bình luận vi phạm quy tắc cộng đồng' : null,
      });
      await onRefresh?.();
      onNotify?.(
        'success',
        nextStatus === 'HIDDEN' ? 'Đã ẩn bình luận vi phạm.' : 'Đã khôi phục hiển thị bình luận.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể kiểm duyệt bình luận.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveReport = async (rep, decision, sanctionAuthor = 'NONE') => {
    setBusyId(rep.id);
    try {
      await customerGovernanceService.adminResolveReport(rep.id, {
        decision,
        sanctionAuthor,
      });
      await onRefresh?.();
      onNotify?.(
        'success',
        decision === 'DISMISS'
          ? `Đã bác bỏ báo cáo ${rep.reportCode}.`
          : sanctionAuthor === 'BAN'
          ? `Đã GỠ NỘI DUNG & KHÓA VĨNH VIỄN tài khoản vi phạm (${rep.reportCode}).`
          : `Đã gỡ nội dung vi phạm theo báo cáo ${rep.reportCode}.`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xử lý báo cáo vi phạm.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Section A: Prioritized Abuse / Spam / Illegal Ad / Animal Cruelty Reports */}
      <div
        data-testid="admin-ugc-reports"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Flag className="w-4 h-4 text-rose-500" />
            Hàng chờ Báo cáo Vi phạm Cộng đồng (Spam / Quảng cáo trái phép / Ngược đãi động vật)
          </h3>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 tabular-nums">
            {openReports.length} đang chờ xử lý
          </span>
        </div>

        {reports.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Chưa có báo cáo vi phạm cộng đồng nào.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {reports.map((rep) => {
              const rMeta = REASON_MAP[rep.reasonCategory] || COMMUNITY_REPORT_REASONS[0];
              const isCruelty = rep.reasonCategory === 'ANIMAL_CRUELTY';
              const targetPost = posts.find((p) => p.id === rep.postId || p.id === rep.targetId);

              return (
                <div
                  key={rep.id}
                  data-testid={`admin-ugc-rep-${rep.id}`}
                  className={`p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    isCruelty && rep.status === 'OPEN'
                      ? 'bg-rose-50/70 dark:bg-rose-950/30'
                      : ''
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black text-rose-600">
                        {rep.reportCode}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${rMeta.cls}`}>
                        {rMeta.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300">
                        {rep.targetType === 'COMMENT' ? 'Bình luận' : 'Bài viết'}
                      </span>
                      <span
                        data-testid={`admin-ugc-rep-status-${rep.id}`}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          rep.status === 'OPEN'
                            ? 'bg-amber-100 text-amber-800'
                            : rep.status === 'RESOLVED_REMOVED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {rep.status === 'OPEN'
                          ? 'Đang mở'
                          : rep.status === 'RESOLVED_REMOVED'
                          ? '✓ Đã gỡ nội dung vi phạm'
                          : 'Đã bác bỏ'}
                      </span>
                    </div>

                    {targetPost && (
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        Đối tượng: &ldquo;{targetPost.title}&rdquo; — Tác giả: {targetPost.authorName}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Người báo cáo: <strong>{rep.reporterName}</strong> · {rep.createdAt} — {rep.details}
                    </p>
                    {rep.resolutionNote && (
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        Kết luận ({rep.resolvedBy} · {rep.resolvedAt}): {rep.resolutionNote}
                      </p>
                    )}
                  </div>

                  {rep.status === 'OPEN' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-testid={`admin-ugc-rep-remove-${rep.id}`}
                        disabled={busyId === rep.id}
                        onClick={() => handleResolveReport(rep, 'REMOVE_CONTENT', 'NONE')}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <EyeOff className="w-3.5 h-3.5" /> Gỡ nội dung
                      </button>

                      <button
                        type="button"
                        data-testid={`admin-ugc-rep-ban-${rep.id}`}
                        disabled={busyId === rep.id}
                        onClick={() => handleResolveReport(rep, 'REMOVE_CONTENT', 'BAN')}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Ban className="w-3.5 h-3.5" /> Gỡ + Khóa tài khoản
                      </button>

                      <button
                        type="button"
                        data-testid={`admin-ugc-rep-dismiss-${rep.id}`}
                        disabled={busyId === rep.id}
                        onClick={() => handleResolveReport(rep, 'DISMISS', 'NONE')}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Bác bỏ
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section B: UGC Posts & Comments Moderation + Pin + Featured Topic Tag */}
      <div
        data-testid="admin-ugc-posts"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-orange-500" />
            Kiểm duyệt Bài viết, Bình luận, Ghim bài hữu ích &amp; Thẻ chủ đề nổi bật ({filteredPosts.length})
          </h3>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'PENDING', label: 'Chờ duyệt' },
              { id: 'APPROVED', label: 'Đã xuất bản' },
              { id: 'HIDDEN', label: 'Đã ẩn' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  statusFilter === st.id
                    ? 'bg-slate-900 dark:bg-orange-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-700">
          {filteredPosts.map((post) => {
            const stMeta = UGC_POST_STATUS_META[post.moderationStatus] || UGC_POST_STATUS_META.PENDING;
            return (
              <div
                key={post.id}
                data-testid={`admin-ugc-post-${post.id}`}
                className="p-4 sm:px-5 space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        data-testid={`admin-ugc-post-status-${post.id}`}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${stMeta.cls}`}
                      >
                        {stMeta.label}
                      </span>
                      {post.isPinned && (
                        <span
                          data-testid={`admin-ugc-post-pinned-badge-${post.id}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300"
                        >
                          <Pin className="w-3 h-3" /> Đã ghim lên đầu
                        </span>
                      )}
                      {post.featuredTopicTag && (
                        <span
                          data-testid={`admin-ugc-post-featured-badge-${post.id}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 border border-orange-300"
                        >
                          <Tag className="w-3 h-3" /> {post.featuredTopicTag}
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{post.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {post.body}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Tác giả: <strong className="text-slate-600 dark:text-slate-300">{post.authorName}</strong> · Loài: {post.speciesCode} · {post.createdAt}
                    </p>

                    {post.moderationReason && (
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {post.moderationReason}
                      </p>
                    )}
                  </div>

                  {/* Moderation & Curation Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {post.moderationStatus !== 'APPROVED' && (
                      <button
                        type="button"
                        data-testid={`admin-ugc-post-approve-${post.id}`}
                        disabled={busyId === post.id}
                        onClick={() =>
                          handleModeratePost(
                            post,
                            { moderationStatus: 'APPROVED' },
                            `Đã duyệt xuất bản bài "${post.title}".`
                          )
                        }
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt bài
                      </button>
                    )}

                    {post.moderationStatus !== 'HIDDEN' && (
                      <button
                        type="button"
                        data-testid={`admin-ugc-post-hide-${post.id}`}
                        disabled={busyId === post.id}
                        onClick={() =>
                          handleModeratePost(
                            post,
                            { moderationStatus: 'HIDDEN', isPinned: false },
                            `Đã ẩn bài viết "${post.title}".`
                          )
                        }
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <EyeOff className="w-3.5 h-3.5" /> Ẩn bài
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid={`admin-ugc-post-pin-${post.id}`}
                      disabled={busyId === post.id || post.moderationStatus === 'HIDDEN'}
                      onClick={() =>
                        handleModeratePost(
                          post,
                          { isPinned: !post.isPinned },
                          post.isPinned ? 'Đã bỏ ghim bài viết.' : 'Đã ghim bài viết hữu ích lên đầu cộng đồng.'
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                        post.isPinned
                          ? 'bg-amber-500 text-white hover:bg-amber-600'
                          : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-amber-50 hover:text-amber-700'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                      <span>{post.isPinned ? 'Bỏ ghim' : 'Ghim hữu ích'}</span>
                    </button>

                    <select
                      aria-label={`Gắn thẻ chủ đề nổi bật cho ${post.title}`}
                      data-testid={`admin-ugc-post-tag-${post.id}`}
                      disabled={busyId === post.id}
                      value={post.featuredTopicTag || ''}
                      onChange={(e) =>
                        handleModeratePost(
                          post,
                          { featuredTopicTag: e.target.value || null },
                          e.target.value
                            ? `Đã gắn thẻ chủ đề nổi bật ${e.target.value}.`
                            : 'Đã gỡ thẻ chủ đề nổi bật.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      <option value="">— Gắn thẻ chủ đề nổi bật —</option>
                      {COMMUNITY_TOPIC_TAGS.map((tag) => (
                        <option key={tag} value={tag}>
                          {tag}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Per-post Comments Moderation List */}
                {(post.comments || []).length > 0 && (
                  <div className="pl-4 border-l-2 border-slate-200 dark:border-slate-700 space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500">
                      Bình luận ({post.comments.length}):
                    </p>
                    {post.comments.map((cmt) => (
                      <div
                        key={cmt.id}
                        data-testid={`admin-ugc-cmt-${cmt.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-800 dark:text-slate-100">
                            {cmt.authorName}:
                          </span>{' '}
                          <span
                            className={
                              cmt.moderationStatus === 'HIDDEN'
                                ? 'line-through text-slate-400'
                                : 'text-slate-600 dark:text-slate-300'
                            }
                          >
                            {cmt.body}
                          </span>
                          {cmt.moderationStatus === 'HIDDEN' && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                              Đã ẩn
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          data-testid={`admin-ugc-comment-toggle-${cmt.id}`}
                          disabled={busyId === cmt.id}
                          onClick={() => handleToggleComment(cmt)}
                          className="px-2 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-rose-400 inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {cmt.moderationStatus === 'APPROVED' ? (
                            <>
                              <EyeOff className="w-3 h-3 text-rose-500" /> Ẩn bình luận
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3 text-emerald-500" /> Hiện lại
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 p-3.5 rounded-2xl text-[11px] text-rose-900 dark:text-rose-200 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <span>
          <strong>Chính sách An toàn Động vật:</strong> Mọi báo cáo nhóm <em>Ngược đãi / bạo hành động vật</em> tự động xếp mức ưu tiên <strong>KHẨN CẤP (CRITICAL)</strong>. Khi chọn <strong>Gỡ + Khóa tài khoản</strong>, hệ thống gỡ bỏ ngay nội dung vi phạm, khóa vĩnh viễn tài khoản vi phạm và ghi nhận vào Audit Log.
        </span>
      </div>
    </div>
  );
};

export default AdminCommunityModerationPanel;
