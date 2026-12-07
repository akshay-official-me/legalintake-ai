// Serves the static export with the same response headers Cloudflare Pages sends (public/_headers),
// so the browser tests run under the real Content-Security-Policy.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const headers = Object.fromEntries(
  readFileSync("public/_headers", "utf8").split("\n").filter((l) => /^\s+\S+:/.test(l)).map((l) => {
    const i = l.indexOf(":");
    return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
  }),
);
const types = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml", ".woff2": "font/woff2" };

createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, "http://localhost").pathname));
  if (path.endsWith("/")) path += "index.html";
  else if (!extname(path)) path += "/index.html";
  try {
    const body = await readFile(join("out", path));
    res.writeHead(200, { ...headers, "Content-Type": types[extname(path)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404, { ...headers, "Content-Type": types[".html"] }).end(await readFile("out/404.html").catch(() => "Not found"));
  }
}).listen(4421);
