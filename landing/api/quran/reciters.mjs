import { qf } from "../lib/qf-client.mjs";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=3600");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
   const reciters = await getQfJson(
     "/content/api/v4/resources/chapter_reciters?language=ar",
   );

    return res.status(200).json(reciters);
  } catch (error) {
    console.error("Qari list error:", error);
    return res.status(502).json({ error: "Could not load Qaris" });
  }
};
