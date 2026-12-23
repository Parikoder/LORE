// Tamil voice -> Tanglish text for Lore Manager (original site only).
// The browser records the voice; this function sends it to Google Gemini
// (free tier) and returns Tanglish text for the story box.
// Requires GEMINI_API_KEY in the Vercel project's environment variables
// (free key from https://aistudio.google.com/apikey).
// The key never reaches the browser.
export const config = { api: { bodyParser: { sizeLimit: '25mb' } } };

const PROMPT = [
  'Transcribe this Tamil speech exactly as spoken, written in Tanglish:',
  'Tamil words in English letters, the way Tamil speakers type them,',
  "for example: naan school ku ponen, avan romba sirichaan.",
  'Keep English words as English. Keep names as spoken.',
  'Output only the transcription, nothing else. If there is no speech, output nothing.'
].join(' ');

async function callGemini(key, model, type, data) {
  const upstream = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
    {
      method: 'POST',
      signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: PROMPT },
            { inlineData: { mimeType: type, data } }
          ]
        }],
        generationConfig: { temperature: 0 }
      })
    }
  );
  const result = await upstream.json().catch(() => null);
  if (!upstream.ok) {
    const message = (result && result.error && result.error.message) || ('Gemini request failed (' + upstream.status + ').');
    const err = new Error(message);
    err.status = upstream.status;
    throw err;
  }
  const parts = result && result.candidates && result.candidates[0] &&
    result.candidates[0].content && result.candidates[0].content.parts;
  return (parts || []).map(p => p.text || '').join('').trim();
}

export default async function handler(req, res) {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, configured: !!key });
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  if (!key) {
    return res.status(501).json({ ok: false, code: 'not_configured', error: 'Transcription is not configured yet (GEMINI_API_KEY missing).' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const { type, data } = body;
  if (!data || !/^audio\//.test(type || '')) {
    return res.status(400).json({ ok: false, error: 'Audio data is required.' });
  }
  // Gemini inline audio request limit is 20 MB total; base64 inflates by ~4/3.
  if (data.length > 19 * 1024 * 1024) {
    return res.status(400).json({ ok: false, error: 'Recording is too long to transcribe. Keep it under a few minutes.' });
  }
  // Strip codec parameters; Gemini wants a plain audio mime type.
  const mimeType = type.split(';')[0].trim();

  const models = [process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
  let lastError = null;
  for (const model of models) {
    try {
      const text = await callGemini(key, model, mimeType, data);
      return res.status(200).json({ ok: true, text });
    } catch (err) {
      lastError = err;
      // Fall through on unavailable model or a slow/hung attempt.
      const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
      if (timedOut) err.message = 'Gemini took too long to transcribe (' + model + ').';
      if (!timedOut && err.status !== 404 && err.status !== 400) break;
    }
  }
  return res.status(502).json({ ok: false, error: (lastError && lastError.message) || 'Transcription failed.' });
}
