import React from 'react';
import toast, { Toaster as HotToaster, resolveValue } from 'react-hot-toast';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  Loader2,
  X,
} from 'lucide-react';

const VARIANT_CONFIG = {
  success: {
    Icon: CheckCircle2,
    accentColor: 'var(--color-status-success)',
    iconBg: 'color-mix(in srgb, var(--color-status-success) 14%, transparent)',
    borderColor:
      'color-mix(in srgb, var(--color-status-success) 35%, var(--color-border))',
  },
  error: {
    Icon: AlertCircle,
    accentColor: 'var(--color-status-error)',
    iconBg: 'color-mix(in srgb, var(--color-status-error) 14%, transparent)',
    borderColor:
      'color-mix(in srgb, var(--color-status-error) 45%, var(--color-border))',
  },
  warning: {
    Icon: AlertTriangle,
    accentColor: 'var(--color-status-warning)',
    iconBg: 'color-mix(in srgb, var(--color-status-warning) 16%, transparent)',
    borderColor:
      'color-mix(in srgb, var(--color-status-warning) 40%, var(--color-border))',
  },
  info: {
    Icon: Info,
    accentColor: 'var(--color-status-info)',
    iconBg: 'color-mix(in srgb, var(--color-status-info) 14%, transparent)',
    borderColor:
      'color-mix(in srgb, var(--color-status-info) 35%, var(--color-border))',
  },
  loading: {
    Icon: Loader2,
    accentColor: 'var(--color-primary)',
    iconBg: 'color-mix(in srgb, var(--color-primary) 14%, transparent)',
    borderColor: 'var(--color-border)',
  },
};

const getToastVariant = (t) => {
  if (t.type === 'error') return 'error';
  if (t.type === 'success') return 'success';
  if (t.type === 'loading') return 'loading';
  if (t.variant === 'warning') return 'warning';
  return 'info';
};

const Toaster = () => {
  return (
    <HotToaster
      position="top-center"
      reverseOrder={false}
      gutter={10}
      containerStyle={{
        top: 16,
        left: 16,
        right: 16,
      }}
      toastOptions={{
        duration: 3500,
      }}
    >
      {(t) => {
        const variant = getToastVariant(t);
        const { Icon, accentColor, iconBg, borderColor } =
          VARIANT_CONFIG[variant];
        const isError = variant === 'error';
        const isLoading = variant === 'loading';

        return (
          <div
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
            aria-atomic="true"
            style={{
              background: 'var(--color-background-popover, #1E2630)',
              color: 'var(--color-text, #F8FAFC)',
              borderColor,
            }}
            className={`pointer-events-auto flex items-center gap-3 w-full max-w-[calc(100vw-2rem)] sm:max-w-[420px] px-3.5 py-2.5 rounded-xl border shadow-[0_12px_32px_-8px_rgba(0,0,0,0.22)] transition-all duration-200 ease-out motion-reduce:transition-none ${
              t.visible
                ? 'opacity-100 translate-y-0 scale-100'
                : 'opacity-0 -translate-y-2 scale-95'
            }`}
          >
            <span
              aria-hidden="true"
              style={{
                backgroundColor: iconBg,
                color: accentColor,
              }}
              className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0"
            >
              <Icon
                size={16}
                strokeWidth={2.2}
                className={isLoading ? 'animate-spin motion-reduce:animate-none' : ''}
              />
            </span>

            <div className="flex-1 min-w-0 text-[13px] font-medium leading-snug break-words">
              {resolveValue(t.message, t)}
            </div>

            {!isLoading && (
              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-md text-text-subtle hover:text-text hover:bg-background-elevated transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X size={14} strokeWidth={2} />
              </button>
            )}
          </div>
        );
      }}
    </HotToaster>
  );
};

export default Toaster;
