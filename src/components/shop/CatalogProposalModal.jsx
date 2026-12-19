import React, { useState } from 'react';
import { Sparkles, Send, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { catalogGovernanceService } from '@/features/spa/services/catalogGovernanceService';
import Modal from '@/shared/components/common/Modal';
import Button from '@/shared/components/common/Button';

export const CatalogProposalModal = ({
  isOpen,
  onClose,
  proposals = [],
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
  onSubmitted,
}) => {
  const [proposalType, setProposalType] = useState('BRAND'); // 'BRAND' | 'CATEGORY'
  const [proposedName, setProposedName] = useState('');
  const [description, setDescription] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (proposedName.trim().length < 2) {
      setError('Vui lòng nhập tên Thương hiệu / Danh mục tối thiểu 2 ký tự.');
      return;
    }
    setSubmitting(true);
    try {
      await catalogGovernanceService.submitProposal({
        proposalType,
        proposedName: proposedName.trim(),
        description: description.trim(),
        proofUrl: proofUrl.trim(),
        shopId,
        shopName,
      });
      setSuccessMsg(
        `Đã gửi đề xuất ${
          proposalType === 'BRAND' ? 'Thương hiệu' : 'Danh mục'
        } "${proposedName.trim()}" lên Admin xác minh!`
      );
      setProposedName('');
      setDescription('');
      setProofUrl('');
      if (onSubmitted) await onSubmitted();
    } catch (err) {
      setError(err.message || 'Không thể gửi đề xuất.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Đề xuất Thương hiệu / Danh mục mới lên sàn Petosory"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Nếu gian hàng kinh doanh hãng hạt, thực phẩm chức năng hoặc ngành hàng thú cưng mới chưa có trong danh sách chuẩn, hãy gửi yêu cầu để <strong>Admin xác minh và bổ sung vào dữ liệu toàn hệ thống</strong>.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Loại đề xuất *
              </label>
              <select
                data-testid="proposal-type-select"
                value={proposalType}
                onChange={(e) => setProposalType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                <option value="BRAND">Thương hiệu mới (Brand)</option>
                <option value="CATEGORY">Danh mục mới (Master Category)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tên {proposalType === 'BRAND' ? 'Thương hiệu' : 'Danh mục'} đề xuất *
              </label>
              <input
                type="text"
                required
                data-testid="proposal-name-input"
                value={proposedName}
                onChange={(e) => setProposedName(e.target.value)}
                placeholder={
                  proposalType === 'BRAND'
                    ? 'VD: Acana Heritage, Zenith Hàn Quốc...'
                    : 'VD: Phụ kiện Chim cảnh & Bò sát...'
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Mô tả nguồn gốc / lý do bổ sung
            </label>
            <textarea
              rows={2}
              data-testid="proposal-desc-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Nêu rõ xuất xứ thương hiệu, nhóm sản phẩm dự kiến đăng bán..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Website chính hãng / Link tài liệu xác minh (tùy chọn)
            </label>
            <input
              type="text"
              data-testid="proposal-proof-input"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
          {successMsg && (
            <p className="text-xs font-bold text-emerald-600 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {successMsg}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Đóng
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={Send}
              data-testid="proposal-submit-btn"
              loading={submitting}
            >
              Gửi đề xuất cho Admin
            </Button>
          </div>
        </form>

        {/* Past Proposals Tracking */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <h4 className="text-xs font-black text-slate-800 dark:text-white">
            Lịch sử đề xuất Thương hiệu &amp; Danh mục ({proposals.length})
          </h4>
          {proposals.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Chưa có đề xuất nào.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {proposals.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-[10px] font-extrabold uppercase">
                        {p.proposalType === 'BRAND' ? 'Thương hiệu' : 'Danh mục'}
                      </span>
                      <strong className="text-slate-900 dark:text-white">{p.proposedName}</strong>
                    </div>
                    {p.adminNote && (
                      <p className="text-[11px] text-slate-500">Ghi chú Admin: {p.adminNote}</p>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                      p.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : p.status === 'REJECTED'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {p.status === 'APPROVED' ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Đã duyệt
                      </>
                    ) : p.status === 'REJECTED' ? (
                      <>
                        <XCircle className="w-3 h-3" /> Từ chối
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3" /> Chờ xác minh
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default CatalogProposalModal;
