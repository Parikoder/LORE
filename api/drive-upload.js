const MAX_BASE64_LENGTH = Math.ceil((2 * 1024 * 1024 * 4) / 3) + 8;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const endpoint = process.env.DRIVE_UPLOAD_URL;
  if (!endpoint) return res.status(503).json({ ok: false, code: 'drive_not_configured', error: 'Google Drive upload is not configured yet.' });

  const { name, mimeType, data, loreId } = req.body || {};
  if (!name || !/^(image|audio)\//.test(mimeType || '') || !data || data.length > MAX_BASE64_LENGTH) {
    return res.status(400).json({ ok: false, error: 'Only image/audio files up to 2 MB are allowed.' });
  }

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ name, mimeType, data, loreId }),
      redirect: 'follow'
    });
    const result = await upstream.json().catch(() => null);
    if (!result || !result.ok || !result.url) {
      return res.status(502).json({ ok: false, error: (result && result.error) || 'Google Drive upload failed.' });
    }
    return res.status(200).json(result);
  } catch (err) {
    return res.status(502).json({ ok: false, error: 'Could not reach Google Drive upload.' });
  }
}
