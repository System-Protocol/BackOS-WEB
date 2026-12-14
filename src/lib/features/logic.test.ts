import assert from "node:assert/strict";
import test from "node:test";
import {
  enabledFeatureNames,
  featureHref,
  featureNavItems,
  findFeature,
  isFeatureAvailable,
  parseFeaturesResponse,
} from "./logic.ts";

const registry = [
  { name: "alpha", title: "Alpha", nav: { icon: "A" }, requiresAnyPermission: ["alpha.read"] },
  { name: "beta", title: "Beta", nav: { icon: "B" } },
  { name: "gamma", title: "Gamma" }, // no navigation entry
];

test("reads what the server reports", () => {
  const list = parseFeaturesResponse({
    features: [
      { name: "alpha", description: "Alpha feature", enabled: true },
      { name: "beta", description: "Beta feature", enabled: false },
    ],
  });

  assert.deepEqual(list, [
    { name: "alpha", description: "Alpha feature", enabled: true },
    { name: "beta", description: "Beta feature", enabled: false },
  ]);
});

test("an answer it does not understand means no feature, never an error", () => {
  for (const raw of [undefined, null, "", "<html>502 Bad Gateway</html>", 42, {}, { features: "nope" }, { features: null }]) {
    assert.deepEqual(parseFeaturesResponse(raw), []);
  }
});

test("skips the entries that are not usable and is strict about 'enabled'", () => {
  const list = parseFeaturesResponse({
    features: [
      null,
      "text",
      { description: "no name" },
      { name: "", enabled: true },
      { name: "alpha", enabled: "true" }, // not a boolean: not enabled
      { name: "beta", enabled: true },
    ],
  });

  assert.deepEqual(list, [
    { name: "alpha", description: "", enabled: false },
    { name: "beta", description: "", enabled: true },
  ]);
});

test("lists the names that are switched on", () => {
  const enabled = enabledFeatureNames([
    { name: "alpha", description: "", enabled: true },
    { name: "beta", description: "", enabled: false },
  ]);

  assert.deepEqual([...enabled], ["alpha"]);
});

test("a feature is available only when this front end has it AND the server runs it", () => {
  const enabled = new Set(["alpha", "unknown-here"]);

  assert.equal(isFeatureAvailable(registry, enabled, "alpha"), true);
  assert.equal(isFeatureAvailable(registry, enabled, "beta"), false, "installed here, but off on the server");
  assert.equal(isFeatureAvailable(registry, enabled, "unknown-here"), false, "on in the server, absent from this front end");
});

test("builds the navigation entries of the available features only", () => {
  const items = featureNavItems(registry, new Set(["alpha", "gamma"]));

  assert.deepEqual(items, [
    {
      id: "feature:alpha",
      label: "Alpha",
      href: "/features/alpha",
      icon: "A",
      requiresAnyPermission: ["alpha.read"],
    },
  ]);
});

test("a feature without a permission requirement has none on its navigation entry", () => {
  const [item] = featureNavItems(registry, new Set(["beta"]));

  assert.equal(item.label, "Beta");
  assert.equal("requiresAnyPermission" in item, false);
});

test("nothing is contributed while the server has not answered", () => {
  assert.deepEqual(featureNavItems(registry, new Set()), []);
});

test("finds a feature by name, and where it is served", () => {
  assert.equal(findFeature(registry, "beta")?.title, "Beta");
  assert.equal(findFeature(registry, "nope"), undefined);
  assert.equal(featureHref("my-feature"), "/features/my-feature");
});
