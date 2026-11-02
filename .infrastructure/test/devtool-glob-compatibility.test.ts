import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import * as path from "node:path";

// Exercise the coverage dependency actually used by Jest, without depending on
// a package-manager layout or installing another copy just for this test.
let coverageRequire = createRequire(__filename);
for (const dependency of [
  "jest",
  "@jest/core",
  "@jest/transform",
  "babel-plugin-istanbul",
]) {
  coverageRequire = createRequire(coverageRequire.resolve(dependency));
}
const TestExclude = coverageRequire("test-exclude") as new (options: {
  cwd: string;
  extension: string[];
  include: string[];
  exclude: string[];
}) => {
  globSync(): string[];
  glob(): Promise<string[]>;
  shouldInstrument(filename: string): boolean;
};

test("coverage discovers multiple extensions and preserves exclusions", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "faith-coverage-glob-"));
  try {
    for (const filename of [
      "src/index.js",
      "src/nested/component.ts",
      "src/.hidden.js",
      "src/generated/skip.js",
      "src/generated/keep.ts",
      "test/skip.js",
      "node_modules/vendor/skip.js",
    ]) {
      const fullPath = path.join(cwd, filename);
      mkdirSync(path.dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, "export {};\n");
    }
    const exclude = new TestExclude({
      cwd,
      extension: [".js", ".ts"],
      include: ["src/**"],
      exclude: ["**/generated/**", "!**/generated/keep.ts"],
    });
    const expected = [
      "src/.hidden.js",
      "src/generated/keep.ts",
      "src/index.js",
      "src/nested/component.ts",
    ];
    expect(exclude.globSync().sort()).toEqual(expected);
    expect((await exclude.glob()).sort()).toEqual(expected);
    expect(
      exclude.shouldInstrument(path.join(cwd, "src/generated/skip.js")),
    ).toBe(false);
    expect(exclude.shouldInstrument(path.resolve(cwd, "../outside.js"))).toBe(
      false,
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
