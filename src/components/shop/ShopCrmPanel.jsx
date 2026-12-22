import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Bot,
  Star,
  HelpCircle,
  Users,
  Send,
  Tag,
  Package,
  Flag,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Plus,
  Trash2,
  Save,
  Megaphone,
  PawPrint,
  ImagePlus,
  X,
} from 'lucide-react';
import {
  crmService,
  compressChatImageFile,
  CRM_SEGMENTS,
  REVIEW_REPORT_REASONS,
} from '../../services/crmService';
import { spaPetCrmService } from '../../services/spaPetCrmService';
import { formatCurrency } from '../../utils/helpers';
import Button from '../common/Button';

export const ShopCrmPanel = ({
  products = [],
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
}) => {
  const [subTab, setSubTab] = useState('chat'); // 'chat' | 'automation' | 'reviews_qa' | 'broadcast'
  const [crmState, setCrmState] = useState(() => crmService.getStateSync());
  const [sharedPassports, setSharedPassports] = useState([]);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  // 1. Live Chat state (null until Shop Owner explicitly opens a customer thread to read it)
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [chatInput, setChatInput] = useState('');
  const [pendingChatImage, setPendingChatImage] = useState('');
  const [previewLightbox, setPreviewLightbox] = useState('');
  const [attachProductId, setAttachProductId] = useState('');
  const [attachVoucherCode, setAttachVoucherCode] = useState('');
  const chatFileInputRef = useRef(null);

  // 2. Auto-reply & FAQ settings
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  // 3. Reviews & Q&A drafts
  const [replyDrafts, setReplyDrafts] = useState({});
  const [reportReasons, setReportReasons] = useState({});
  const [qaDrafts, setQaDrafts] = useState({});

  // 4. CRM Segments & Broadcast
  const [selectedSegment, setSelectedSegment] = useState('REORDER_DUE');
  const [bcForm, setBcForm] = useState({
    segmentId: 'REORDER_DUE',
    title: '',
    message: '',
    voucherCode: 'FOLLOWFLAG30',
  });

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const refreshCrm = useCallback(async () => {
    const [data, petCrmData] = await Promise.all([
      crmService.getState(),
      spaPetCrmService.getState().catch(() => null),
    ]);
    if (petCrmData?.passports) setSharedPassports(petCrmData.passports);
    if (data) {
      setCrmState(data);
      const mySet = (data.chatSettings || []).find((s) => s.shopId === shopId) || data.chatSettings?.[0];
      if (mySet) setSettingsDraft((prev) => prev || mySet);
    }
  }, [shopId]);

  useEffect(() => {
    refreshCrm();
    const unsubscribeCrm = crmService.subscribeToCrmEvents(() => {
      refreshCrm();
    });
    return () => {
      if (unsubscribeCrm) unsubscribeCrm();
    };
  }, [refreshCrm]);

  const cfg = crmState?.config || {};
  const threads = useMemo(
    () => (crmState?.threads || []).filter((t) => t.shopId === shopId),
    [crmState, shopId]
  );
  const activeThread = useMemo(
    () => (activeThreadId ? threads.find((t) => t.id === activeThreadId) || null : null),
    [threads, activeThreadId]
  );
  const handleSelectThread = useCallback(async (thr) => {
    if (!thr) return;
    setActiveThreadId(thr.id);
    if ((Number(thr.unreadByShop) || 0) > 0) {
      // Optimistically clear this customer's unread count immediately
      setCrmState((prev) =>
        prev
          ? {
              ...prev,
              threads: (prev.threads || []).map((t) =>
                t.id === thr.id ? { ...t, unreadByShop: 0 } : t
              ),
            }
          : prev
      );
      try {
        await crmService.markThreadRead(thr.id);
      } catch {
        // ignore
      }
    }
  }, []);
  const activeMessages = useMemo(
    () => (crmState?.messages || []).filter((m) => m.threadId === activeThread?.id),
    [crmState, activeThread]
  );

  const shopReviews = useMemo(
    () => (crmState?.reviews || []).filter((r) => r.shopId === shopId),
    [crmState, shopId]
  );
  const shopQas = useMemo(
    () => (crmState?.qas || []).filter((q) => q.shopId === shopId),
    [crmState, shopId]
  );
  const shopCustomers = useMemo(
    () => (crmState?.customers || []).filter((c) => c.shopId === shopId),
    [crmState, shopId]
  );
  const filteredCustomers = useMemo(
    () =>
      shopCustomers.filter(
        (c) => selectedSegment === 'ALL_BUYERS' || (c.segments || []).includes(selectedSegment)
      ),
    [shopCustomers, selectedSegment]
  );
  const shopBroadcasts = useMemo(
    () => (crmState?.broadcasts || []).filter((b) => b.shopId === shopId),
    [crmState, shopId]
  );
  const weeklyUsed = Number(crmState?.weeklyBroadcastCountByShop?.[shopId]) || 0;
  const weeklyLimit = Number(cfg.maxBroadcastsPerWeek) || 2;

  const productOptions = products.length > 0
    ? products
    : [
        { id: 'prod-1', name: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con', price: 385000 },
        { id: 'prod-3', name: 'Pate Whiskas vị cá ngừ cho mèo trưởng thành 80g', price: 45000 },
        { id: 'prod-7', name: 'Cát vệ sinh đậu nành Cature Tofu hút mùi siêu nhanh 6L', price: 135000 },
      ];

  const handleSelectShopChatImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressChatImageFile(file);
      setPendingChatImage(compressed);
    } catch (err) {
      showToast(err?.message || 'Không thể tải ảnh lên', 'error');
    }
  };

  const handleSendShopMessage = async (e) => {
    e.preventDefault();
    if (!activeThread) return;
    if (!chatInput.trim() && !pendingChatImage && !attachProductId && !attachVoucherCode) return;
    setBusy(true);
    try {
      const prodObj = attachProductId ? productOptions.find((p) => p.id === attachProductId) : null;
      const voucherCard = attachVoucherCode
        ? {
            code: attachVoucherCode,
            title: attachVoucherCode === 'FOLLOWFLAG30' ? 'Giảm 30.000₫ cho khách theo dõi Shop' : 'Mã ưu đãi riêng từ Shop',
            discountValue: 30000,
          }
        : null;

      const res = await crmService.sendChatMessage({
        threadId: activeThread.id,
        shopId,
        shopName,
        customerEmail: activeThread.customerEmail,
        customerName: activeThread.customerName,
        text: chatInput,
        imageUrl: pendingChatImage || null,
        productCard: prodObj ? { id: prodObj.id, name: prodObj.name, price: prodObj.price, image: prodObj.image || '' } : null,
        voucherCard,
      });
      setChatInput('');
      setPendingChatImage('');
      setAttachProductId('');
      setAttachVoucherCode('');
      await refreshCrm();
      if (res.wasFiltered) {
        showToast(
          'Cảnh báo bảo mật sàn: Tin nhắn chứa SĐT/STK/Liên kết ngoài đã bị hệ thống Admin tự động che ẩn và lưu bản gốc vào kho kiểm tra!',
          'error'
        );
      }
    } catch (err) {
      showToast(err.message || 'Không thể gửi tin nhắn', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveChatSettings = async (e) => {
    e.preventDefault();
    if (!settingsDraft) return;
    setBusy(true);
    try {
      const saved = await crmService.saveChatSettings(shopId, settingsDraft);
      setSettingsDraft(saved);
      await refreshCrm();
      showToast('Đã lưu cài đặt Trả lời tự động ngoài giờ & Bộ FAQ của Shop!');
    } catch (err) {
      showToast(err.message || 'Không thể lưu cài đặt Auto-reply & FAQ', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddFaq = () => {
    if (!newFaqQ.trim() || !newFaqA.trim()) return;
    setSettingsDraft((prev) => ({
      ...(prev || {}),
      faqItems: [
        ...(prev?.faqItems || []),
        { id: `faq-${Date.now()}`, question: newFaqQ.trim(), answer: newFaqA.trim() },
      ],
    }));
    setNewFaqQ('');
    setNewFaqA('');
  };

  const handleReplyReview = async (revId) => {
    const text = (replyDrafts[revId] || '').trim();
    if (!text) return;
    setBusy(true);
    try {
      await crmService.replyToReview(revId, text);
      setReplyDrafts((prev) => ({ ...prev, [revId]: '' }));
      await refreshCrm();
      showToast('Đã đăng phản hồi công khai dưới đánh giá của khách hàng!');
    } catch (err) {
      showToast(err.message || 'Không thể phản hồi đánh giá', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReportReview = async (revId) => {
    setBusy(true);
    try {
      const reason = reportReasons[revId] || REVIEW_REPORT_REASONS[0];
      await crmService.reportReview(revId, reason);
      await refreshCrm();
      showToast('Đã gửi báo cáo đánh giá vi phạm lên Admin kiểm duyệt!');
    } catch (err) {
      showToast(err.message || 'Không thể báo cáo đánh giá', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAnswerQa = async (qaId) => {
    const ans = (qaDrafts[qaId] || '').trim();
    if (!ans) return;
    setBusy(true);
    try {
      await crmService.answerProductQuestion(qaId, ans);
      setQaDrafts((prev) => ({ ...prev, [qaId]: '' }));
      await refreshCrm();
      showToast('Đã trả lời câu hỏi công khai dưới trang sản phẩm!');
    } catch (err) {
      showToast(err.message || 'Không thể trả lời câu hỏi', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await crmService.sendBroadcast({
        shopId,
        segmentId: bcForm.segmentId,
        title: bcForm.title,
        message: bcForm.message,
        voucherCard: bcForm.voucherCode
          ? { code: bcForm.voucherCode, title: 'Ưu đãi dành riêng nhóm khách hàng thân thiết', discountValue: 30000 }
          : null,
      });
      setBcForm((prev) => ({ ...prev, title: '', message: '' }));
      await refreshCrm();
      showToast(
        `Đã gửi Chat Broadcast tới ${res.broadcast.recipientCount} khách hàng thuộc nhóm "${res.broadcast.segmentLabel}" (${res.usedThisWeek}/${res.maxPerWeek} tin tuần này)!`
      );
    } catch (err) {
      showToast(err.message || 'Không thể gửi Chat Broadcast', 'error');
    } finally {
      setBusy(false);
    }
  };

  const unansweredQaCount = shopQas.filter((q) => q.status === 'UNANSWERED').length;

  return (
    <div className="space-y-5 animate-fade-in" data-testid="shop-crm-panel">
      {/* Sub-tabs */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center gap-1.5">
        {[
          { id: 'chat', label: '1. Live Chat Khách hàng', icon: MessageSquare, badge: threads.reduce((s, t) => s + (t.unreadByShop || 0), 0) },
          { id: 'automation', label: '2. Auto-reply & Bộ FAQ', icon: Bot, badge: settingsDraft?.faqItems?.length || 0 },
          { id: 'reviews_qa', label: '3. Đánh giá & Hỏi đáp (Q&A)', icon: Star, badge: unansweredQaCount },
          { id: 'broadcast', label: '4. CRM Tệp Khách & Broadcast', icon: Users, badge: shopCustomers.length },
          { id: 'pet_passports', label: '5. Hộ chiếu Pet chia sẻ (Tư vấn hạt)', icon: PawPrint, badge: sharedPassports.length },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`shop-crm-sub-${t.id}`}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                    active ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          data-testid="shop-crm-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* ==================== TAB 1: REAL-TIME LIVE CHAT ==================== */}
      {subTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs" data-testid="shop-crm-chat-panel">
          {/* Threads List */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2.5">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Hội thoại tư vấn ({threads.length})
            </h3>
            {threads.map((thr) => {
              const selected = thr.id === activeThread?.id;
              return (
                <button
                  key={thr.id}
                  type="button"
                  data-testid={`shop-crm-thread-btn-${thr.id}`}
                  onClick={() => handleSelectThread(thr)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1 ${
                    selected
                      ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-400'
                      : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-slate-900 dark:text-white">{thr.customerName}</strong>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(Number(thr.unreadByShop) || 0) > 0 && (
                        <span
                          data-testid={`shop-crm-thread-unread-${thr.id}`}
                          className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black leading-none"
                        >
                          {thr.unreadByShop}
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400">{thr.updatedAt}</span>
                    </div>
                  </div>
                  {thr.productContextName && (
                    <p className="text-[10.5px] text-orange-600 font-semibold truncate">
                      Hỏi SP: {thr.productContextName}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500 line-clamp-1">{thr.lastMessage}</p>
                </button>
              );
            })}
          </div>

          {/* Active Chat Stream + Composer */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/50">
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  {activeThread ? activeThread.customerName : 'Chọn hội thoại'}
                </h4>
                <p className="text-[11px] text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Bộ lọc chống lách sàn Admin đang bật (tự che SĐT / STK ngân hàng / Link ngoài &amp; lưu lịch sử tranh chấp)
                </p>
              </div>
            </div>

            <div className="p-4 space-y-3 max-h-96 overflow-y-auto" data-testid="shop-chat-messages-box">
              {!activeThread ? (
                <div className="py-14 text-center text-slate-400 space-y-1">
                  <MessageSquare className="w-8 h-8 mx-auto opacity-40" />
                  <p className="text-xs font-bold text-slate-500">
                    Chọn một hội thoại khách hàng bên trái để xem tin nhắn và tư vấn
                  </p>
                </div>
              ) : (
                activeMessages.map((m) => {
                const isShop = m.senderRole === 'SHOP_OWNER' || m.senderRole === 'AUTO_REPLY' || m.senderRole === 'BROADCAST';
                return (
                  <div key={m.id} className={`flex flex-col ${isShop ? 'items-end' : 'items-start'}`}>
                    <span className="text-[10px] text-slate-400 mb-0.5">
                      {m.senderName} • {m.createdAt}
                    </span>
                    <div
                      className={`max-w-[82%] p-3 rounded-2xl space-y-2 ${
                        isShop
                          ? 'bg-orange-500 text-white rounded-tr-sm'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-tl-sm'
                      }`}
                    >
                      {m.textSanitized && (
                        <p className="leading-relaxed whitespace-pre-wrap">{m.textSanitized}</p>
                      )}
                      {m.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewLightbox(m.imageUrl)}
                          className="block rounded-xl overflow-hidden border border-black/10 cursor-zoom-in"
                        >
                          <img
                            src={m.imageUrl}
                            alt="Ảnh đính kèm trong chat"
                            data-testid={`shop-chat-msg-img-${m.id}`}
                            className="max-h-52 w-auto max-w-full rounded-xl object-cover"
                          />
                        </button>
                      )}
                      {m.wasFiltered && (
                        <p className="text-[10px] font-black bg-black/20 px-2 py-0.5 rounded inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> Đã che nội dung nhạy cảm ({(m.blockedTypes || []).join(', ')})
                        </p>
                      )}
                      {m.productCard && (
                        <div className="p-2.5 rounded-xl bg-white text-slate-900 border border-orange-200 flex items-center gap-2.5">
                          <Package className="w-5 h-5 text-orange-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-black text-[11px] truncate">{m.productCard.name}</p>
                            <p className="text-orange-600 font-black">{formatCurrency(m.productCard.price)}</p>
                          </div>
                        </div>
                      )}
                      {m.voucherCard && (
                        <div className="p-2.5 rounded-xl bg-amber-50 text-amber-950 border border-amber-300 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Tag className="w-4 h-4 text-amber-600 shrink-0" />
                            <div>
                              <p className="font-mono font-black text-xs">{m.voucherCard.code}</p>
                              <p className="text-[10.5px]">{m.voucherCard.title}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
              )}
            </div>

            <form onSubmit={handleSendShopMessage} className="p-3.5 border-t border-slate-100 dark:border-slate-700 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <select
                  data-testid="shop-chat-attach-product"
                  value={attachProductId}
                  onChange={(e) => setAttachProductId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-bold"
                >
                  <option value="">+ Đính kèm Thẻ Sản phẩm</option>
                  {productOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name.slice(0, 38)} ({formatCurrency(p.price)})
                    </option>
                  ))}
                </select>
                <select
                  data-testid="shop-chat-attach-voucher"
                  value={attachVoucherCode}
                  onChange={(e) => setAttachVoucherCode(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-bold"
                >
                  <option value="">+ Gửi nhanh Mã giảm giá</option>
                  <option value="FOLLOWFLAG30">FOLLOWFLAG30 (-30.000₫)</option>
                  <option value="VIPPET50">VIPPET50 (-50.000₫)</option>
                </select>
              </div>
              {pendingChatImage && (
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div className="relative">
                    <img
                      src={pendingChatImage}
                      alt="Xem trước ảnh gửi"
                      data-testid="shop-chat-img-preview"
                      className="w-14 h-14 rounded-lg object-cover border border-orange-300"
                    />
                    <button
                      type="button"
                      onClick={() => setPendingChatImage('')}
                      aria-label="Xóa ảnh đã chọn"
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shadow cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-300">
                    Ảnh đính kèm sẵn sàng gửi cho khách hàng
                  </span>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  ref={chatFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  data-testid="shop-chat-image-input"
                  onChange={handleSelectShopChatImage}
                  className="hidden"
                />
                <button
                  type="button"
                  data-testid="shop-chat-image-btn"
                  disabled={!activeThread}
                  onClick={() => chatFileInputRef.current?.click()}
                  title="Gửi ảnh cho khách hàng"
                  aria-label="Chọn ảnh để gửi"
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-orange-50 hover:border-orange-300 text-slate-600 dark:text-slate-300 hover:text-orange-600 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  data-testid="shop-chat-input"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Nhập tin nhắn tư vấn thú cưng cho khách..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <Button type="submit" variant="primary" size="sm" icon={Send} data-testid="shop-chat-send-btn" loading={busy}>
                  Gửi
                </Button>
              </div>
            </form>
          </div>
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
      )}

      {/* ==================== TAB 2: AUTO-REPLY & FAQ ==================== */}
      {subTab === 'automation' && settingsDraft && (
        <form
          onSubmit={handleSaveChatSettings}
          data-testid="shop-crm-automation-panel"
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Bot className="w-4 h-4 text-indigo-500" />
                Cài đặt Trả lời Tự động ngoài giờ &amp; Bộ Câu hỏi Thường gặp (FAQ)
              </h3>
              <p className="text-[11px] text-slate-500">
                Khách mở khung chat trên trang sản phẩm sẽ thấy ngay bộ câu hỏi nhanh FAQ và nhận tin nhắn tự động khi shop bận.
              </p>
            </div>
            <Button type="submit" variant="primary" size="sm" icon={Save} data-testid="shop-chat-settings-save-btn" loading={busy}>
              Lưu cài đặt Auto-reply &amp; FAQ
            </Button>
          </div>

          <label className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settingsDraft.autoReplyEnabled)}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, autoReplyEnabled: e.target.checked })}
              className="accent-indigo-600"
            />
            <span>Bật trả lời tự động (Auto-reply) khi khách nhắn tin lần đầu / ngoài giờ làm việc</span>
          </label>

          <textarea
            rows={2}
            data-testid="shop-autoreply-textarea"
            value={settingsDraft.offHoursMessage || ''}
            onChange={(e) => setSettingsDraft({ ...settingsDraft, offHoursMessage: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
          />

          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-700">
            <p className="font-black text-slate-800 dark:text-slate-100">
              Bộ Câu hỏi Thường gặp (FAQ — {settingsDraft.faqItems?.length || 0} mục):
            </p>
            {(settingsDraft.faqItems || []).map((faq) => (
              <div key={faq.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900 dark:text-white">❓ {faq.question}</p>
                  <p className="text-slate-600 dark:text-slate-300">💬 {faq.answer}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSettingsDraft({
                      ...settingsDraft,
                      faqItems: settingsDraft.faqItems.filter((x) => x.id !== faq.id),
                    })
                  }
                  className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-1">
              <input
                type="text"
                data-testid="shop-faq-q"
                value={newFaqQ}
                onChange={(e) => setNewFaqQ(e.target.value)}
                placeholder="Câu hỏi mới (VD: Chọn size áo cho chó Corgi 12kg?)"
                className="md:col-span-4 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="text"
                data-testid="shop-faq-a"
                value={newFaqA}
                onChange={(e) => setNewFaqA(e.target.value)}
                placeholder="Câu trả lời mẫu..."
                className="md:col-span-6 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <button
                type="button"
                data-testid="shop-faq-add-btn"
                onClick={handleAddFaq}
                className="md:col-span-2 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm FAQ
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ==================== TAB 3: REVIEWS (REPLY + REPORT) & PUBLIC Q&A ==================== */}
      {subTab === 'reviews_qa' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs" data-testid="shop-crm-reviews-qa-panel">
          {/* Reviews */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500" />
              Đánh giá Khách hàng ({shopReviews.length})
            </h3>
            <div className="space-y-3">
              {shopReviews.map((rev) => (
                <div
                  key={rev.id}
                  data-testid={`shop-review-card-${rev.id}`}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-slate-900 dark:text-white">{rev.customerName}</strong>
                      <span className="ml-2 text-amber-500 font-black">{'★'.repeat(rev.rating)}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        rev.moderationStatus === 'HIDDEN_BY_ADMIN'
                          ? 'bg-slate-400 text-white'
                          : rev.moderationStatus === 'REPORTED'
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {rev.moderationStatus === 'HIDDEN_BY_ADMIN'
                        ? 'Admin đã ẩn vi phạm'
                        : rev.moderationStatus === 'REPORTED'
                        ? 'Đã báo cáo Admin'
                        : 'Đang hiển thị'}
                    </span>
                  </div>
                  <p className="text-[11px] text-orange-600 font-semibold">{rev.productName}</p>
                  <p className="text-slate-700 dark:text-slate-200">“{rev.comment}”</p>
                  {rev.shopReply && (
                    <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-[11px]">
                      <strong>Phản hồi của Shop:</strong> {rev.shopReply}
                    </div>
                  )}

                  {rev.moderationStatus !== 'HIDDEN_BY_ADMIN' && (
                    <div className="space-y-2 pt-1">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          data-testid={`shop-rev-reply-input-${rev.id}`}
                          value={replyDrafts[rev.id] || ''}
                          onChange={(e) => setReplyDrafts({ ...replyDrafts, [rev.id]: e.target.value })}
                          placeholder="Viết phản hồi công khai..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          data-testid={`shop-rev-reply-btn-${rev.id}`}
                          onClick={() => handleReplyReview(rev.id)}
                          className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold cursor-pointer"
                        >
                          Phản hồi
                        </button>
                      </div>
                      {rev.moderationStatus === 'VISIBLE' && (
                        <div className="flex gap-1.5">
                          <select
                            value={reportReasons[rev.id] || REVIEW_REPORT_REASONS[0]}
                            onChange={(e) => setReportReasons({ ...reportReasons, [rev.id]: e.target.value })}
                            className="flex-1 px-2 py-1 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-800 text-[11px]"
                          >
                            {REVIEW_REPORT_REASONS.map((rr) => (
                              <option key={rr} value={rr}>
                                {rr}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            data-testid={`shop-rev-report-btn-${rev.id}`}
                            onClick={() => handleReportReview(rev.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-300 text-rose-600 font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Flag className="w-3 h-3" /> Báo cáo
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Public Q&A */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-sky-500" />
              Hỏi đáp Công khai dưới Trang Sản phẩm (Q&amp;A — {shopQas.length})
            </h3>
            <div className="space-y-3">
              {shopQas.map((qa) => (
                <div
                  key={qa.id}
                  data-testid={`shop-qa-card-${qa.id}`}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-orange-600 text-[11px]">{qa.productName}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        qa.status === 'ANSWERED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-500 text-white'
                      }`}
                    >
                      {qa.status === 'ANSWERED' ? 'Đã trả lời' : 'Chờ Shop giải đáp'}
                    </span>
                  </div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    ❓ {qa.customerName}: {qa.question}
                  </p>
                  {qa.answer ? (
                    <p className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 text-[11px]">
                      <strong>Shop trả lời:</strong> {qa.answer}
                    </p>
                  ) : (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        data-testid={`shop-qa-answer-input-${qa.id}`}
                        value={qaDrafts[qa.id] || ''}
                        onChange={(e) => setQaDrafts({ ...qaDrafts, [qa.id]: e.target.value })}
                        placeholder="Trả lời công khai để mọi khách cùng xem..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      <button
                        type="button"
                        data-testid={`shop-qa-answer-btn-${qa.id}`}
                        onClick={() => handleAnswerQa(qa.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        Trả lời
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: CRM SEGMENTS & CHAT BROADCAST ==================== */}
      {subTab === 'broadcast' && (
        <div className="space-y-4 text-xs" data-testid="shop-crm-broadcast-panel">
          <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sky-900 dark:text-sky-200 font-bold">
              <Lock className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                Bảo mật dữ liệu khách hàng (Admin): SĐT &amp; địa chỉ chi tiết của khách đã hoàn thành đơn được tự động ẩn để bảo vệ quyền riêng tư.
              </span>
            </div>
            <span
              data-testid="shop-broadcast-quota-badge"
              className={`px-3 py-1 rounded-full font-black ${
                weeklyUsed >= weeklyLimit ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
              }`}
            >
              Hạn mức Broadcast tuần: {weeklyUsed}/{weeklyLimit} tin
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Broadcast Composer */}
            <form
              onSubmit={handleSendBroadcast}
              className="lg:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-orange-500" />
                Gửi Tin nhắn Quảng bá (Chat Broadcast)
              </h3>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Nhóm tệp khách mục tiêu</label>
                <select
                  data-testid="shop-bc-segment"
                  value={bcForm.segmentId}
                  onChange={(e) => {
                    setBcForm({ ...bcForm, segmentId: e.target.value });
                    setSelectedSegment(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  {CRM_SEGMENTS.map((seg) => (
                    <option key={seg.id} value={seg.id}>
                      {seg.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                data-testid="shop-bc-title"
                value={bcForm.title}
                onChange={(e) => setBcForm({ ...bcForm, title: e.target.value })}
                placeholder="VD: Nhắc mua lại bao hạt Royal Canin mới về kho!"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <textarea
                rows={3}
                required
                data-testid="shop-bc-message"
                value={bcForm.message}
                onChange={(e) => setBcForm({ ...bcForm, message: e.target.value })}
                placeholder="Nội dung tin nhắn chăm sóc / nhắc hết chu kỳ ăn của bé..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={Send}
                data-testid="shop-bc-send-btn"
                loading={busy}
                disabled={weeklyUsed >= weeklyLimit}
                className="w-full"
              >
                {weeklyUsed >= weeklyLimit
                  ? `Đã hết hạn mức tuần (${weeklyUsed}/${weeklyLimit} tin)`
                  : `Gửi Chat Broadcast (${filteredCustomers.length} khách)`}
              </Button>
            </form>

            {/* Segmented Customers List (with Admin Masked PII) */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Tệp Khách hàng theo Phân nhóm ({filteredCustomers.length})
                </h4>
                <div className="flex flex-wrap gap-1">
                  {CRM_SEGMENTS.map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => setSelectedSegment(seg.id)}
                      className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                        selectedSegment === seg.id
                          ? 'bg-orange-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {seg.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {filteredCustomers.map((c) => (
                  <div
                    key={c.id}
                    data-testid={`shop-crm-customer-${c.id}`}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="text-slate-900 dark:text-white">{c.fullName}</strong>
                        {c.piiMasked && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[9.5px] font-black">
                            🔒 PII đã che
                          </span>
                        )}
                        {c.daysSinceLastFoodOrder >= 25 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9.5px] font-black">
                            Sắp hết hạt ({c.daysSinceLastFoodOrder} ngày)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Thú cưng: <strong>{c.petSummary}</strong> • SĐT: <span className="font-mono">{c.phone}</span>
                      </p>
                      <p className="text-[10.5px] text-slate-400">{c.address}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-black text-orange-600 tabular-nums">{formatCurrency(c.totalSpent)}</p>
                      <p className="text-[10px] text-slate-400">{c.orderCount} đơn đã hoàn tất</p>
                    </div>
                  </div>
                ))}
              </div>

              {shopBroadcasts.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-1.5">
                  <p className="font-black text-slate-700 dark:text-slate-200">Lịch sử Broadcast gần đây:</p>
                  {shopBroadcasts.map((b) => (
                    <div key={b.id} className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px]">
                      <strong>{b.title}</strong> ({b.segmentLabel} • {b.recipientCount} khách • {b.createdAt})
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 5: SHARED PET PASSPORTS (CONSENTED BY CUSTOMER) ==================== */}
      {subTab === 'pet_passports' && (
        <div
          data-testid="shop-shared-passports-panel"
          className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 space-y-4 shadow-xs text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <PawPrint className="w-4 h-4 text-orange-500" />
                Hộ chiếu Thú cưng được Khách đồng ý chia sẻ ({sharedPassports.length})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Dựa trên giống, cân nặng và dị ứng từ Hộ chiếu dùng chung để tư vấn đúng loại hạt, sữa tắm &amp; phụ kiện. Hệ thống chỉ hiển thị bé có khách bật đồng ý chia sẻ và tự che SĐT bảo mật.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10.5px] font-black inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Consent-Only &amp; PII Masked
            </span>
          </div>

          {sharedPassports.length === 0 ? (
            <p className="text-slate-400 py-8 text-center">
              Chưa có khách hàng nào bật chia sẻ Hộ chiếu thú cưng cho Shop.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sharedPassports.map((pp) => {
                const matchedProducts = products
                  .filter((p) => {
                    const txt = `${p.name || ''} ${p.category || ''} ${p.petSpecies || ''}`.toLowerCase();
                    return pp.species === 'cat'
                      ? /mèo|cat|cát/.test(txt)
                      : /chó|dog|puppy|poodle|hạt/.test(txt);
                  })
                  .slice(0, 2);
                return (
                  <div
                    key={pp.id}
                    data-testid={`shop-passport-card-${pp.id}`}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-black text-sm text-slate-900 dark:text-white">
                          {pp.species === 'cat' ? '🐱' : '🐶'} Bé {pp.petName} — {pp.breed} ({pp.weightKg} kg)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Chủ: <strong>{pp.ownerName}</strong> • SĐT:{' '}
                          <span className="font-mono">{pp.ownerPhone}</span> (🔒 Đã ẩn PII)
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 text-[10px] font-black">
                        {pp.species === 'cat' ? 'Mèo' : 'Chó'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[10.5px]">
                      {(pp.allergies || []).map((al, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-bold">
                          ⚠ {al}
                        </span>
                      ))}
                      {(pp.temperamentTraits || []).slice(0, 2).map((tr, i) => (
                        <span key={`t-${i}`} className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-bold">
                          {tr}
                        </span>
                      ))}
                    </div>

                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800/60 space-y-1">
                      <p className="text-[10.5px] font-black text-emerald-700 dark:text-emerald-300">
                        Gợi ý sản phẩm phù hợp để tư vấn cho bé {pp.petName}:
                      </p>
                      {matchedProducts.length > 0 ? (
                        matchedProducts.map((mp) => (
                          <p key={mp.id} className="text-[11px] text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                            <span className="truncate">• {mp.name}</span>
                            <strong className="text-orange-600 shrink-0">{formatCurrency(mp.price || 0)}</strong>
                          </p>
                        ))
                      ) : (
                        <p className="text-[11px] text-slate-500">
                          • Ưu tiên chọn hạt {pp.allergies?.some((a) => /ngũ cốc|grain/i.test(a)) ? 'không ngũ cốc (Grain-free)' : 'phù hợp cân nặng ' + pp.weightKg + 'kg'}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ShopCrmPanel;
