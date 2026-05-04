'use client';

import { useEffect, useState } from 'react';

export interface Notification {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  qty: string;
  price: string;
  value: number;
  timestamp: number;
}

interface MexcNotificationProps {
  notifications: Notification[];
  onDismiss: (id: string) => void;
}

export function MexcNotification({ notifications, onDismiss }: MexcNotificationProps) {
  return (
    <div className="fixed bottom-6 right-6 z-50 space-y-2">
      {notifications.map((notif) => (
        <NotificationToast key={notif.id} notification={notif} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

interface NotificationToastProps {
  notification: Notification;
  onDismiss: (id: string) => void;
}

function NotificationToast({ notification, onDismiss }: NotificationToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(notification.id), 6000);
    return () => clearTimeout(timer);
  }, [notification.id, onDismiss]);

  const isBuy = notification.side === 'BUY';

  return (
    <div
      className={`rounded-2xl border bg-slate-950/95 px-4 py-3 shadow-soft backdrop-blur space-y-1 min-w-[280px] ${
        isBuy ? 'border-emerald-400/20' : 'border-rose-400/20'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-white">
            {notification.symbol} {notification.side}
          </p>
          <p className="text-xs text-slate-400">
            {parseFloat(notification.qty).toFixed(4)} @ {parseFloat(notification.price).toFixed(2)}
          </p>
        </div>
        <button
          onClick={() => onDismiss(notification.id)}
          aria-label="Dismiss notification"
          className="text-slate-400 hover:text-white text-xs focus-visible:ring-2 focus-visible:ring-emerald-300 rounded px-1"
        >
          ×
        </button>
      </div>
      <div className={`text-right text-sm font-medium ${isBuy ? 'text-emerald-300' : 'text-rose-300'}`}>
        {notification.value.toFixed(2)} USDT
      </div>
    </div>
  );
}
