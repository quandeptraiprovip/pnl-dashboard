'use client';

import { useEffect, useState } from 'react';
import { MexcCredentials, MexcTrade, MexcDailyPnL, MEXC_CREDENTIALS_KEY, TradeMode, computeDailyPnl, computeFuturesDailyPnl } from '@/lib/mexc';

type MexcStoreState = {
  credentials: MexcCredentials | null;
  fetchedTrades: MexcTrade[];
  dailyPnl: MexcDailyPnL[];
  isConnected: boolean;
  isFetching: boolean;
  fetchError: string | null;
  lastFetchedAt: number | null;
  activeListenKey: string | null;
  isHydrated: boolean;
  tradeMode: TradeMode;
};

function readCredentialsFromStorage(): MexcCredentials | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = localStorage.getItem(MEXC_CREDENTIALS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MexcCredentials;
  } catch {
    return null;
  }
}

export function useMexcStore() {
  const [state, setState] = useState<MexcStoreState>({
    credentials: null,
    fetchedTrades: [],
    dailyPnl: [],
    isConnected: false,
    isFetching: false,
    fetchError: null,
    lastFetchedAt: null,
    activeListenKey: null,
    isHydrated: false,
    tradeMode: 'futures',
  });

  useEffect(() => {
    async function init() {
      let creds = readCredentialsFromStorage();

      if (!creds) {
        try {
          const response = await fetch('/api/mexc/credentials');
          if (response.ok) {
            const envCreds = await response.json();
            if (envCreds) {
              creds = envCreds;
            }
          }
        } catch (error) {
          console.error('Failed to load env credentials:', error);
        }
      }

      setState((prev) => ({
        ...prev,
        credentials: creds,
        isConnected: creds !== null,
        isHydrated: true,
      }));
    }

    init();
  }, []);

  useEffect(() => {
    if (!state.isHydrated) return;

    if (state.credentials) {
      localStorage.setItem(MEXC_CREDENTIALS_KEY, JSON.stringify(state.credentials));
    } else {
      localStorage.removeItem(MEXC_CREDENTIALS_KEY);
    }
  }, [state.credentials, state.isHydrated]);

  function saveCredentials(creds: MexcCredentials) {
    setState((prev) => ({
      ...prev,
      credentials: creds,
      isConnected: true,
      fetchError: null,
    }));
  }

  function clearCredentials() {
    setState((prev) => ({
      ...prev,
      credentials: null,
      isConnected: false,
      fetchedTrades: [],
      dailyPnl: [],
      activeListenKey: null,
    }));
  }

  async function fetchTrades(symbol: string, lookbackDays: number = 30) {
    if (!state.credentials) {
      setState((prev) => ({
        ...prev,
        fetchError: 'No credentials configured',
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      isFetching: true,
      fetchError: null,
    }));

    try {
      const response = await fetch(
        `/api/mexc/trades?symbol=${symbol}&lookbackDays=${lookbackDays}&mode=${state.tradeMode}`,
        {
          headers: {
            'x-mexc-api-key': state.credentials.apiKey,
            'x-mexc-api-secret': state.credentials.apiSecret,
          },
        },
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      const trades: MexcTrade[] = data.trades || [];
      const dailyPnl = state.tradeMode === 'futures' ? computeFuturesDailyPnl(trades, symbol) : computeDailyPnl(trades, symbol);

      setState((prev) => ({
        ...prev,
        fetchedTrades: trades,
        dailyPnl,
        lastFetchedAt: Date.now(),
        isFetching: false,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      setState((prev) => ({
        ...prev,
        fetchError: message,
        isFetching: false,
      }));
    }
  }

  function startWebSocket(onFill: (trade: MexcTrade) => void): () => void {
    if (!state.credentials) {
      return () => {};
    }

    let ws: WebSocket | null = null;
    let isLoginSuccessful = false;

    async function signWithWebCrypto(
      accessKey: string,
      timestamp: string,
      paramString: string,
      apiSecret: string,
    ): Promise<string> {
      // Use Web Crypto API for client-side signing
      const encoder = new TextEncoder();
      const data = encoder.encode(accessKey + timestamp + paramString);
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(apiSecret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      );
      const signature = await crypto.subtle.sign('HMAC', key, data);
      return Array.from(new Uint8Array(signature)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }

    function init() {
      try {
        const wsUrl = state.tradeMode === 'futures' ? 'wss://contract.mexc.com/edge' : 'wss://wbs.mexc.com/ws';
        ws = new WebSocket(wsUrl);

        ws.onopen = async () => {
          console.log('WebSocket connected');

          if (state.tradeMode === 'futures') {
            // Futures: send login message
            const timestamp = Date.now();
            const signature = await signWithWebCrypto(
              state.credentials!.apiKey,
              timestamp.toString(),
              '',
              state.credentials!.apiSecret,
            );

            ws!.send(
              JSON.stringify({
                subscribe: false,
                method: 'login',
                param: {
                  apiKey: state.credentials!.apiKey,
                  reqTime: timestamp,
                  signature,
                },
              }),
            );
          } else {
            // Spot: connect with listenKey (handled separately)
            console.log('Spot mode: listenKey connection needed');
          }
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log('WS message:', data);

            if (state.tradeMode === 'futures') {
              // Handle Futures messages
              if (data.channel === 'rs.login' && data.data === 'success') {
                isLoginSuccessful = true;
                console.log('✅ Futures login successful');

                // Subscribe to personal orders
                ws!.send(
                  JSON.stringify({
                    method: 'sub.personal.order',
                    param: {},
                  }),
                );
              } else if (data.channel === 'personal.order' && data.data?.status === 'FILLED') {
                // Handle filled order
                const order = data.data;
                const filledTrade: MexcTrade = {
                  id: order.tradeId?.toString() || '',
                  orderId: order.orderId?.toString() || '',
                  symbol: order.symbol,
                  price: order.price?.toString() || '0',
                  qty: order.qty?.toString() || '0',
                  quoteQty: (Number(order.price) * Number(order.qty)).toString(),
                  commission: order.fee?.toString() || '0',
                  commissionAsset: order.feeAsset || '',
                  time: order.updateTime || Date.now(),
                  isBuyer: order.side === 'BUY',
                  isMaker: order.isMaker === true,
                };
                onFill(filledTrade);
              }
            } else {
              // Spot WebSocket message handling
              if (data.e === 'executionReport' && data.X === 'FILLED') {
                const filledTrade: MexcTrade = {
                  id: data.t?.toString() || '',
                  orderId: data.i?.toString() || '',
                  symbol: data.s,
                  price: data.L?.toString() || '0',
                  qty: data.l?.toString() || '0',
                  quoteQty: (Number(data.L) * Number(data.l)).toString(),
                  commission: data.n?.toString() || '0',
                  commissionAsset: data.N || '',
                  time: data.T || Date.now(),
                  isBuyer: data.S === 'BUY',
                  isMaker: data.m === true,
                };
                onFill(filledTrade);
              }
            }
          } catch (e) {
            console.error('Error parsing WebSocket message:', e);
          }
        };

        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
        };

        ws.onclose = () => {
          console.log('WebSocket closed');
          isLoginSuccessful = false;
        };
      } catch (error) {
        console.error('WebSocket init error:', error);
      }
    }

    init();

    return () => {
      if (ws) {
        ws.close();
      }
      setState((prev) => ({
        ...prev,
        activeListenKey: null,
      }));
    };
  }

  function dismissError() {
    setState((prev) => ({
      ...prev,
      fetchError: null,
    }));
  }

  function setTradeMode(mode: TradeMode) {
    setState((prev) => ({
      ...prev,
      tradeMode: mode,
      dailyPnl: [],
      fetchedTrades: [],
    }));
  }

  return {
    ...state,
    saveCredentials,
    clearCredentials,
    fetchTrades,
    startWebSocket,
    dismissError,
    setTradeMode,
  };
}
