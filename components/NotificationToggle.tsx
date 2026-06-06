'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, Loader2, AlertCircle, Send } from 'lucide-react';
import { pushSupported, getCurrentSubscription, subscribe, unsubscribe } from '@/lib/push';

export default function NotificationToggle() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const sendTest = async () => {
    setTestBusy(true); setError(null); setSuccess(null);
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      setSuccess(json.message ?? `Sent to ${json.sent} device(s).`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send test');
    }
    setTestBusy(false);
    setTimeout(() => setSuccess(null), 5000);
  };

  useEffect(() => {
    setSupported(pushSupported());
    if (pushSupported()) {
      getCurrentSubscription().then((sub) => setEnabled(!!sub));
    }
  }, []);

  const toggle = async () => {
    setBusy(true); setError(null); setSuccess(null);
    if (enabled) {
      const result = await unsubscribe();
      if (result.ok) { setEnabled(false); setSuccess('Notifications disabled.'); }
      else setError(result.error ?? 'Failed to unsubscribe');
    } else {
      const result = await subscribe();
      if (result.ok) {
        setEnabled(true);
        setSuccess('Notifications enabled. You\'ll get alerts for low stock and important events.');
      } else {
        setError(result.error ?? 'Failed to subscribe');
      }
    }
    setBusy(false);
    setTimeout(() => setSuccess(null), 4000);
  };

  if (!supported) {
    return (
      <div className="card p-4 flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-ink-dim flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-ink">Notifications not supported</p>
          <p className="text-xs text-ink-muted mt-1">
            This browser or device doesn&apos;t support push notifications.
            Install the app first (Add to Home Screen) for the best experience.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-4">
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
          enabled
            ? 'bg-dc-blue-soft text-dc-blue'
            : 'bg-canvas-muted text-ink-dim'
        }`}>
          {enabled ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-ink">Push Notifications</p>
          <p className="text-sm text-ink-muted mt-0.5">
            {enabled
              ? 'You will receive alerts for low stock and important shop events.'
              : 'Get notified about low stock, customer acceptances, and important shop events \u2014 even when the app is closed.'
            }
          </p>
          {error && (
            <div className="mt-2 text-xs text-status-danger bg-status-danger-bg border border-status-danger-border rounded px-2 py-1.5">
              {error}
            </div>
          )}
          {success && (
            <div className="mt-2 text-xs text-status-success bg-status-success-bg border border-status-success-border rounded px-2 py-1.5">
              {success}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2 flex-shrink-0">
          <button
            onClick={toggle}
            disabled={busy || testBusy}
            className={enabled ? 'btn-ghost' : 'btn-brand'}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : (enabled ? 'Disable' : 'Enable')}
          </button>
          {enabled && (
            <button
              onClick={sendTest}
              disabled={busy || testBusy}
              className="btn-ghost text-xs flex items-center justify-center gap-1.5"
              title="Send a test notification to this device"
            >
              {testBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
              Send test
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
