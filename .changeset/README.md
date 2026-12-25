# Changesets

Every pull request that changes the published package adds a changeset describing the change for the changelog:

```bash
pnpm changeset
```

Pick the semver bump (`major` for breaking changes, `minor` for features, `patch` for fixes) and write a short, user-facing summary. On every push to `master`, the [release workflow](../.github/workflows/release.yml) opens or updates the release pull request ("chore: release", or "chore: release (rc)" in pre-release mode) that bumps the version and updates `CHANGELOG.md`; merging it publishes the package to npm.

## Release candidates

The repository is in pre-release mode ([pre.json](pre.json)): releases are versioned `3.0.0-rc.0`, `3.0.0-rc.1`, … and published under the `rc` tag on npm, so `latest` keeps pointing at the last stable version. To release the stable version, run `pnpm changeset pre exit` and merge the result; the next release pull request then publishes it as `latest`. `pnpm changeset pre enter <tag>` starts a new series of pre-releases.

While in pre-release mode, the install commands and CDN URLs in `README.md` and `docs/guide/getting-started.mdx` name the `rc` tag: switch them back (and drop the sentence about the release candidate) when leaving it.

Do not merge the release pull request before every pull request of v3 is on `master`: until the first `major` changeset is there, it would publish `2.3.2-rc.0`.

## One-time setup

- On npm, add a [trusted publisher](https://docs.npmjs.com/trusted-publishers) for the package: this repository, workflow `release.yml`, no environment.
- On GitHub, enable "Allow GitHub Actions to create and approve pull requests" (Settings → Actions → General).
- No workflow starts on the release pull request, as `GITHUB_TOKEN` creates it. To check it, run the "Continuous Integration" workflow by hand on the branch `changeset-release/master`.
