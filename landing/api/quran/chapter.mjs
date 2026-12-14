import { getQfJson } from "../lib/qf-client.mjs";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=3600");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const reciterId = req.query.reciterId;
  const chapter = req.query.chapter;

  if (
    !/^\d+$/.test(String(reciterId || "")) ||
    !/^\d+$/.test(String(chapter || ""))
  ) {
    return res.status(400).json({
      error: "Provide numeric reciterId and chapter query parameters",
    });
  }

  try {
    const result = await getQfJson(
      `/content/api/v4/chapter_recitations/${encodeURIComponent(reciterId)}/${encodeURIComponent(chapter)}?segments=true`,
    );

    return res.status(200).json(result);
  } catch (error) {
    // Details appear in Vercel Runtime Logs; do not return tokens or credentials.
    console.error("Chapter audio error:", error);
    return res.status(502).json({
      error: "Could not load this recitation",
    });
  }
}
