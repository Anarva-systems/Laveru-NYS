import { RuleError } from './rules.js';
export const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const handle = (fn) => async (request) => {
  try {
    // only same-site JSON requests may change anything
    if (request.method === 'POST' && !request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Bad request.' }, 400);
    return await fn(request);
  } catch (e) {
    if (e instanceof RuleError) return json({ error: e.message }, 409);
    if (e instanceof SyntaxError) return json({ error: 'Bad request.' }, 400);
    console.error(e);
    return json({ error: e.message }, 500);
  }
};
