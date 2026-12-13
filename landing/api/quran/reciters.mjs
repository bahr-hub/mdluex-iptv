import { qf } from '../../lib/qf-client.mjs';

export default {
  async fetch(request) {
    if (request.method !== 'GET') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    try {
      const reciters =
        await qf.content.v4.resources.chapterReciters.list();

      return Response.json(reciters, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, s-maxage=3600'
        }
      });
    } catch (error) {
      console.error('Qari list error:', error.message);
      return Response.json({ error: 'Could not load Qaris' }, { status: 502 });
    }
  }
};