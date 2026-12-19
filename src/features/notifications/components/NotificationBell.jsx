import React, { useEffect, useState, useCallback } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { notificationService } from '@/features/notifications/services/notificationService';
import { useAuth } from '@/features/auth/hooks/useAuth';

export const NotificationBell = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) return;
    const [list, count] = await Promise.all([
      notificationService.list(),
      notificationService.getUnreadCount(),
    ]);
    setItems(list);
    setUnread(count);
  }, [isAuthenticated]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => clearInterval(timer);
  }, [refresh]);

  if (!isAuthenticated) return null;

  const handleOpenItem = async (item) => {
    if (!item.isRead) {
      await notificationService.markRead(item.id);
      await refresh();
    }
    setOpen(false);
    if (item.actionUrl) navigate(item.actionUrl);
  };

  const handleMarkAll = async () => {
    await notificationService.markAllRead();
    await refresh();
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    await notificationService.remove(id);
    await refresh();
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label="Thông báo"
        className="relative w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-orange-400 hover:text-orange-600 transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-[1200] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-900 dark:text-white">
              Thông báo ({unread} chưa đọc)
            </span>
            {items.length > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                className="text-[11px] font-semibold text-orange-600 hover:text-orange-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Đọc tất cả
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {items.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">Chưa có thông báo nào.</p>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleOpenItem(n)}
                  className={`p-3.5 flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                    n.isRead
                      ? 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      : 'bg-orange-50/60 dark:bg-orange-500/10 hover:bg-orange-50'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {n.title}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                      {n.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, n.id)}
                    aria-label="Xóa thông báo"
                    className="p-1 text-slate-400 hover:text-rose-500 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
