import { qf } from '../../lib/qf-client.mjs';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const reciterId = url.searchParams.get('reciterId');
    const chapterNumber = url.searchParams.get('chapter');

    if (!reciterId || !chapterNumber) {
      return Response.json(
        { error: 'Provide reciterId and chapter' },
        { status: 400 }
      );
    }

    try {
      const audio =
        await qf.content.v4.audio.chapterRecitation.get(
          reciterId,
          chapterNumber,
          { segments: true }
        );

      return Response.json(audio, {
        headers: { 'Access-Control-Allow-Origin': '*' }
      });
    } catch (error) {
      console.error('Chapter audio error:', error.message);
      return Response.json(
        { error: 'Could not load this recitation' },
        { status: 502 }
      );
    }
  }
};