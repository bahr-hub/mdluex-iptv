import { getQfJson } from "../lib/qf-client.mjs";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=3600");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const language = String(req.query.language || "en").toLowerCase();

  if (language !== "ar" && language !== "en") {
    return res.status(400).json({
      error: "language must be ar or en",
    });
  }

  try {
    const result = await getQfJson(
      "/content/api/v4/resources/tafsirs?language=" + language
    );

    return res.status(200).json(result);
  } catch (error) {
    console.error("Tafsir catalog error:", error);
    return res.status(502).json({
      error: "Could not load tafsir resources",
    });
  }
}