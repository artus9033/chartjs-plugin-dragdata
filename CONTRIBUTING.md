# Contributing

## Setup

Use the Node.js version in [`.nvmrc`](.nvmrc), then:

```bash
pnpm install
```

This also downloads the browsers of the E2E tests and installs the git hooks.

## Making a change

- The plugin is in `src/`. Add or update tests with it: see [tests/README.md](tests/README.md).
- The documentation site is in `docs/` and its live demos are in `demos/`. To add a demo, see [demos/README.md](demos/README.md). To preview the site:

  ```bash
  pnpm docs:dev
  ```

- If the change affects the published package, describe it for the changelog and commit the generated file (see [.changeset/README.md](.changeset/README.md)):

  ```bash
  pnpm changeset
  ```

  Add one changeset for each change a user can notice, also for a fix that comes along with a feature, each with its own bump. While version 3 is a release candidate, add a matching entry to [What's new in v3](docs/guide/whats-new-in-v3.mdx) as well.

## Before you push

```bash
pnpm check
```

It type-checks, lints, runs knip, builds the plugin, runs the unit and integration tests and builds the documentation. The pre-push hook runs it as well, together with `pnpm audit`. To also run the E2E tests in Chrome:

```bash
pnpm check:all
```

## Commits and pull requests

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), e.g. `fix: keep the tooltip on the dragged point`. The commit hook rejects other messages, and lines longer than 100 characters.

Open the pull request against `master` and fill in the [template](.github/pull_request_template.md).
