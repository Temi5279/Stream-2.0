// Makes a share page for every film (f/<id>/index.html) + generates sitemap.xml and robots.txt for Google.
import fs from "node:fs";

const SITE = "https://watchstream.app";
const movies = JSON.parse(fs.readFileSync("movies.json", "utf8"));
const esc = (s) =>
  String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

fs.rmSync("f", { recursive: true, force: true });

const urls = [
  `  <url>\n    <loc>${SITE}/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
];

for (const m of movies) {
  const id = encodeURIComponent(m.id);
  const title = m.title + (m.year ? " (" + m.year + ")" : "");
  const metaParts = [m.year, m.runtime, m.genre].filter(Boolean).join(" · ");
  const desc = (
    m.description ||
    `Watch ${title} free online on stream.${metaParts ? " " + metaParts + "." : ""}`
  ).slice(0, 200);
  const img = "https://archive.org/services/img/" + id;
  const pageUrl = `${SITE}/f/${id}/`;

  const schema = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Movie",
    name: m.title,
    datePublished: m.year || undefined,
    genre: m.genre || undefined,
    director: m.director ? { "@type": "Person", name: m.director } : undefined,
    description: desc,
    image: img,
    url: pageUrl,
  });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Watch ${esc(title)} Free Online · stream</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${pageUrl}">
<meta property="og:type" content="video.movie">
<meta property="og:site_name" content="stream">
<meta property="og:title" content="${esc(title)} · watch free on stream">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${img}">
<meta property="og:url" content="${pageUrl}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#040a22">
<script type="application/ld+json">${schema}</script>
<script>location.replace("../../movie/?id=${id}");</script>
</head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#040a22;color:#eaf0ff;font-family:system-ui,sans-serif;text-align:center;padding:24px">
<main style="max-width:480px">
  <h1 style="font-size:1.3rem;margin:0 0 8px">Watch ${esc(title)} Free on stream</h1>
  ${metaParts ? `<p style="opacity:.75;margin:0 0 12px">${esc(metaParts)}</p>` : ""}
  <p style="opacity:.85;line-height:1.5;margin:0 0 16px">${esc(desc)}</p>
  <a style="color:#5b7dff;font-weight:600" href="../../movie/?id=${id}">Watch ${esc(m.title)} now →</a>
</main>
</body>
</html>
`;
  fs.mkdirSync("f/" + m.id, { recursive: true });
  fs.writeFileSync("f/" + m.id + "/index.html", html);

  urls.push(
    `  <url>\n    <loc>${pageUrl}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`
  );
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;

const robots = `User-agent: *
Allow: /
Sitemap: ${SITE}/sitemap.xml
`;

fs.writeFileSync("sitemap.xml", sitemap);
fs.writeFileSync("robots.txt", robots);

console.log("Share pages made:", movies.length, "| sitemap.xml & robots.txt updated.");
