import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");
const port = Number(process.env.PORT || 3000);

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".xml": "application/xml; charset=utf-8",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
  ".webmanifest": "application/manifest+json",
};

function requestPath(url) {
  const decoded = decodeURIComponent(url.split("?")[0]);
  if (path.extname(decoded)) return decoded;
  if (decoded.endsWith("/")) return `${decoded}index.html`;
  return `${decoded}/index.html`;
}

function safeFile(urlPath) {
  const file = path.normalize(path.join(distDir, urlPath));
  if (!file.startsWith(distDir)) return null;
  return file;
}

const server = createServer(async (request, response) => {
  const urlPath = requestPath(request.url || "/");
  const file = safeFile(urlPath);
  try {
    if (!file) throw new Error("invalid path");
    const info = await stat(file);
    if (!info.isFile()) throw new Error("not a file");
    response.writeHead(200, {
      "Content-Type": types[path.extname(file)] || "application/octet-stream",
    });
    createReadStream(file).pipe(response);
  } catch {
    const missing = path.join(distDir, "404.html");
    response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    createReadStream(missing).pipe(response);
  }
});

server.listen(port, () => {
  console.log(`Faith Home site available at http://localhost:${port}`);
});
