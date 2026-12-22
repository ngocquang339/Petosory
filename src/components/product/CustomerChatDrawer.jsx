import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  X,
  Send,
  MessageCircle,
  ShieldCheck,
  Clock,
  Sparkles,
  Tag,
  ShoppingBag,
  Copy,
  Check,
  HelpCircle,
  AlertTriangle,
  Megaphone,
  ImagePlus,
} from 'lucide-react';
import { crmService, compressChatImageFile } from '../../services/crmService';
import { formatCurrency } from '../../utils/helpers';

export const CustomerChatDrawer = ({
  isOpen,
  onClose,
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
  product = null,
  user = null,
}) => {
  const [crmState, setCrmState] = useState(() => crmService.getStateSync());
  const [inputText, setInputText] = useState('');
  const [pendingImage, setPendingImage] = useState('');
  const [previewLightbox, setPreviewLightbox] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeFaq, setActiveFaq] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');
  const endRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadState = useCallback(async () => {
    const data = await crmService.getState();
    if (data) setCrmState(data);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    loadState();
    const unsubscribeCrm = crmService.subscribeToCrmEvents(() => {
      loadState();
    });
    return () => {
      if (unsubscribeCrm) unsubscribeCrm();
    };
  }, [isOpen, loadState]);

  const shopSettings = useMemo(() => {
    return (
      (crmState?.chatSettings || []).find((s) => s.shopId === shopId) ||
      (crmState?.chatSettings || [])[0] || {
        shopId,
        shopName,
        autoReplyEnabled: true,
        workingHoursLabel: '08:00 - 21:00 hàng ngày',
        faqItems: [],
      }
    );
  }, [crmState, shopId, shopName]);

  const activeThread = useMemo(() => {
    const email = String(user?.email || '').toLowerCase();
    if (!email) return null;
    return (
      (crmState?.threads || []).find(
        (t) =>
          t.shopId === shopId &&
          String(t.customerEmail || '').toLowerCase() === email
      ) || null
    );
  }, [crmState, shopId, user]);

  const threadMessages = useMemo(() => {
    if (!activeThread) return [];
    return (crmState?.messages || []).filter((m) => m.threadId === activeThread.id);
  }, [crmState, activeThread]);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, threadMessages.length, activeFaq]);

  if (!isOpen) return null;

  const handleSelectImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressChatImageFile(file);
      setPendingImage(compressed);
    } catch (err) {
      setErrorMsg(err?.message || 'Không thể tải ảnh lên.');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if ((!trimmed && !pendingImage) || sending) return;
    setSending(true);
    setErrorMsg('');
    try {
      await crmService.sendChatMessage({
        shopId,
        shopName: shopSettings.shopName || shopName,
        threadId: activeThread?.id,
        productContextId: product?.id || null,
        productContextName: product?.name || null,
        text: trimmed,
        imageUrl: pendingImage || null,
      });
      setInputText('');
      setPendingImage('');
      await loadState();
    } catch (err) {
      setErrorMsg(err?.message || 'Không thể gửi tin nhắn lúc này.');
    } finally {
      setSending(false);
    }
  };

  const handleCopyVoucher = (code) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2000);
  };

  const drawerContent = (
    <div
      className="fixed inset-0 z-[9990] bg-slate-950/50 backdrop-blur-[2px] flex items-end sm:items-center justify-end p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Chat trực tiếp với ${shopName}`}
      data-testid="customer-chat-drawer"
    >
      <div className="w-full sm:max-w-lg h-[min(88dvh,640px)] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black truncate">
                {shopSettings.shopName || shopName}
              </h3>
              <div className="flex items-center gap-2 text-[11px] text-white/90">
                <Clock className="w-3 h-3 shrink-0" />
                <span className="truncate">{shopSettings.workingHoursLabel}</span>
                {shopSettings.autoReplyEnabled && (
                  <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-bold shrink-0">
                    Auto-reply Bật
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="customer-chat-close-btn"
            onClick={onClose}
            aria-label="Đóng khung chat"
            className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Anti-leak notice */}
        <div className="px-3.5 py-2 bg-sky-50 dark:bg-sky-950/40 border-b border-sky-100 dark:border-sky-900 text-[11px] text-sky-800 dark:text-sky-200 flex items-center gap-2 shrink-0">
          <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>
            Bảo vệ giao dịch an toàn: Petosory tự động ẩn SĐT, STK ngân hàng và link ngoài sàn trong khung chat.
          </span>
        </div>

        {/* FAQ Quick Chips */}
        {Array.isArray(shopSettings.faqItems) && shopSettings.faqItems.length > 0 && (
          <div
            className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 space-y-2 shrink-0"
            data-testid="customer-chat-faq-bar"
          >
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-orange-500" />
              <span>Câu hỏi thường gặp (Bấm để xem giải đáp ngay):</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {shopSettings.faqItems.map((faq) => (
                <button
                  key={faq.id}
                  type="button"
                  data-testid={`customer-faq-chip-${faq.id}`}
                  onClick={() => setActiveFaq(activeFaq?.id === faq.id ? null : faq)}
                  className={`text-left text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                    activeFaq?.id === faq.id
                      ? 'bg-orange-500 text-white border-orange-500'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-orange-400'
                  }`}
                >
                  {faq.question}
                </button>
              ))}
            </div>
            {activeFaq && (
              <div
                data-testid="customer-faq-answer-box"
                className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-slate-800 dark:text-amber-100 space-y-1"
              >
                <div className="font-extrabold text-amber-800 dark:text-amber-300">
                  Giải đáp nhanh từ Shop:
                </div>
                <p>{activeFaq.answer}</p>
              </div>
            )}
          </div>
        )}

        {/* Messages Thread */}
        <div
          className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40 dark:bg-slate-950/30"
          data-testid="customer-chat-messages"
        >
          {product && (
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
              {product.image && (
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-11 h-11 rounded-lg object-cover shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Đang hỏi tư vấn sản phẩm
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {product.name}
                </div>
                <div className="text-xs font-black text-orange-600 dark:text-orange-400">
                  {formatCurrency(product.price)}
                </div>
              </div>
            </div>
          )}

          {threadMessages.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500 dark:text-slate-400">
              Hãy nhắn tin cho Shop để được tư vấn kích thước, thành phần dị ứng hoặc cách đổi hạt cho bé cưng nhé!
            </div>
          ) : (
            threadMessages.map((m) => {
              const isCustomer = m.senderRole === 'CUSTOMER';
              const isAutoReply = m.senderRole === 'AUTO_REPLY';
              const isBroadcast = m.senderRole === 'BROADCAST';

              return (
                <div
                  key={m.id}
                  data-testid={
                    isAutoReply
                      ? 'chat-msg-autoreply'
                      : isBroadcast
                      ? 'chat-msg-broadcast'
                      : `chat-msg-${m.id}`
                  }
                  className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    {isAutoReply && <Sparkles className="w-3 h-3 text-indigo-500" />}
                    {isBroadcast && <Megaphone className="w-3 h-3 text-violet-500" />}
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {isAutoReply
                        ? `${m.senderName} • Trả lời tự động`
                        : isBroadcast
                        ? `${m.senderName} • Ưu đãi CRM Broadcast`
                        : m.senderName}
                    </span>
                    <span className="text-[10px] text-slate-400">{m.createdAt}</span>
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs space-y-2 shadow-xs ${
                      isCustomer
                        ? 'bg-orange-500 text-white rounded-br-sm'
                        : isAutoReply
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-950 dark:text-indigo-100 border border-indigo-200 dark:border-indigo-800 rounded-bl-sm'
                        : isBroadcast
                        ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-950 dark:text-violet-100 border border-violet-200 dark:border-violet-800 rounded-bl-sm'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                    }`}
                  >
                    {m.textSanitized && (
                      <p className="whitespace-pre-wrap break-words leading-relaxed">
                        {m.textSanitized}
                      </p>
                    )}

                    {m.wasFiltered && (
                      <div
                        className={`flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg ${
                          isCustomer
                            ? 'bg-black/20 text-amber-100'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>Đã ẩn thông tin liên hệ / link ngoài để bảo vệ giao dịch.</span>
                      </div>
                    )}

                    {/* Attached Product Suggestion Card */}
                    {m.productCard && (
                      <Link
                        to={`/product/${m.productCard.id}`}
                        onClick={onClose}
                        data-testid={`chat-product-card-${m.productCard.id}`}
                        className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-400 transition-colors text-slate-900 dark:text-white"
                      >
                        {m.productCard.image ? (
                          <img
                            src={m.productCard.image}
                            alt={m.productCard.name}
                            className="w-11 h-11 rounded-lg object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                            <ShoppingBag className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase">
                            Sản phẩm Shop gợi ý
                          </div>
                          <div className="text-xs font-extrabold truncate">
                            {m.productCard.name}
                          </div>
                          <div className="text-xs font-black text-rose-600 dark:text-rose-400">
                            {formatCurrency(m.productCard.price)}
                          </div>
                        </div>
                      </Link>
                    )}

                    {/* Attached Image */}
                    {m.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewLightbox(m.imageUrl)}
                        className="block rounded-xl overflow-hidden border border-black/10 cursor-zoom-in"
                      >
                        <img
                          src={m.imageUrl}
                          alt="Ảnh đính kèm trong chat"
                          data-testid={`customer-chat-msg-img-${m.id}`}
                          className="max-h-52 w-auto max-w-full rounded-xl object-cover"
                        />
                      </button>
                    )}

                    {/* Attached Voucher Card */}
                    {m.voucherCard && (
                      <div
                        data-testid={`chat-voucher-card-${m.voucherCard.code}`}
                        className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                            <Tag className="w-3 h-3" />
                            <span>Mã giảm giá từ Shop</span>
                          </div>
                          <div className="text-xs font-black tracking-wide">
                            {m.voucherCard.code}
                          </div>
                          <div className="text-[11px] opacity-85 truncate">
                            {m.voucherCard.title}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyVoucher(m.voucherCard.code)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          {copiedCode === m.voucherCard.code ? (
                            <>
                              <Check className="w-3 h-3" /> Đã chép
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Sao chép
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Error notice */}
        {errorMsg && (
          <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-bold border-t border-rose-200 dark:border-rose-800">
            {errorMsg}
          </div>
        )}

        {/* Pending Image Preview */}
        {pendingImage && (
          <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2.5 shrink-0">
            <div className="relative">
              <img
                src={pendingImage}
                alt="Xem trước ảnh gửi"
                data-testid="customer-chat-img-preview"
                className="w-14 h-14 rounded-xl object-cover border border-orange-300"
              />
              <button
                type="button"
                onClick={() => setPendingImage('')}
                aria-label="Xóa ảnh đã chọn"
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shadow cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-300">
              Ảnh đã sẵn sàng gửi (bạn có thể thêm ghi chú hoặc bấm Gửi ngay)
            </span>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2 shrink-0"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            data-testid="customer-chat-image-input"
            onChange={handleSelectImage}
            className="hidden"
          />
          <button
            type="button"
            data-testid="customer-chat-image-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Gửi ảnh"
            aria-label="Chọn ảnh để gửi"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-orange-50 hover:border-orange-300 text-slate-600 dark:text-slate-300 hover:text-orange-600 transition-colors cursor-pointer shrink-0"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
          <input
            type="text"
            data-testid="customer-chat-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Nhập câu hỏi về kích thước, dị ứng, cách đổi hạt..."
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <button
            type="submit"
            data-testid="customer-chat-send-btn"
            disabled={sending || (!inputText.trim() && !pendingImage)}
            className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>Gửi</span>
          </button>
        </form>
      </div>

      {/* Fullscreen Image Lightbox */}
      {previewLightbox && (
        <div
          onClick={() => setPreviewLightbox('')}
          className="fixed inset-0 z-[9995] bg-black/85 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={previewLightbox}
            alt="Ảnh phóng to"
            className="max-h-[90dvh] max-w-[92vw] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(drawerContent, document.body);
  }
  return drawerContent;
};

export default CustomerChatDrawer;
