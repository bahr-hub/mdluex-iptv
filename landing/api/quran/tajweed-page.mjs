import { getQfJson } from '../lib/qf-client.mjs';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=86400');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const page = String(req.query.page || '');

  if (!/^\d+$/.test(page) || Number(page) < 1 || Number(page) > 604) {
    return res.status(400).json({
      error: 'Provide a page number from 1 to 604'
    });
  }

  try {
    const result = await getQfJson(
      `/content/api/v4/verses/by_page/${encodeURIComponent(page)}?mushaf=19&words=true&word_fields=code_v2,text_qpc_hafs`
    );

    return res.status(200).json(result);
  } catch (error) {
    console.error('Tajweed page error:', error);
    return res.status(502).json({ error: 'Could not load Tajweed page data' });
  }
}