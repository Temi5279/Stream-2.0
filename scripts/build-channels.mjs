// Builds channels.json.
// 1) Looks up every channel in scripts/wanted-channels.txt and keeps the first stream that really works in a browser.
// 2) Tops the rows up with extra working channels from the plain playlists in scripts/channel-sources.txt.
// Streams from aggregators and free-TV services are left out. A report is saved to scripts/last-channels.txt.
import fs from "node:fs";

const ORIGIN = "https://watchstream.app";
const COUNTRIES = ["USA", "UK", "Canada", "Australia", "Ireland"];   // English-speaking rows only
const MAX_PER_CAT = 15, MAX_TOTAL = 150, TRIES = 6;
const BLOCK = ["pluto.tv", "wurl.com", "samsung", "amagi", "warnermediacdn", "tntendirect", "bozztv", "mjh.nz", "iptvcat", "data-stream", "dai.google", "youtube", "youtu.be", "twitch.tv"];
const SYMBOLS = /[ⓎⒼⓈⒹ]/;
// Language checks: keep English channels only
const NON_EN = /\b(arabic|arabia|arabe|fran[cç]ais|francais|french|espa[nñ]ol|espanol|spanish|deutsch|german|portugu[eê]s|portuguese|russian|turkish|t[uü]rk[cç]e|hindi|urdu|persian|farsi|italiano|italian|chinese|mandarin|korean|japanese|indonesia|swahili)\b|[\u0600-\u06FF\u0400-\u04FF\u4e00-\u9fff]/i;
const EN_GROUPS = /^(USA|UK|Canada|Australia|Ireland|New Zealand)$|\(EN\)|English/i;
const isEnglish = (c) => /\benglish\b|\beng\b/i.test(c.rawName) || /\beng(lish)?\b/i.test(c.lang) || /english/i.test(c.group);

const log = [];
const say = (s) => { console.log(s); log.push(s); };
const lines = (f) => { try { return fs.readFileSync(f, "utf8").split("\n").map((s) => s.trim()); } catch (e) { return []; } };
const norm = (s) => String(s).toLowerCase().replace(/\[[^\]]*\]|\([^)]*\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();

function parse(text, rank) {
  const ls = text.split("\n").map((l) => l.trim()), out = [];
  for (let i = 0; i < ls.length; i++) {
    if (!ls[i].startsWith("#EXTINF")) continue;
    const attrs = {}; for (const m of ls[i].matchAll(/([\w-]+)="([^"]*)"/g)) attrs[m[1]] = m[2];
    let j = i + 1, needsHeaders = false;
    while (j < ls.length && ls[j].startsWith("#")) { if (/^#EXT(VLCOPT|HTTP)/.test(ls[j])) needsHeaders = true; j++; }
    const rawName = ls[i].split(",").pop().trim();
    out.push({ rawName, name: rawName.replace(/[ⓎⒼⓈⒹ]/g, "").replace(/\s+/g, " ").trim(), group: attrs["group-title"] || "", logo: attrs["tvg-logo"] || "", tvg: attrs["tvg-id"] || "", lang: attrs["tvg-language"] || "", url: ls[j] || "", needsHeaders, rank });
  }
  return out;
}
function usable(c) {
  if (SYMBOLS.test(c.rawName) || c.needsHeaders || !c.name || !c.url.startsWith("https://")) return false;
  if (/geo-?blocked/i.test(c.rawName)) return false;
  return !BLOCK.some((b) => c.url.toLowerCase().includes(b));
}
function category(c) {
  const t = (c.name + " " + c.group).toLowerCase();
  if (/news|info|journal|tagesschau|welt\b|euronews|france 24|dw\b/.test(t)) return "News";
  if (/sport|racing|football|soccer|motor|stadium|tennis|golf|cricket/.test(t)) return "Sports";
  if (/music|mtv|deluxe|hits|vh1|radio|schlager|lounge/.test(t)) return "Music";
  if (/kids|junior|cartoon|clan|super3|disney|boomerang|nick/.test(t)) return "Kids";
  if (/doc|nature|science|nasa|discovery|history|geo|planet|space/.test(t)) return "Docs & Science";
  return COUNTRIES.includes(c.group) ? c.group : null;
}
const get = (url, headers = {}) => fetch(url, { headers: Object.assign({ Origin: ORIGIN, "User-Agent": "Mozilla/5.0 (stream channel check)" }, headers), redirect: "follow", signal: AbortSignal.timeout(12000) });
const corsOk = (r) => { const h = r.headers.get("access-control-allow-origin"); return h === "*" || h === ORIGIN; };
async function testStream(url) {
  try {
    let r = await get(url);
    if (!r.ok) return "status " + r.status;
    if (!corsOk(r)) return "blocked for websites (no CORS)";
    let text = await r.text(), base = r.url;
    if (!text.startsWith("#EXTM3U")) return "not an HLS playlist";
    if (/#EXT-X-STREAM-INF/.test(text)) {
      const ls = text.split("\n"), i = ls.findIndex((l) => l.startsWith("#EXT-X-STREAM-INF")), v = ls.slice(i + 1).find((l) => l.trim() && !l.startsWith("#"));
      if (!v) return "empty playlist";
      r = await get(new URL(v.trim(), base).href);
      if (!r.ok) return "variant status " + r.status;
      if (!corsOk(r)) return "variant blocked (no CORS)";
      text = await r.text(); base = r.url;
    }
    if (/#EXT-X-KEY:METHOD=(?!NONE)/.test(text)) return "encrypted";
    const seg = text.split("\n").find((l) => l.trim() && !l.startsWith("#"));
    if (!seg) return "no segments";
    const sr = await get(new URL(seg.trim(), base).href, { Range: "bytes=0-1023" });
    if (sr.status !== 200 && sr.status !== 206) return "segment status " + sr.status;
    if (!corsOk(sr)) return "segments blocked (no CORS)";
    try { await sr.body.cancel(); } catch (e) {}
    return "ok";
  } catch (e) { return "unreachable"; }
}
const slug = (s, used) => { let id = s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "channel"; while (used.has(id)) id += "-2"; used.add(id); return id; };

// ---------- read the playlists ----------
const generic = [], lookup = [];
let rank = 0;
for (const l of lines("scripts/channel-sources.txt")) {
  if (!l || l.startsWith("#")) continue;
  const isLookup = l.startsWith("lookup:"), url = l.replace(/^lookup:\s*/, ""), r = rank++;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) { say("Could not read " + url + " (status " + res.status + ")"); continue; }
    const list = parse(await res.text(), r);
    (isLookup ? lookup : generic).push(...list); say("Read " + list.length + " entries from " + url);
  } catch (e) { say("Could not read " + url); }
}
if (!generic.length && !lookup.length) { console.error("No channels found. channels.json left unchanged."); process.exit(1); }
const pool = generic.concat(lookup).filter(usable).sort((a, b) => a.rank - b.rank);

const out = [], usedIds = new Set(), usedNames = new Set(), count = {};
// ---------- 1. the channels you asked for ----------
let section = "News";
for (const l of lines("scripts/wanted-channels.txt")) {
  if (!l) continue;
  if (l.startsWith("##")) { section = l.replace(/^#+\s*/, ""); continue; }
  if (l.startsWith("#")) continue;
  let mark = ""; const line = l.replace(/\[(english|any)\]\s*$/i, (m, g) => { mark = g.toLowerCase(); return ""; });
  const names = line.split("|").map((s) => s.trim()).filter(Boolean), display = names[0], keys = names.map(norm);
  const cands = pool.filter((c) => {
    const n = norm(c.name);
    if (!keys.some((k) => n === k || n.startsWith(k + " "))) return false;
    if (mark === "any") return true;
    return !NON_EN.test(c.name) && (mark !== "english" || isEnglish(c));
  });
  let done = false, why = [];
  for (const c of cands.slice(0, TRIES)) {
    const r = await testStream(c.url);
    if (r === "ok") {
      const e = { id: slug(display, usedIds), name: display, category: section, src: c.url };
      if (c.logo) e.logo = c.logo; if (c.tvg) e.epg = c.tvg.split("@")[0];
      out.push(e); usedNames.add(norm(display)); count[section] = (count[section] || 0) + 1; done = true; say("OK        " + display); break;
    }
    why.push(r);
  }
  if (!done) say((cands.length ? "FAILED    " : "NOT FOUND ") + display + (why.length ? "  (" + [...new Set(why)].join(", ") + ")" : ""));
}

// ---------- 2. fill the rows with extra working channels ----------
const cands = [], seen = new Set();
for (const c of generic.filter(usable).filter((c) => EN_GROUPS.test(c.group) && !NON_EN.test(c.name)).sort((a, b) => a.rank - b.rank)) {
  const cat = category(c); if (!cat || usedNames.has(norm(c.name))) continue;
  const key = c.name.toLowerCase() + "|" + c.url; if (seen.has(key)) continue; seen.add(key);
  cands.push(Object.assign(c, { cat }));
}
say("Extra candidates: " + cands.length);
const results = new Array(cands.length), reasons = {};
let next = 0;
await Promise.all(Array.from({ length: 10 }, async () => {
  while (next < cands.length) { const i = next++; results[i] = await testStream(cands[i].url); reasons[results[i]] = (reasons[results[i]] || 0) + 1; }
}));
say("Extra test results: " + JSON.stringify(reasons));
for (let i = 0; i < cands.length && out.length < MAX_TOTAL; i++) {
  if (results[i] !== "ok") continue;
  const c = cands[i]; if ((count[c.cat] || 0) >= MAX_PER_CAT || usedNames.has(norm(c.name))) continue;
  count[c.cat] = (count[c.cat] || 0) + 1; usedNames.add(norm(c.name));
  const e = { id: slug(c.name, usedIds), name: c.name, category: c.cat, src: c.url };
  if (c.logo) e.logo = c.logo; if (c.tvg) e.epg = c.tvg.split("@")[0];
  out.push(e);
}
const order = ["News", "Sports", "Music", "Kids", "Docs & Science", "Entertainment"].concat(COUNTRIES);
out.sort((a, b) => (order.indexOf(a.category) < 0 ? 99 : order.indexOf(a.category)) - (order.indexOf(b.category) < 0 ? 99 : order.indexOf(b.category)));
say("Working channels kept: " + out.length + " " + JSON.stringify(count));
fs.writeFileSync("scripts/last-channels.txt", "Last run: " + new Date().toISOString() + "\n\n" + log.join("\n") + "\n");
if (out.length < 5) { console.error("Too few working channels. channels.json left unchanged."); process.exit(1); }
fs.writeFileSync("channels.json", JSON.stringify(out, null, 1));
