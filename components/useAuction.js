'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

async function call(url, body) {
  const res = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

// Keeps the screen live by asking the server every 1.5 seconds.
export default function useAuction() {
  const [data, setData] = useState(null);
  const [offset, setOffset] = useState(0);
  const [message, setMessage] = useState('');
  const [offline, setOffline] = useState(false);
  const busy = useRef(false);
  const versionRef = useRef(-1);
  const accept = useCallback((next) => {
    if (next.version < versionRef.current) return;
    versionRef.current = next.version;
    if (typeof next.serverNow === 'number') setOffset(next.serverNow - Date.now());
    setData(next);
  }, []);
  const refresh = useCallback(async () => {
    try { accept(await call('/api/state')); setOffline(false); } catch { setOffline(true); }
  }, [accept]);

  useEffect(() => {
    let stop = false, timer;
    const loop = async () => { await refresh(); if (!stop) timer = setTimeout(loop, 1500); };
    loop();
    return () => { stop = true; clearTimeout(timer); };
  }, [refresh]);

  // runs one action; returns true if the server accepted it
  const run = useCallback(async (url, body) => {
    if (busy.current) return false;
    busy.current = true; setMessage('');
    try {
      const result = await call(url, body);
      if (result.version !== undefined) accept(result); else { versionRef.current = -1; setData(null); await refresh(); }
      return true;
    } catch (e) { setMessage(e.message); refresh(); return false; }
    finally { busy.current = false; }
  }, [accept, refresh]);

  const act = useCallback((action) => run('/api/action', action), [run]);
  return { data, offset, message: offline ? 'No connection. Trying again…' : message, act, run };
}
