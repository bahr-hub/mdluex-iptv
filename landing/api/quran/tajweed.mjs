import { getQfJson } from "../lib/qf-client.mjs";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=86400");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const chapter = String(req.query.chapter || "");

  if (!/^\d+$/.test(chapter) || Number(chapter) < 1 || Number(chapter) > 114) {
    return res.status(400).json({
      error: "Provide a chapter number from 1 to 114",
    });
  }

  try {
    const result = await getQfJson(
      `/content/api/v4/quran/verses/uthmani_tajweed?chapter_number=${encodeURIComponent(chapter)}`,
    );

    return res.status(200).json(result);
  } catch (error) {
    console.error("Tajweed text error:", error);
    return res.status(502).json({ error: "Could not load Tajweed text" });
  }
}
