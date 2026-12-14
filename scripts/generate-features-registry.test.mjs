import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { generate, listFeatureFolders, renderRegistry } from "./generate-features-registry.mjs";

/** A fake repository root with src/features/<folder>/<file> files. */
function fixture(tree) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "backos-front-features-"));
  fs.mkdirSync(path.join(root, "src", "features"), { recursive: true });
  for (const [folder, files] of Object.entries(tree)) {
    fs.mkdirSync(path.join(root, "src", "features", folder), { recursive: true });
    for (const [file, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(root, "src", "features", folder, file), content);
    }
  }
  return root;
}
const manifest = (name) => `export default defineFrontFeature({ name: "${name}", title: "T", description: "D", Page });\n`;

test("finds every folder with a manifest, sorted by name", () => {
  const root = fixture({ zeta: { "feature.ts": manifest("zeta") }, alpha: { "feature.tsx": manifest("alpha") } });

  assert.deepEqual(listFeatureFolders(path.join(root, "src", "features")), [
    { name: "alpha", manifest: "feature" },
    { name: "zeta", manifest: "feature" },
  ]);
});

test("ignores helper folders, folders without code, and a missing features folder", () => {
  const root = fixture({
    alpha: { "feature.ts": manifest("alpha") },
    _shared: { "helpers.ts": "export {};" },
    notes: { "README.md": "# docs only" },
  });

  assert.deepEqual(listFeatureFolders(path.join(root, "src", "features")).map((f) => f.name), ["alpha"]);
  assert.deepEqual(listFeatureFolders(path.join(root, "nope")), []);
});

test("refuses a folder that has code but no manifest", () => {
  const root = fixture({ orphan: { "OrphanPage.tsx": "export default null;" } });

  assert.throws(() => listFeatureFolders(path.join(root, "src", "features")), /src\/features\/orphan\/ has no feature\.ts/);
});

test("refuses a manifest whose name differs from its folder", () => {
  const root = fixture({ alpha: { "feature.ts": manifest("beta") } });

  assert.throws(() => listFeatureFolders(path.join(root, "src", "features")), /named "beta".*identical/);
});

test("refuses a folder name that is not kebab-case", () => {
  const root = fixture({ MyFeature: { "feature.ts": manifest("MyFeature") } });

  assert.throws(() => listFeatureFolders(path.join(root, "src", "features")), /kebab-case/);
});

test("renders an empty registry, and one that imports each feature", () => {
  assert.match(renderRegistry([]), /FRONT_FEATURES: readonly FrontFeature\[\] = \[\];/);

  const text = renderRegistry([{ name: "alpha", manifest: "feature" }, { name: "beta", manifest: "feature" }]);
  assert.match(text, /import feature0 from "\.\/alpha\/feature";/);
  assert.match(text, /import feature1 from "\.\/beta\/feature";/);
  assert.match(text, /= \[feature0, feature1\];/);
});

test("writes the registry once, and leaves the file alone when nothing changed", () => {
  const root = fixture({ alpha: { "feature.ts": manifest("alpha") } });
  const target = path.join(root, "src", "features", "registry.generated.ts");

  assert.deepEqual(generate(root), { features: ["alpha"], changed: true });
  const first = fs.statSync(target).mtimeMs;

  assert.deepEqual(generate(root), { features: ["alpha"], changed: false });
  assert.equal(fs.statSync(target).mtimeMs, first);
});
