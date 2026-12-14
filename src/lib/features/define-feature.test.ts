import assert from "node:assert/strict";
import test from "node:test";
import { defineFrontFeature, type FrontFeature } from "./define-feature.ts";

const Page = () => null;

const valid = (overrides: Partial<FrontFeature> = {}): FrontFeature => ({
  name: "demo-board",
  title: "Demo board",
  description: "A demo feature",
  Page,
  ...overrides,
});

test("accepts a valid manifest and freezes it", () => {
  const feature = defineFrontFeature(valid({ nav: { icon: "◇" }, requiresAnyPermission: ["demo-board.read"] }));

  assert.equal(feature.name, "demo-board");
  assert.equal(Object.isFrozen(feature), true);
});

for (const [label, overrides] of [
  ["an upper-case name", { name: "DemoBoard" }],
  ["a name that starts with a digit", { name: "1demo" }],
  ["a name with a double dash", { name: "demo--board" }],
  ["the reserved name 'all'", { name: "all" }],
  ["an empty title", { title: "  " }],
  ["an empty description", { description: "" }],
  ["an empty icon", { nav: { icon: " " } }],
  ["an empty permission list", { requiresAnyPermission: [] }],
  ["a permission that is not a string", { requiresAnyPermission: [42 as unknown as string] }],
  ["a Page that is not a component", { Page: "x" as unknown as FrontFeature["Page"] }],
] as const) {
  test(`rejects ${label}`, () => {
    assert.throws(() => defineFrontFeature(valid(overrides as Partial<FrontFeature>)), /Invalid feature/);
  });
}

test("the error names the feature", () => {
  assert.throws(() => defineFrontFeature(valid({ title: "" })), /Invalid feature "demo-board": `title` is required/);
});
