import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, Share, X, RefreshCw } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../../hooks/usePWAInstall';
import { usePWAUpdate } from '../../hooks/usePWAUpdate';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSHint, setShowIOSHint] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) return null;

  if (isIOS) {
    return (
      <div className="relative">
        <button
          onClick={() => setShowIOSHint(prev => !prev)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold text-xs"
          title="Cài đặt ứng dụng lên iPhone / iPad"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Cài ứng dụng</span>
        </button>

        {showIOSHint && (
          <div className="absolute right-0 mt-1.5 w-64 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 text-xs text-slate-700 dark:text-slate-200">
            <div className="flex items-center justify-between font-bold mb-1">
              <span>Cài đặt trên iOS / Safari</span>
              <button onClick={() => setShowIOSHint(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              Nhấn biểu tượng <Share className="w-3 h-3 inline text-blue-600" /> <strong>Chia sẻ</strong> ở thanh Safari rồi chọn <strong>Thêm vào Màn hình chính</strong>.
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      onClick={() => {
        void install();
      }}
      className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold text-xs transition-colors whitespace-nowrap"
      title="Cài đặt HACHIHI thành ứng dụng độc lập (dùng ngoại tuyến)"
    >
      <Download className="w-3.5 h-3.5" />
      <span className="hidden xl:inline">Cài ứng dụng</span>
    </button>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <span
      aria-label="Ngoại tuyến · Lưu cục bộ"
      className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0"
      title="Ngoại tuyến · Dữ liệu được lưu cục bộ trong trình duyệt"
    >
      <WifiOff className="w-3 h-3 shrink-0" />
      <span className="sm:hidden">Offline</span>
      <span className="hidden sm:inline">Ngoại tuyến · Lưu cục bộ</span>
    </span>
  );
};

export const PWAUpdateBanner: React.FC<{
  onBeforeReload?: () => Promise<unknown> | void;
}> = ({ onBeforeReload }) => {
  const { updateAvailable, isUpdating, applyUpdate, dismissUpdate } = usePWAUpdate();

  if (!updateAvailable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-update-banner"
      className="fixed bottom-16 md:bottom-11 right-3 left-3 sm:left-auto sm:max-w-sm z-50 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs no-print"
    >
      <div className="min-w-0">
        <div className="font-bold text-slate-900 dark:text-white">
          Đã có phiên bản HACHIHI mới
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          Dữ liệu đang vẽ đã được lưu cục bộ. Tải lại để dùng bản mới nhất.
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => {
            void Promise.resolve(onBeforeReload?.()).finally(() => applyUpdate());
          }}
          className="h-8 px-2.5 rounded-lg bg-[#155EEF] hover:bg-[#124CC7] disabled:opacity-60 text-white font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
          <span>{isUpdating ? 'Đang cập nhật...' : 'Cập nhật ngay'}</span>
        </button>
        <button
          type="button"
          onClick={dismissUpdate}
          aria-label="Đóng thông báo cập nhật"
          className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
          title="Để sau"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

