'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

async function call(url, body) {
  const res = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

const meKeyOf = (me) => (!me ? 'g' : me.role === 'captain' ? `c:${me.teamId}` : 'a');

// Keeps the screen live by asking the server every 1.5 seconds (pauses when tab is hidden).
export default function useAuction() {
  const [data, setData] = useState(null);
  const [offset, setOffset] = useState(0);
  const [message, setMessage] = useState('');
  const [offline, setOffline] = useState(false);
  const busy = useRef(false);
  const versionRef = useRef(-1);
  const meKeyRef = useRef('');
  const offsetRef = useRef(0);

  const accept = useCallback((next) => {
    if (typeof next.serverNow === 'number') {
      const nextOffset = next.serverNow - Date.now();
      if (Math.abs(nextOffset - offsetRef.current) > 150) {
        offsetRef.current = nextOffset;
        setOffset(nextOffset);
      }
    }
    if (next.unchanged) return;
    if (next.version < versionRef.current) return;
    versionRef.current = next.version;
    meKeyRef.current = meKeyOf(next.me);
    setData(next);
  }, []);

  const refresh = useCallback(async () => {
    const query = versionRef.current >= 0 ? `?v=${versionRef.current}&m=${encodeURIComponent(meKeyRef.current)}` : '';
    try { accept(await call(`/api/state${query}`)); setOffline(false); } catch { setOffline(true); }
  }, [accept]);

  useEffect(() => {
    let stop = false, timer;
    const schedule = () => {
      clearTimeout(timer);
      if (!stop && !document.hidden) timer = setTimeout(loop, 1500);
    };
    const loop = async () => {
      if (stop || document.hidden) return;
      await refresh();
      schedule();
    };
    const onVisibility = () => { if (!document.hidden) loop(); else clearTimeout(timer); };
    document.addEventListener('visibilitychange', onVisibility);
    loop();
    return () => { stop = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisibility); };
  }, [refresh]);

  // runs one action; returns true if the server accepted it
  const run = useCallback(async (url, body) => {
    if (busy.current) return false;
    busy.current = true; setMessage('');
    try {
      const result = await call(url, body);
      if (result.version !== undefined) accept(result);
      else { versionRef.current = -1; meKeyRef.current = ''; setData(null); await refresh(); }
      return true;
    } catch (e) { setMessage(e.message); refresh(); return false; }
    finally { busy.current = false; }
  }, [accept, refresh]);

  const act = useCallback((action) => run('/api/action', action), [run]);
  return { data, offset, message: offline ? 'No connection. Trying again…' : message, act, run };
}
