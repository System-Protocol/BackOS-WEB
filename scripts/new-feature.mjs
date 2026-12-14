#!/usr/bin/env node
/**
 * `pnpm feature:new <name>` creates the skeleton of the FRONT END half of an optional feature in
 * `src/features/<name>/`: its manifest, a first screen and a README.
 *
 * The name must be the one of the back end feature (`src/features/<name>/` in the back end, created
 * there with `pnpm feature:new <name>`): the server reports which features are on by that name.
 *
 * The skeleton is "red until you finish it": its test fails while a TODO is left in the manifest.
 * Conventions: src/features/README.md.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { generate } from "./generate-features-registry.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NAME_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export const toPascalCase = (name) => name.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join("");

/** Returns an error message, or null when the name can be used. */
export function validateName(name, root = ROOT) {
  if (!name) return "Missing name. Usage: pnpm feature:new <name>   (for example: pnpm feature:new my-feature)";
  if (!NAME_PATTERN.test(name)) {
    return `"${name}" is not a valid name: use kebab-case (lowercase letters, digits and single dashes, starting with a letter).`;
  }
  if (name === "all") return '"all" is reserved: it enables every feature in ENABLED_FEATURES on the server.';
  if (fs.existsSync(path.join(root, "src", "features", name))) return `src/features/${name}/ already exists.`;
  return null;
}

/** The files of the skeleton, as { fileName: content }. */
export function render(name) {
  const Pascal = toPascalCase(name);

  return {
    "feature.ts": `import { defineFrontFeature } from "@/lib/features/define-feature";
import ${Pascal}Page from "./${Pascal}Page";

// The name MUST be the one of the back end feature: the server reports which features are on by name.
export default defineFrontFeature({
  name: "${name}",
  title: "TODO: title",
  description: "TODO: say in one sentence what ${name} adds.",
  // Remove \`nav\` for a feature that has no screen of its own.
  nav: { icon: "◇" },
  // The permission keys declared by the back end feature (\`<name>.read\`...). Without this line,
  // everybody who is signed in can open the page.
  requiresAnyPermission: ["${name}.read"],
  Page: ${Pascal}Page,
});
`,

    [`${Pascal}Page.tsx`]: `"use client";

import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import type { FeaturePageProps } from "@/lib/features/define-feature";

/**
 * Served at /features/${name} (and below). \`path\` is what follows in the address:
 * [] for /features/${name}, ["abc"] for /features/${name}/abc.
 */
export default function ${Pascal}Page({ path }: FeaturePageProps) {
  return (
    <div className="space-y-6">
      <PageHeader title="TODO: title" description="TODO: description" />
      <Card>
        <CardHeader>
          <CardTitle>It works</CardTitle>
        </CardHeader>
        <CardBody>
          <p className="text-sm text-muted-foreground">Path: /{path.join("/")}</p>
        </CardBody>
      </Card>
    </div>
  );
}
`,

    "feature.test.ts": `import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

// Red until you have replaced every TODO of the manifest, so that a feature is never shipped with
// placeholder text.
test("the manifest of ${name} has no placeholder left", () => {
  const manifest = fs.readFileSync(new URL("./feature.ts", import.meta.url), "utf8");
  assert.doesNotMatch(manifest, /TODO/);
});
`,

    "README.md": `# ${name}

TODO: what this feature does, in a few sentences, and who it is for.

It is the front end half of the \`${name}\` feature of the back end. The server decides whether it is
on (\`ENABLED_FEATURES=${name}\`); this folder holds the screens.

## Screens

| Address | Shows |
| ------- | ----- |
| \`/features/${name}\` | TODO |

## Permissions

| Permission | Needed for |
| ---------- | ---------- |
| \`${name}.read\` | Opening the screens (declared by the back end feature) |
`,
  };
}

/** Writes the skeleton, updates the registry, returns the list of the files created. */
export function scaffold(name, root = ROOT) {
  const error = validateName(name, root);
  if (error) throw new Error(error);

  const dir = path.join(root, "src", "features", name);
  fs.mkdirSync(dir, { recursive: true });

  const created = [];
  for (const [file, content] of Object.entries(render(name))) {
    fs.writeFileSync(path.join(dir, file), content);
    created.push(path.join("src", "features", name, file).replace(/\\/g, "/"));
  }
  generate(root);
  return created;
}

function main() {
  const name = process.argv[2];
  try {
    const created = scaffold(name);
    console.log(`\nFeature "${name}" created:\n${created.map((file) => `  ${file}`).join("\n")}\n`);
    console.log("Next steps:");
    console.log(`  1. Make sure the back end has a feature named "${name}" (pnpm feature:new ${name} there).`);
    console.log(`  2. Open src/features/${name}/feature.ts and replace every TODO.`);
    console.log("  3. Switch the feature on in the back end (ENABLED_FEATURES), then run `pnpm dev`.");
    console.log(`  4. The screens are at /features/${name}. \`pnpm test\` stays red until the TODOs are gone.`);
    console.log('  5. Open your pull request and choose "New feature".\n');
  } catch (error) {
    console.error(`\n${error.message}\n`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
