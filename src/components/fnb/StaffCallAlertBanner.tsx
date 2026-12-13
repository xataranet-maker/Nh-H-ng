import React from 'react';
import { BellRing, CheckCircle2, UserCheck, Volume2, VolumeX } from 'lucide-react';
import { FnbStaffCallRecord } from '../../types';
import { useStaffCallAudioAlert } from '../../lib/staffCallAlert';

interface StaffCallAlertBannerProps {
  staffCalls: FnbStaffCallRecord[];
  contextLabel?: string;
  onResolveCall?: (callId: string, nextStatus: 'ACKNOWLEDGED' | 'DONE') => void;
}

export const StaffCallAlertBanner: React.FC<StaffCallAlertBannerProps> = ({
  staffCalls,
  contextLabel = 'TRANG CHỦ & BẾP',
  onResolveCall,
}) => {
  const {
    pendingCalls,
    unacknowledgedCount,
    isSpeaking,
    audioNeedsInteraction,
    isCallAcknowledged,
    confirmAndMuteAll,
    confirmAndMuteCall,
    replayAnnouncement,
  } = useStaffCallAudioAlert(staffCalls, true);

  if (pendingCalls.length === 0) return null;

  return (
    <div
      className={`rounded-2xl bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-600 p-1 shadow-2xl ${
        unacknowledgedCount > 0 ? 'animate-pulse' : ''
      }`}
    >
      <div className="bg-slate-50 dark:bg-slate-950 rounded-[15px] p-3.5 sm:p-4 text-slate-900 dark:text-slate-100 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap border-b border-cyan-500/30 pb-2">
          <div className="flex items-center gap-2">
            <div
              className={`w-3 h-3 rounded-full shrink-0 ${
                unacknowledgedCount > 0 ? 'bg-cyan-400 animate-ping' : 'bg-emerald-400'
              }`}
            />
            <h3 className="text-xs sm:text-sm font-extrabold text-sky-700 dark:text-cyan-300 uppercase tracking-wider flex items-center gap-2">
              <BellRing className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
              <span>
                CÓ {pendingCalls.length} BÀN ĐANG GỌI PHỤC VỤ ({contextLabel})
              </span>
            </h3>
          </div>

          <div className="flex items-center justify-center gap-2 flex-wrap">
            {unacknowledgedCount > 0 ? (
              <button
                type="button"
                onClick={confirmAndMuteAll}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-950/50 cursor-pointer whitespace-nowrap active:scale-95 transition-all"
              >
                <VolumeX className="w-4 h-4 shrink-0" />
                <span>Xác nhận &amp; Tắt âm thanh</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2.5 py-1 rounded-full border border-emerald-500/35">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã xác nhận tắt âm thanh</span>
              </span>
            )}

            <button
              type="button"
              onClick={replayAnnouncement}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                isSpeaking
                  ? 'bg-cyan-500/20 border-cyan-400 text-sky-800 dark:text-cyan-200'
                  : 'bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-700 text-sky-800 dark:text-cyan-200'
              }`}
              title="Phát lại giọng đọc tên nhân viên và tên bàn đang gọi"
            >
              <Volume2 className={`w-3.5 h-3.5 ${isSpeaking ? 'animate-bounce text-sky-700 dark:text-cyan-300' : ''}`} />
              <span>
                {audioNeedsInteraction
                  ? 'Nhấn để bật loa gọi phục vụ'
                  : isSpeaking
                  ? 'Đang đọc tên NV & bàn...'
                  : 'Đọc lại lời gọi'}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {pendingCalls.map((call) => {
            const isAck = isCallAcknowledged(call.id);
            return (
              <div
                key={call.id}
                className={`p-3 rounded-xl bg-white dark:bg-slate-900 border-2 shadow-lg space-y-2.5 text-xs flex flex-col justify-between ${
                  isAck ? 'border-slate-300 dark:border-slate-700' : 'border-cyan-400/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="px-2.5 py-0.5 rounded bg-cyan-400 text-slate-950 font-black text-xs inline-block">
                      {call.tableName}
                    </span>
                    <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300 mt-1">
                      {call.callNumber} · {call.createdAt}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-700 dark:text-amber-300 text-[10px] font-bold shrink-0">
                    Đang gọi phục vụ
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex items-center gap-1.5 text-sky-700 dark:text-cyan-300 font-bold">
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {call.assignedStaffName
                        ? `NV phụ trách: ${call.assignedStaffName}${
                            call.assignedStaffId ? ` (${call.assignedStaffId})` : ''
                          }`
                        : 'Chưa phân công NV (Nhân viên trực hỗ trợ)'}
                    </span>
                  </div>
                  {call.customerName && (
                    <div className="text-[11px] text-slate-700 dark:text-slate-300">
                      Khách: <strong className="text-slate-900 dark:text-white">{call.customerName}</strong>
                    </div>
                  )}
                  {call.note && (
                    <div className="text-[11px] text-amber-700 dark:text-amber-300 italic">
                      Yêu cầu: {call.note}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center gap-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
                  {onResolveCall && (
                    <button
                      type="button"
                      onClick={() => {
                        confirmAndMuteCall(call.id);
                        onResolveCall(call.id, 'DONE');
                      }}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shadow"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Đã tiếp nhận ra bàn</span>
                    </button>
                  )}
                  {!isAck && (
                    <button
                      type="button"
                      onClick={() => confirmAndMuteCall(call.id)}
                      className="py-1.5 px-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/50 text-sky-800 dark:text-cyan-200 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      title="Xác nhận đã nghe gọi bàn này và tắt chuông"
                    >
                      <VolumeX className="w-3.5 h-3.5 shrink-0" />
                      <span>Tắt âm</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
