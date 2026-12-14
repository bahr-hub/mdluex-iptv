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

  if (!/^\d+$/.test(tafsirId) || !/^\d{1,3}:\d{1,3}$/.test(verseKey)) {
    return res.status(400).json({
      error: "Provide a numeric tafsirId and verseKey such as 2:255",
    });
  }

  try {
    const result = await getQfJson(
      "/content/api/v4/tafsirs/" +
        encodeURIComponent(tafsirId) +
        "?verse_key=" +
        encodeURIComponent(verseKey) +
        "&per_page=1"
    );

    return res.status(200).json(result);
  } catch (error) {
    console.error("Tafsir text error:", error);
    return res.status(502).json({ error: "Could not load tafsir text" });
  }
}