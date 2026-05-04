'use client';

import { useState } from 'react';
import { MexcCredentials } from '@/lib/mexc';

interface MexcSettingsPanelProps {
  isConnected: boolean;
  apiKeyPrefix?: string;
  onSave: (creds: MexcCredentials) => void;
  onDisconnect: () => void;
  onSaveComplete?: () => void;
}

export function MexcSettingsPanel({
  isConnected,
  apiKeyPrefix,
  onSave,
  onDisconnect,
  onSaveComplete,
}: MexcSettingsPanelProps) {
  const [showForm, setShowForm] = useState(!isConnected);
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const handleSave = () => {
    if (apiKey.trim() && apiSecret.trim()) {
      onSave({ apiKey: apiKey.trim(), apiSecret: apiSecret.trim() });
      setApiKey('');
      setApiSecret('');
      setShowForm(false);
      onSaveComplete?.();
    }
  };

  if (isConnected && !showForm) {
    return (
      <div className="rounded-3xl border border-emerald-400/20 bg-emerald-500/10 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-sm font-medium text-white">
              Connected to MEXC {apiKeyPrefix && `(${apiKeyPrefix}...)`}
            </span>
          </div>
          <button
            onClick={() => {
              onDisconnect();
              setShowForm(true);
            }}
            className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
          >
            Disconnect
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
      <div className="mb-4 rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4">
        <p className="text-xs text-amber-200">
          ⚠️ API keys are stored unencrypted in browser localStorage. Only use read-only API keys. Never use
          withdrawal-enabled keys.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-[0.28em] text-slate-400 mb-2">
            API Key
          </label>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              name="apiKey"
              autocomplete="off"
              spellcheck="false"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Your MEXC API Key"
              className="w-full rounded-xl border border-white/10 bg-slate-900/50 px-4 py-2 text-sm text-white placeholder-slate-500 transition focus:border-emerald-400/50 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus-visible:ring-2 focus-visible:ring-emerald-300"
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              aria-label={showKey ? 'Hide API Key' : 'Show API Key'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-200 focus-visible:ring-2 focus-visible:ring-emerald-300 rounded px-1"
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium uppercase tracking-[0.28em] text-slate-400 mb-2">
            API Secret
          </label>
          <div className="relative">
            <input
              type={showSecret ? 'text' : 'password'}
              name="apiSecret"
              autocomplete="off"
              spellcheck="false"
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              placeholder="Your MEXC API Secret"
              className="w-full rounded-xl border border-white/10 bg-slate-900/50 px-4 py-2 text-sm text-white placeholder-slate-500 transition focus:border-emerald-400/50 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus-visible:ring-2 focus-visible:ring-emerald-300"
            />
            <button
              type="button"
              onClick={() => setShowSecret(!showSecret)}
              aria-label={showSecret ? 'Hide API Secret' : 'Show API Secret'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-200 focus-visible:ring-2 focus-visible:ring-emerald-300 rounded px-1"
            >
              {showSecret ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            onClick={handleSave}
            disabled={!apiKey.trim() || !apiSecret.trim()}
            className="flex-1 rounded-2xl border border-white/10 bg-emerald-500/20 px-4 py-3 text-sm font-medium text-emerald-200 transition hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Save & Connect
          </button>
          {isConnected && (
            <button
              onClick={() => setShowForm(false)}
              className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/10"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
