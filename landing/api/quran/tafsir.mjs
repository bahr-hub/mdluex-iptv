import { getQfJson } from "../lib/qf-client.mjs";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=3600");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const tafsirId = String(req.query.tafsirId || "");
  const verseKey = String(req.query.verseKey || "");
  const pageNumber = String(req.query.pageNumber || ""); 


  if (!/^\d+$/.test(tafsirId)) {
    return res.status(400).json({ error: "Provide a numeric tafsirId" });
  }

  const hasVerseKey = /^\d{1,3}:\d{1,3}$/.test(verseKey);
  const hasPageNumber =
    /^\d+$/.test(pageNumber) &&
    Number(pageNumber) >= 1 &&
    Number(pageNumber) <= 604;

  if (hasVerseKey === hasPageNumber) {
    return res.status(400).json({
      error: "Provide either verseKey (such as 2:255) or pageNumber (1 to 604)",
    });
  }

  const filter = hasPageNumber
    ? "page_number=" + encodeURIComponent(pageNumber) + "&per_page=50"
    : "verse_key=" + encodeURIComponent(verseKey) + "&per_page=1";

  const fields = "&fields=verse_key,text";

  try {
    const result = await getQfJson(
      "/content/api/v4/quran/tafsirs/" +
        encodeURIComponent(tafsirId) +
        "?" +
        filter +
        fields,
    );

    return res.status(200).json(result);
  } catch (error) {
    console.error("Tafsir text error:", error);
    return res.status(502).json({ error: "Could not load tafsir text" });
  }
}