import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

app.disable("x-powered-by");

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get(["/home", "/home/"], (_req, res) => {
  res.redirect(302, "/");
});

app.get(["/movie", "/movie/"], (req, res) => {
  const id = typeof req.query.id === "string" ? req.query.id : "";
  if (id) return res.redirect(302, `/watch/?id=${encodeURIComponent(id)}`);
  return res.redirect(302, "/discover/");
});

// Redirect /f/<id> without trailing slash or fallback to /movie/?id=<id>
app.get("/f/:id", (req, res, next) => {
  const safeId = req.params.id;
  if (!safeId || safeId.includes("..") || safeId.includes("/") || safeId.includes("\\")) {
    return next();
  }
  const indexPath = path.join(__dirname, "f", safeId, "index.html");
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  return res.redirect(302, `/movie/?id=${encodeURIComponent(safeId)}`);
});

// Serve static assets and directory index.html files
app.use(
  express.static(__dirname, {
    dotfiles: "ignore",
    index: "index.html",
    extensions: ["html"],
    setHeaders: (res, filePath) => {
      if (/\.(html|css|js|json)$/i.test(filePath) || filePath.endsWith("sw.js")) {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
      } else if (/\.(jpg|jpeg|png|webp|svg|ico)$/i.test(filePath)) {
        res.setHeader("Cache-Control", "public, max-age=604800");
      }
    },
  })
);

// 404 fallback using the imported 404.html
app.use((req, res) => {
  const fm = req.path.match(/^\/f\/([^/]+)\/?$/);
  if (fm) {
    return res.redirect(302, `/movie/?id=${encodeURIComponent(fm[1])}`);
  }
  const notFoundPath = path.join(__dirname, "404.html");
  if (fs.existsSync(notFoundPath)) {
    return res.status(404).sendFile(notFoundPath);
  }
  return res.status(404).send("Page not found");
});

app.listen(PORT, HOST, () => {
  console.log(`str▶eam server listening on http://${HOST}:${PORT}`);
});
