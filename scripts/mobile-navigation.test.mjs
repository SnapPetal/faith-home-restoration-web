import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../site/css/site.css", import.meta.url), "utf8");
const header = readFileSync(new URL("../site/partials/header.html", import.meta.url), "utf8");

test("collapsed navigation suppresses desktop underlines at Bootstrap lg breakpoint", () => {
  assert.match(header, /navbar-expand-lg/);
  assert.match(css, /@media\s*\(max-width:\s*991\.98px\)\s*\{\s*\/\*[\s\S]*?\*\/\s*\.navbar \.nav-link-custom::before\s*\{\s*display:\s*none;/);
  assert.match(css, /\.nav-link-custom\.active\s*\{[\s\S]*?background-color:/);
});
test("desktop underlines remain separate from Bootstrap dropdown caret", () => {
  assert.match(css, /\.nav-link-custom\.active::before\s*\{\s*width:\s*60%;/);
  assert.doesNotMatch(css, /\.nav-link-custom(?::hover|:focus|\.active)?::after/);
  assert.match(header, /dropdown-toggle/);
});
