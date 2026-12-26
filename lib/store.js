// Where the auction is kept. On your own computer: data/state.json.
// Online (Vercel): an Upstash Redis database, because serverless hosts cannot keep files.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { emptyState } from './rules.js';

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const FILE = path.join(process.cwd(), 'data', 'state.json');
const KEY = 'laveru:auction';

async function redis(...command) {
  const res = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(command), cache: 'no-store' });
  const data = await res.json();
  if (!res.ok || data.error) throw new Error(data.error || 'Database request failed');
  return data.result;
}

function checkSetup() {
  if (!URL_ && process.env.VERCEL) throw new Error('Database is not set up. Add Upstash Redis in Vercel (see README).');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RETRYABLE = new Set(['EPERM', 'EBUSY', 'EACCES']);

async function writeLocal(data) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  await fs.writeFile(tmp, data);
  try {
    for (let i = 0; ; i++) {
      try {
        await fs.rename(tmp, FILE);
        return;
      } catch (e) {
        if (!RETRYABLE.has(e.code) || i >= 5) throw e;
        await sleep(20 * 2 ** i);
      }
    }
  } catch (e) {
    await fs.unlink(tmp).catch(() => {});
    if (RETRYABLE.has(e.code)) {
      // Fallback for Windows when another process holds the file without delete-sharing.
      await fs.writeFile(FILE, data);
      return;
    }
    throw e;
  }
}

const REDIS_READ_TTL_MS = 400;
let localCache = null;    // { mtimeMs, size, state }
let redisCache = null;    // { at, state }
let redisInFlight = null;

async function readRaw() {
  checkSetup();
  if (URL_) return JSON.parse((await redis('GET', KEY)) || 'null') || emptyState();
  try {
    const raw = await fs.readFile(FILE, 'utf8');
    const st = await fs.stat(FILE).catch(() => null);
    const parsed = JSON.parse(raw);
    if (st) localCache = { mtimeMs: st.mtimeMs, size: st.size, state: parsed };
    return parsed;
  } catch (e) {
    if (e.code === 'ENOENT') { localCache = null; return emptyState(); }
    throw e;
  }
}

// Always bypass caches (used by login, action auth checks, and mutations).
export const readFresh = readRaw;

// Save only if nobody else saved in between, so two bids can never both win.
const SAVE_IF_UNCHANGED = `local cur = redis.call('GET', KEYS[1])
if cur and cjson.decode(cur).version ~= tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[1], ARGV[2]) return 1`;

let queue = Promise.resolve();
let writing = false;

export async function read() {
  checkSetup();
  if (URL_) {
    const now = Date.now();
    if (redisCache && now - redisCache.at < REDIS_READ_TTL_MS) return redisCache.state;
    if (!redisInFlight) {
      redisInFlight = readRaw()
        .then((state) => { redisCache = { at: Date.now(), state }; return state; })
        .finally(() => { redisInFlight = null; });
    }
    return redisInFlight;
  }
  // During an active local write (incl. Windows fallback), serve the last committed snapshot without touching disk.
  if (writing && localCache) return localCache.state;
  try {
    const st = await fs.stat(FILE);
    if (localCache && localCache.mtimeMs === st.mtimeMs && localCache.size === st.size) return localCache.state;
  } catch (e) {
    if (e.code === 'ENOENT') { localCache = null; return emptyState(); }
    throw e;
  }
  return readRaw();
}

export function update(change) {
  const job = queue.then(async () => {
    writing = true;
    try {
      for (let attempt = 0; attempt < 8; attempt++) {
        const state = await readRaw();
        const before = state.version;
        change(state);                        // throws if the action is not allowed
        state.version = before + 1;
        if (URL_) {
          if (await redis('EVAL', SAVE_IF_UNCHANGED, 1, KEY, before, JSON.stringify(state))) {
            redisCache = { at: Date.now(), state };
            return state;
          }
        } else {
          await writeLocal(JSON.stringify(state, null, 1));
          const st = await fs.stat(FILE).catch(() => null);
          localCache = st ? { mtimeMs: st.mtimeMs, size: st.size, state } : null;
          return state;
        }
      }
      throw new Error('The auction is busy. Try again.');
    } finally {
      writing = false;
    }
  });
  queue = job.catch(() => {});
  return job;
}

// failed-login counter, cleared after 10 minutes
const misses = new Map();
export async function failures(key, add = false) {
  if (URL_) {
    const k = `laveru:fail:${key}`;
    if (!add) return Number(await redis('GET', k)) || 0;
    const n = await redis('INCR', k); if (n === 1) await redis('EXPIRE', k, 600); return n;
  }
  let m = misses.get(key);
  if (!m || m.until < Date.now()) m = { n: 0, until: Date.now() + 600000 };
  if (add) { m.n++; misses.set(key, m); }
  return m.n;
}
