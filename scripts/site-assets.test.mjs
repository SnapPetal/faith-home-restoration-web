import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("built pages version the script URL while retaining its stable asset path", () => {
  execFileSync(process.execPath, ["scripts/build-site.mjs"], { cwd: root });
  const source = readFileSync(path.join(root, "site/js/site.js"));
  const hash = createHash("sha256").update(source).digest("hex").slice(0, 16);
  const url = `/js/site.js?v=${hash}`;
  assert.deepEqual(readFileSync(path.join(root, "dist/js/site.js")), source);
  const pages = readdirSync(path.join(root, "dist"), {
    recursive: true,
  }).filter((file) => file.endsWith(".html"));
  assert.ok(pages.length >= 10);
  for (const page of pages) {
    const html = readFileSync(path.join(root, "dist", page), "utf8");
    assert.ok(html.includes(`defer src="${url}"`), page);
    assert.ok(!html.includes('src="/js/site.js"'), page);
  }
});
