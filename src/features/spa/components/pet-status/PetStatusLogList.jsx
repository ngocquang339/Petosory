import React from 'react';
import { Clock, PawPrint, Trash2 } from 'lucide-react';
import { formatBookingCode } from '@/shared/utils/helpers';
import { MOOD_OPTIONS, formatDateTime } from '@/features/spa/constants/petStatusConstants';

export const PetStatusLogList = ({
  activePetName,
  visibleLogs,
  recentBookings,
  filterByPet,
  setFilterByPet,
  onDeleteLog,
}) => (
  <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-orange-500" />
          <span>Nhật ký tình trạng Boss gần đây</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Theo dõi sự thay đổi sức khỏe và tâm trạng của thú cưng theo từng ngày.
        </p>
      </div>

      <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
        <button
          type="button"
          onClick={() => setFilterByPet(false)}
          className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
            !filterByPet
              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          Tất cả thú cưng
        </button>
        <button
          type="button"
          onClick={() => setFilterByPet(true)}
          className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
            filterByPet
              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          Chỉ bé {activePetName}
        </button>
      </div>
    </div>

    {visibleLogs.length === 0 ? (
      <div className="text-center py-10 text-slate-400 text-xs space-y-2">
        <PawPrint className="w-8 h-8 mx-auto opacity-40" />
        <p>Chưa có nhật ký cập nhật nào cho bé {activePetName}. Hãy lưu cập nhật đầu tiên ở phía trên!</p>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleLogs.map((log) => {
          const moodMeta = MOOD_OPTIONS.find((m) => m.id === log.mood) || MOOD_OPTIONS[0];
          const MoodIcon = moodMeta.icon;

          return (
            <article
              key={log.id}
              className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Bé {log.petName}
                    </span>
                    {log.bookingId && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        Ca {formatBookingCode(log.bookingId, recentBookings)} • Đã báo Spa
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${moodMeta.badgeClass}`}
                    >
                      <MoodIcon className="w-3 h-3" />
                      <span>{moodMeta.label}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteLog(log.id)}
                    title="Xóa bản ghi này"
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {log.note && (
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    “{log.note}”
                  </p>
                )}

                {log.tags && log.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {log.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-3">
                  <span>Năng lượng: <strong className="text-slate-800 dark:text-slate-200">{log.energyLevel || 4}/5</strong></span>
                  <span>Thèm ăn: <strong className="text-slate-800 dark:text-slate-200">{log.appetiteLevel || 4}/5</strong></span>
                </div>
                <span>{formatDateTime(log.createdAt)}</span>
              </div>
            </article>
          );
        })}
      </div>
    )}
  </section>
);

export default PetStatusLogList;
