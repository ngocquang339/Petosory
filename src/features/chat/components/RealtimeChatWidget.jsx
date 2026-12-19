import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, Send, ImagePlus, X } from 'lucide-react';
import { chatService } from '@/features/chat/services/chatService';
import { useAuth } from '@/features/auth/hooks/useAuth';

export const RealtimeChatWidget = () => {
  const { user, isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const wsRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    if (!open || !isAuthenticated) return;
    let cancelled = false;

    const init = async () => {
      try {
        const s = await chatService.openSession({ sessionType: 'ADMIN', partnerName: 'Hỗ trợ Petosory' });
        if (cancelled || !s?.id) return;
        setSession(s);
        const history = await chatService.getMessages(s.id);
        if (!cancelled) setMessages(Array.isArray(history) ? history : []);

        const ws = chatService.createWebSocket(s.id);
        if (ws) {
          ws.onmessage = (event) => {
            try {
              const incoming = JSON.parse(event.data);
              setMessages((prev) =>
                prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
              );
            } catch {
              // Ignore malformed frames
            }
          };
          wsRef.current = ws;
        }
      } catch {
        // Backend offline
      }
    };

    init();
    return () => {
      cancelled = true;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [open, isAuthenticated]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  if (!isAuthenticated) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !session?.id) return;
    setSending(true);
    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ content: text.trim() }));
      } else {
        const saved = await chatService.sendMessage(session.id, { content: text.trim() });
        setMessages((prev) => [...prev, saved]);
      }
      setText('');
    } finally {
      setSending(false);
    }
  };

  const handleMediaUpload = async (file) => {
    if (!file || !session?.id) return;
    setSending(true);
    try {
      const uploaded = await chatService.uploadMedia(file);
      if (uploaded?.url) {
        const payload = {
          content: '',
          mediaUrl: uploaded.url,
          mediaType: uploaded.mediaType || 'IMAGE',
        };
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify(payload));
        } else {
          const saved = await chatService.sendMessage(session.id, payload);
          setMessages((prev) => [...prev, saved]);
        }
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-[1150]">
      {open ? (
        <div className="w-80 sm:w-96 h-[440px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-orange-500 text-white flex items-center justify-between">
            <span className="text-sm font-bold">Chat hỗ trợ Petosory</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng chat"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 p-3 overflow-y-auto space-y-2.5 bg-slate-50 dark:bg-slate-950">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-400 text-center mt-10">
                Xin chào {user?.fullName || 'bạn'}, hãy nhắn tin để được hỗ trợ!
              </p>
            ) : (
              messages.map((m, idx) => {
                const isMine = m.senderId === user?.id;
                return (
                  <div key={m.id || idx} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[78%] rounded-2xl px-3 py-2 text-xs space-y-1.5 ${
                        isMine
                          ? 'bg-orange-500 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {m.mediaUrl && m.mediaType === 'VIDEO' && (
                        <video src={m.mediaUrl} controls className="rounded-xl max-h-40 w-full" />
                      )}
                      {m.mediaUrl && m.mediaType !== 'VIDEO' && (
                        <img src={m.mediaUrl} alt="media" className="rounded-xl max-h-40 object-cover" />
                      )}
                      {m.content && <p>{m.content}</p>}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="p-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 bg-white dark:bg-slate-900"
          >
            <label
              title="Gửi ảnh hoặc video"
              className="p-2 rounded-xl text-slate-500 hover:text-orange-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              <input
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => handleMediaUpload(e.target.files?.[0])}
              />
            </label>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Nhập tin nhắn..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Gửi tin nhắn"
              className="p-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Mở chat hỗ trợ"
          className="w-12 h-12 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}
    </div>
  );
};

export default RealtimeChatWidget;
