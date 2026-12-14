# Maintaining BackOS Web

For maintainers. Contributors: see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Branches and who can do what

| Branch / ref | Direct push | How it changes                                                     |
| ------------ | ----------- | ------------------------------------------------------------------ |
| `main`       | nobody      | Pull request from `develop` (merge commit) or from a `hotfix/*`    |
| `develop`    | nobody      | Pull request from a contributor's branch or fork                   |
| tags `v*`    | maintainers | Created on `main` to publish a desktop release                     |

Protections are GitHub **rulesets** (Settings > Rules > Rulesets). Recreate them from this list if needed.

### Ruleset "main" (target: branch `main`)

- Restrict deletions; block force pushes.
- Require a pull request before merging: 1 approval, dismiss stale approvals on new commits, require approval
  of the most recent push, require conversation resolution, require review from Code Owners.
- Require status checks (strict): `Lint + typecheck`, `Build Next.js`, `Image Docker (build seul)`,
  `Check target branch`.
- Bypass list: repository admins, **for pull requests only** (so even an admin goes through a pull request).

### Ruleset "develop" (target: branch `develop`)

Same as `main`, **without** `Check target branch` (that check only runs for pull requests into `main`, so
requiring it here would block every pull request forever).

### Ruleset "release tags" (target: tags `v*`)

- Restrict creations, updates and deletions.
- Bypass list: maintainers only.

Pushing a `v*.*.*` tag runs the release workflow, which builds the Windows installer and publishes a public
GitHub Release. Anyone who can create such a tag can publish software under the project's name, which is why
tags are restricted.

### Repository settings

- Settings > General > Pull Requests: allow merge commits and squash merging; enable "Automatically delete
  head branches".
- Settings > Actions > General: require approval for workflow runs from all outside collaborators; default
  workflow permissions: read-only.
- Settings > Code security: Dependabot alerts, secret scanning with push protection, private vulnerability
  reporting.

While there is a single maintainer, an approval cannot come from the author of the pull request: keep the
admin bypass (pull requests only) until a second maintainer joins, then remove it.

## Merging

- Contributor pull request into `develop`: **squash and merge** (one clean commit, conventional title).
- `develop` into `main`: **create a merge commit**. Never squash: it makes the two branches diverge.

## Reviewing a feature that has two halves

A feature lives in this repository and in BackOS-API under the same name. Before merging a half:

1. The pull request links its counterpart (or an issue for it) in "Back end counterpart".
2. Folder, manifest `name` and server feature name are identical.
3. The endpoints the screens use are documented in the back-end pull request or README.
4. Label the pull request `needs-back` or `needs-front` if the other half does not exist yet.

Before promoting `develop` to `main`, list the features merged since the last release and check that each one
has both halves. A half-finished feature is harmless (it stays invisible) but must not be announced.

## Releasing

1. Promote `develop` to `main` with a pull request (merge commit) once the checks are green.
2. Do a dry run: Actions > "Release application de bureau" > Run workflow on `main`, and test the installer
   on a clean Windows PC.
3. Tag and push: `git tag -a vX.Y.Z -m "..."`, then `git push origin vX.Y.Z`.

Details: [04-publishing-a-release.md](04-publishing-a-release.md). Keep the same `MAJOR.MINOR` as the back end.
