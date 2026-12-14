import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { render, scaffold, toPascalCase, validateName } from "./new-feature.mjs";

function fakeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "backos-front-newfeature-"));
  fs.mkdirSync(path.join(root, "src", "features"), { recursive: true });
  return root;
}

test("converts the name for code", () => {
  assert.equal(toPascalCase("my-feature"), "MyFeature");
  assert.equal(toPascalCase("planning"), "Planning");
});

test("validateName accepts a free kebab-case name and refuses the rest", () => {
  const root = fakeRoot();
  assert.equal(validateName("my-feature", root), null);
  assert.match(validateName("", root), /Missing name/);
  assert.match(validateName("MyFeature", root), /kebab-case/);
  assert.match(validateName("all", root), /reserved/);

  fs.mkdirSync(path.join(root, "src", "features", "taken"));
  assert.match(validateName("taken", root), /already exists/);
});

test("the skeleton carries the name everywhere", () => {
  const files = render("demo-board");

  assert.deepEqual(Object.keys(files).sort(), ["DemoBoardPage.tsx", "README.md", "feature.test.ts", "feature.ts"]);
  assert.match(files["feature.ts"], /name: "demo-board"/);
  assert.match(files["feature.ts"], /requiresAnyPermission: \["demo-board\.read"\]/);
  assert.match(files["DemoBoardPage.tsx"], /export default function DemoBoardPage/);
  assert.match(files["DemoBoardPage.tsx"], /^"use client";/);
});

test("scaffold writes the files, registers the feature, and refuses to overwrite", () => {
  const root = fakeRoot();
  const created = scaffold("my-feature", root);

  assert.equal(created.length, 4);
  assert.ok(fs.existsSync(path.join(root, "src", "features", "my-feature", "feature.ts")));
  assert.match(fs.readFileSync(path.join(root, "src", "features", "registry.generated.ts"), "utf8"), /my-feature\/feature/);
  assert.throws(() => scaffold("my-feature", root), /already exists/);
});
