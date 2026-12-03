import { useCallback, useEffect, useRef, useState } from 'react';

export interface UsePWAUpdateResult {
  updateAvailable: boolean;
  isUpdating: boolean;
  applyUpdate: () => Promise<void>;
  checkForUpdate: () => Promise<boolean>;
  dismissUpdate: () => void;
}

const UPDATE_CHECK_THROTTLE_MS = 5 * 60 * 1000;

export function usePWAUpdate(): UsePWAUpdateResult {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const hadControllerOnBootRef = useRef<boolean>(false);
  const lastCheckAtRef = useRef<number>(0);
  const reloadingRef = useRef<boolean>(false);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator) ||
      typeof navigator.serviceWorker?.getRegistration !== 'function'
    ) {
      return;
    }

    let disposed = false;
    let currentReg: ServiceWorkerRegistration | null = null;
    let trackedInstalling: ServiceWorker | null = null;
    hadControllerOnBootRef.current = Boolean(navigator.serviceWorker.controller);

    const markUpdateReady = (worker: ServiceWorker | null) => {
      if (disposed || !worker) return;
      waitingWorkerRef.current = worker;
      setUpdateAvailable(true);
    };

    const handleInstallingStateChange = (worker: ServiceWorker) => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) {
        markUpdateReady(worker);
      }
    };

    const onUpdateFound = () => {
      if (!currentReg?.installing) return;
      trackedInstalling = currentReg.installing;
      trackedInstalling.addEventListener('statechange', () => {
        if (trackedInstalling) {
          handleInstallingStateChange(trackedInstalling);
        }
      });
    };

    const onControllerChange = () => {
      if (disposed) return;
      if (reloadingRef.current) {
        window.location.reload();
        return;
      }
      if (hadControllerOnBootRef.current) {
        setUpdateAvailable(true);
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    void navigator.serviceWorker
      .getRegistration()
      .then(reg => {
        if (disposed || !reg) return;
        currentReg = reg;
        registrationRef.current = reg;
        if (reg.waiting) {
          markUpdateReady(reg.waiting);
        }
        reg.addEventListener('updatefound', onUpdateFound);
      })
      .catch(() => {
        // Ignore service worker registration inspection errors
      });

    const handleVisibilityOrOnline = () => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') return;
      if (navigator.onLine === false) return;
      const now = Date.now();
      if (now - lastCheckAtRef.current < UPDATE_CHECK_THROTTLE_MS) return;
      lastCheckAtRef.current = now;
      void registrationRef.current?.update().catch(() => {
        // Ignore network errors during background SW update checks
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityOrOnline);
    window.addEventListener('online', handleVisibilityOrOnline);

    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      currentReg?.removeEventListener('updatefound', onUpdateFound);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
      window.removeEventListener('online', handleVisibilityOrOnline);
    };
  }, []);

  const checkForUpdate = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator) ||
      typeof navigator.serviceWorker?.getRegistration !== 'function' ||
      navigator.onLine === false
    ) {
      return false;
    }
    try {
      lastCheckAtRef.current = Date.now();
      const reg = registrationRef.current || (await navigator.serviceWorker.getRegistration());
      if (!reg) return false;
      registrationRef.current = reg;
      await reg.update();
      if (reg.waiting) {
        waitingWorkerRef.current = reg.waiting;
        setUpdateAvailable(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const applyUpdate = useCallback(async () => {
    if (reloadingRef.current) return;
    setIsUpdating(true);
    reloadingRef.current = true;
    const waiting = waitingWorkerRef.current || registrationRef.current?.waiting || null;
    if (waiting) {
      try {
        waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch {
        // fallback reload below
      }
      window.setTimeout(() => {
        window.location.reload();
      }, 650);
      return;
    }
    window.location.reload();
  }, []);

  const dismissUpdate = useCallback(() => {
    setUpdateAvailable(false);
  }, []);

  return {
    updateAvailable,
    isUpdating,
    applyUpdate,
    checkForUpdate,
    dismissUpdate
  };
}
