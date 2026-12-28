'use client';

import { CheckCircle2, X } from 'lucide-react';

interface ToastBannerProps {
  message: string;
  onClose?: () => void;
}

export function ToastBanner({ message, onClose }: ToastBannerProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 end-4 z-50 flex max-w-md items-center gap-3 rounded-xl border border-slate-700/60 bg-[#0B1120] px-4 py-3 text-xs font-medium text-white shadow-2xl backdrop-blur-md lg:bottom-5"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F97316]" aria-hidden="true" />
      <span className="leading-relaxed">{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="ms-1 rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Close"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
