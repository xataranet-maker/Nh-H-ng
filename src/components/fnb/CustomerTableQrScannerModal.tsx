import React, { useState, useRef, useEffect, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  RefreshCw,
  X,
  QrCode,
  CheckCircle2,
  Image as ImageIcon,
  AlertCircle,
  Utensils,
  Sparkles,
} from 'lucide-react';
import { FnbTableRecord } from '../../types';

interface CustomerTableQrScannerModalProps {
  isOpen: boolean;
  tables: FnbTableRecord[];
  currentTableId?: string;
  onClose: () => void;
  onTableSelected: (table: FnbTableRecord) => void;
}

export const CustomerTableQrScannerModal: React.FC<CustomerTableQrScannerModalProps> = ({
  isOpen,
  tables,
  currentTableId,
  onClose,
  onTableSelected,
}) => {
  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'error'>('starting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [scanSuccessTable, setScanSuccessTable] = useState<FnbTableRecord | null>(null);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'camera' | 'manual'>('camera');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const successLockedRef = useRef(false);

  // Play pleasant chime on successful scan
  const playBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(784, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } catch {
      // AudioContext not allowed or not supported
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(100);
      }
    } catch {
      // ignore
    }
  };

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => track.stop());
      } catch {
        // ignore
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const resolveTableFromPayload = useCallback(
    (rawText: string): FnbTableRecord | null => {
      const text = rawText.trim();
      if (!text) return null;

      // 1. Try URL parameter `table`
      try {
        if (text.includes('?') || text.startsWith('http://') || text.startsWith('https://')) {
          const parsedUrl = new URL(text, window.location.origin);
          const tableParam = parsedUrl.searchParams.get('table');
          if (tableParam) {
            const found = tables.find(
              (t) =>
                t.id.toLowerCase() === tableParam.trim().toLowerCase() ||
                t.name.toLowerCase() === tableParam.trim().toLowerCase()
            );
            if (found) return found;
          }
        }
      } catch {
        // not a valid URL
      }

      // 2. Try regex like table=B01 or table:B01
      const tableMatch = text.match(/(?:table[=:]\s*|\/table\/)([a-zA-Z0-9_\-]+)/i);
      if (tableMatch && tableMatch[1]) {
        const found = tables.find(
          (t) =>
            t.id.toLowerCase() === tableMatch[1].toLowerCase() ||
            t.name.toLowerCase() === tableMatch[1].toLowerCase()
        );
        if (found) return found;
      }

      // 3. Try exact ID or exact Name match
      const exactMatch = tables.find(
        (t) =>
          t.id.toLowerCase() === text.toLowerCase() ||
          t.name.toLowerCase() === text.toLowerCase()
      );
      if (exactMatch) return exactMatch;

      // 4. Try fuzzy match (e.g. contains B01 or Bàn 01)
      const cleanText = text.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      const fuzzyMatch = tables.find((t) => {
        const cleanId = t.id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const cleanName = t.name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        return (
          cleanText === cleanId ||
          cleanText === cleanName ||
          cleanText.includes(cleanId) ||
          cleanText.includes(cleanName)
        );
      });

      return fuzzyMatch || null;
    },
    [tables]
  );

  const handleRecognizedTable = useCallback(
    (table: FnbTableRecord) => {
      if (successLockedRef.current) return;
      successLockedRef.current = true;
      setScanSuccessTable(table);
      playBeep();
      stopCameraStream();

      // Automatically persist to localStorage and notify parent
      try {
        localStorage.setItem('customer_saved_table_id', table.id);
      } catch {
        // ignore
      }

      window.setTimeout(() => {
        onTableSelected(table);
        onClose();
      }, 700);
    },
    [onTableSelected, onClose, stopCameraStream]
  );

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCameraStream();
      setCameraState('starting');
      setCameraError(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraState('error');
        setCameraError(
          'Trình duyệt chưa hỗ trợ camera trực tiếp. Vui lòng cấp quyền hoặc tải ảnh mã QR bên dưới.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play();
        }
        setCameraState('active');
      } catch (err: any) {
        stopCameraStream();
        setCameraState('error');
        const errName = err?.name || '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setCameraError(
            'Quyền truy cập Camera đã bị từ chối. Vui lòng cho phép quyền Camera trên trình duyệt hoặc chọn bàn trực tiếp.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraError('Không tìm thấy camera trên thiết bị này. Vui lòng chọn bàn từ danh sách.');
        } else {
          setCameraError(
            'Không thể khởi động camera. Vui lòng thử lại hoặc chọn bàn từ danh sách bên dưới.'
          );
        }
      }
    },
    [stopCameraStream]
  );

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      successLockedRef.current = false;
      setScanSuccessTable(null);
      setScanMessage(null);
      return;
    }

    successLockedRef.current = false;
    setScanSuccessTable(null);
    setScanMessage(null);
    setActiveTab('camera');
    startCamera(facingMode);

    return () => {
      stopCameraStream();
    };
  }, [isOpen, facingMode, startCamera, stopCameraStream]);

  // Continuously scan video frames using jsQR
  useEffect(() => {
    if (!isOpen || cameraState !== 'active' || scanSuccessTable || activeTab !== 'camera') return;

    const timer = window.setInterval(() => {
      if (successLockedRef.current) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;
      if (video.readyState < video.HAVE_ENOUGH_DATA) return;

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) return;

      const maxDim = 800;
      const scale = Math.min(1, maxDim / Math.max(vw, vh));
      const tw = Math.max(1, Math.round(vw * scale));
      const th = Math.max(1, Math.round(vh * scale));

      if (canvas.width !== tw) canvas.width = tw;
      if (canvas.height !== th) canvas.height = th;

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, tw, th);
      const imageData = ctx.getImageData(0, 0, tw, th);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
      });

      if (code?.data) {
        const foundTable = resolveTableFromPayload(code.data);
        if (foundTable) {
          handleRecognizedTable(foundTable);
        } else {
          setScanMessage(`Mã QR không khớp với bàn nào: "${code.data.slice(0, 32)}..."`);
        }
      }
    }, 120);

    return () => window.clearInterval(timer);
  }, [isOpen, cameraState, scanSuccessTable, activeTab, resolveTableFromPayload, handleRecognizedTable]);

  // Handle uploaded image file containing QR
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (code?.data) {
          const found = resolveTableFromPayload(code.data);
          if (found) {
            handleRecognizedTable(found);
          } else {
            setScanMessage(`Ảnh mã QR không khớp với bàn nào (${code.data.slice(0, 30)}...)`);
          }
        } else {
          setScanMessage('Không tìm thấy mã QR trong ảnh vừa chọn.');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 text-slate-100"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-[#070f1e] border border-cyan-500/40 shadow-2xl overflow-hidden flex flex-col text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-amber-500 to-cyan-500 flex items-center justify-center text-slate-950">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>Quét QR Chọn Bàn</span>
                <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-sky-700 dark:text-cyan-300 font-mono text-[10px]">
                  Tự động lưu
                </span>
              </h3>
              <p className="text-[10px] text-slate-600 dark:text-slate-400">
                Hướng camera vào mã QR dán trên mặt bàn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switch between Camera Scanner and Manual Table Picker */}
        <div className="px-3 pt-2 bg-slate-50 dark:bg-slate-950/60 flex items-center gap-1 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveTab('camera');
              if (cameraState === 'error') startCamera(facingMode);
            }}
            className={`flex-1 py-1.5 text-center font-bold text-xs rounded-t-lg transition-colors cursor-pointer ${
              activeTab === 'camera'
                ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-cyan-300 border-t border-x border-slate-300 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-200'
            }`}
          >
            Camera Quét QR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`flex-1 py-1.5 text-center font-bold text-xs rounded-t-lg transition-colors cursor-pointer ${
              activeTab === 'manual'
                ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 border-t border-x border-slate-300 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-200'
            }`}
          >
            Chọn Bàn Thủ Công
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          {activeTab === 'camera' ? (
            <div className="space-y-3">
              {/* Camera Viewfinder Container */}
              <div className="relative aspect-[4/3] w-full bg-black rounded-xl overflow-hidden border-2 border-slate-800 shadow-inner flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover transition-opacity duration-300 ${
                    cameraState === 'active' && !scanSuccessTable ? 'opacity-100' : 'opacity-20'
                  }`}
                />
                <canvas ref={canvasRef} className="hidden" />

                {/* Laser / Frame Scanner Overlays when Active */}
                {cameraState === 'active' && !scanSuccessTable && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    {/* Viewfinder Target Box */}
                    <div className="relative w-48 h-48 border-2 border-cyan-400/80 rounded-2xl shadow-[0_0_20px_rgba(34,211,238,0.35)] flex items-center justify-center overflow-hidden">
                      {/* Animated Laser Scan Line */}
                      <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_8px_#22d3ee] animate-pulse" />

                      {/* Corner Accents */}
                      <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-amber-400 rounded-tl" />
                      <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-amber-400 rounded-tr" />
                      <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-amber-400 rounded-bl" />
                      <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-amber-400 rounded-br" />
                    </div>
                  </div>
                )}

                {/* Camera Starting Spinner */}
                {cameraState === 'starting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 gap-2">
                    <RefreshCw className="w-7 h-7 text-sky-600 dark:text-cyan-400 animate-spin" />
                    <span className="text-xs text-slate-700 dark:text-slate-300 font-semibold">
                      Đang bật Camera...
                    </span>
                  </div>
                )}

                {/* Camera Error / Permission Denied */}
                {cameraState === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950/95 p-4 text-center space-y-2.5">
                    <AlertCircle className="w-8 h-8 text-rose-600 dark:text-rose-400" />
                    <p className="text-xs text-rose-800 dark:text-rose-200 leading-relaxed font-semibold">
                      {cameraError || 'Không thể mở Camera'}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => startCamera(facingMode)}
                        className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Thử lại</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('manual')}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Utensils className="w-3.5 h-3.5" />
                        <span>Chọn bàn</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Success Recognition Overlay */}
                {scanSuccessTable && (
                  <div className="absolute inset-0 bg-slate-50 dark:bg-slate-950/95 flex flex-col items-center justify-center p-4 text-center space-y-2 animate-in fade-in zoom-in-95 duration-200">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.5)]">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      Đã Nhận Diện {scanSuccessTable.name}
                    </div>
                    <div className="text-xs text-emerald-700 dark:text-emerald-300 font-mono">
                      {scanSuccessTable.zone} · {scanSuccessTable.seats > 0 ? `${scanSuccessTable.seats} chỗ` : 'Takeaway'}
                    </div>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 pt-1">
                      Đã tự động lưu bàn! Đang chuyển đến thực đơn...
                    </p>
                  </div>
                )}
              </div>

              {/* Status Message */}
              {scanMessage && !scanSuccessTable && (
                <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-[11px] text-center">
                  {scanMessage}
                </div>
              )}

              {/* Bottom camera controls */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
                    setFacingMode(nextMode);
                    startCamera(nextMode);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  title="Đổi camera trước / sau"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                  <span>Đổi Camera</span>
                </button>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                  <span>Tải ảnh QR</span>
                </button>
              </div>
            </div>
          ) : (
            /* Manual Table Picker Tab */
            <div className="space-y-2.5">
              <p className="text-slate-700 dark:text-slate-300 text-[11px]">
                Chọn bàn bạn đang ngồi để hệ thống gán vào đơn gọi món:
              </p>
              <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                {tables.map((t) => {
                  const isCur = (currentTableId || '').toLowerCase() === t.id.toLowerCase();
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleRecognizedTable(t)}
                      className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex flex-col justify-between ${
                        isCur
                          ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                          : 'bg-white dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-850'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>{t.name}</span>
                        {isCur && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </div>
                      <div className={`text-[10px] ${isCur ? 'text-slate-900' : 'text-slate-600 dark:text-slate-400'}`}>
                        {t.zone} · {t.seats > 0 ? `${t.seats} chỗ` : 'Mang về'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[10px] text-slate-600 dark:text-slate-400 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Mã QR đã quét sẽ được tự động lưu cho các lần đặt</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
