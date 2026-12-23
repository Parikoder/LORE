// Tamil voice -> text for Lore Manager (original site only).
// The browser records the voice; this function sends it to Groq Whisper
// (free tier) and returns Tamil text, which the page converts to Tanglish.
// Requires GROQ_API_KEY in the Vercel project's environment variables.
// The key never reaches the browser.
export const config = { api: { bodyParser: { sizeLimit: '25mb' } } };

export default async function handler(req, res) {
  const key = process.env.GROQ_API_KEY;
  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, configured: !!key });
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  if (!key) {
    return res.status(501).json({ ok: false, code: 'not_configured', error: 'Transcription is not configured yet (GROQ_API_KEY missing).' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const { name, type, data } = body;
  if (!data || !/^audio\//.test(type || '')) {
    return res.status(400).json({ ok: false, error: 'Audio data is required.' });
  }
  const buffer = Buffer.from(data, 'base64');
  if (!buffer.length || buffer.length > 25 * 1024 * 1024) {
    return res.status(400).json({ ok: false, error: 'Audio must be under 25 MB.' });
  }

  try {
    const form = new FormData();
    form.append('file', new Blob([buffer], { type }), name || 'voice.webm');
    form.append('model', 'whisper-large-v3');
    form.append('language', 'ta');
    form.append('response_format', 'json');
    form.append('prompt', 'பள்ளிக்கூட கதை. நண்பர்கள், ஆசிரியர், வகுப்பறை.');
    const upstream = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key },
      body: form
    });
    const result = await upstream.json().catch(() => null);
    if (!upstream.ok || !result || typeof result.text !== 'string') {
      return res.status(502).json({
        ok: false,
        error: (result && result.error && (result.error.message || result.error)) || ('Transcription failed (' + upstream.status + ').')
      });
    }
    return res.status(200).json({ ok: true, text: result.text.trim() });
  } catch (err) {
    return res.status(502).json({ ok: false, error: 'Could not reach the transcription service.' });
  }
}
