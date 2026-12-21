// The online assistant. Answers a question from the app's own guides, using
// Claude. The question is not saved here or written to the logs. See rules.ts
// for what is decided before and after the model.
//
// Secrets: ANTHROPIC_API_KEY. Optional: ASSISTANT_PER_PERSON (30 a day) and
// ASSISTANT_PER_DAY (1000 a day for everyone, which caps the cost).
import Anthropic from 'npm:@anthropic-ai/sdk@1.23.0';
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import guides from './guides.json' with { type: 'json' };
import { SCHEMA, SYSTEM, checked, firstAid, guideList } from './rules.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(url, secret, { auth: { persistSession: false } });
const limit = (name: string, fallback: number) => Number(Deno.env.get(name)) || fallback;
const reply = (status: number, body: unknown) => Response.json(body, { status });
const system = `${SYSTEM}\n\nGuides:\n${guideList(guides)}`;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  const { data } = await admin.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''));
  if (!data.user) return reply(401, { error: 'not signed in' });
  const body = await req.json().catch(() => null);
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question || question.length > 500) return reply(400, { error: 'ask a question of up to 500 characters' });

  const fixed = firstAid(question);
  if (fixed) return reply(200, fixed);
  if (!Deno.env.get('ANTHROPIC_API_KEY')) return reply(503, { error: 'the assistant is not set up' });
  const { data: ok, error } = await admin.rpc('claim_question', { p_user: data.user.id, p_each: limit('ASSISTANT_PER_PERSON', 30), p_all: limit('ASSISTANT_PER_DAY', 1000) });
  if (error) return reply(500, { error: 'could not check the limit' });
  if (!ok) return reply(429, { error: 'enough questions for today' });

  try {
    const client = new Anthropic({ timeout: 20_000, maxRetries: 0 });
    const r = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 8000,
      // If a safety check declines the request, another model answers it in the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: question }],
    });
    if (r.stop_reason !== 'end_turn') return reply(200, {});
    const text = r.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    return reply(200, checked(text, guides) ?? {});
  } catch (e) {
    // Only the kind of failure: an error message could repeat the question.
    if (e instanceof Anthropic.RateLimitError) console.error('assistant: rate limited');
    else if (e instanceof Anthropic.APIConnectionError) console.error('assistant: no connection or timed out');
    else if (e instanceof Anthropic.APIError) console.error('assistant: status', e.status);
    else console.error('assistant: unexpected failure');
    return reply(502, { error: 'the assistant is not available' });
  }
});
