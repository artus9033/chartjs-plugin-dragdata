# AGENTS.md

chartjs-plugin-dragdata is a Chart.js plugin (Chart.js 3.9.1+ and 4) that lets users drag data points to change their values. It is written in TypeScript and published to npm as bundles built with Rollup, with no dependency besides Chart.js.

## Layout

| Path                 | Contents                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/`               | the plugin: `plugin.ts` (hooks, event listeners), `util/` (drag logic), `types/` (public types)             |
| `demos/`             | one module per live demo and their registry `index.ts`; used by the documentation site and by the E2E tests |
| `docs/`              | the Rspress documentation site: `guide/*.mdx`, `_components/Demo.tsx`; configured in `rspress.config.mts`   |
| `tests/unit/`        | Vitest, single functions of `src/util` and the event listeners of `plugin.ts`                               |
| `tests/integration/` | Vitest, real charts dragged with DOM events in jsdom, also through react-chartjs-2 and vue-chartjs          |
| `tests/e2e/`         | Playwright, the demos dragged in real browsers and compared with screenshots                                |
| `scripts/`           | the E2E coverage report                                                                                     |
| `.changeset/`        | pending changelog entries                                                                                   |

`tests/README.md` describes the test suite in detail, `demos/README.md` how to add a demo.

## Commands

```bash
pnpm check
pnpm check:all
pnpm test:unit dragStartCallback
pnpm test:unit updateData -t "onDrag"
pnpm test:integration chartjs/dragging
pnpm build
pnpm test:e2e:base tests/e2e/interaction.spec.ts --project=Chrome -g "bar chart"
pnpm docs:dev
pnpm docs:build
pnpm lint:fix
```

- `check` type-checks, lints, runs knip, builds, runs the unit and integration tests and builds the docs (with dead-link checking). Run it before finishing any change.
- `check:all` adds the E2E tests in Chrome.
- The E2E tests run on `dist/test/` and `tests/integration/package` on the bundles in `dist/`, which only `build` updates: rebuild after changing `src/` or `demos/`.

## Conventions

- Commits follow Conventional Commits and are checked by commitlint: header at most 100 characters (aim for 72), body lines at most 100, subject not capitalised and without a full stop.
- A change that affects the published package needs a changeset: add a file like the ones in `.changeset/` (`pnpm changeset` is interactive) with a `patch`, `minor` or `major` bump and a user-facing summary.
- Every user-visible change gets its own changeset, also a fix or a changed default that rides along with a feature: one file per change, each with its own bump. While v3 is a release candidate (`.changeset/pre.json`), each also gets a matching entry in `docs/guide/whats-new-in-v3.mdx`: under "Breaking changes", "New" or "Fixed".
- Never commit generated output: `dist/`, `doc_build/`, `coverage/`, `docs/api/`, `docs/_licenses.md`.
- Never update the E2E screenshots (`tests/e2e/*-snapshots/`) unless asked to. They are compared against the demos as configured, so do not change the looks or data of a demo that has a scenario in `tests/__data__/data.ts` either.
- Known bugs are specified by tests marked `it.fails` with a `BUG:` comment. When you fix one, turn its test into a regular `it`.
- Vitest APIs (`describe`, `it`, `expect`, `vi`) are imported explicitly; there are no globals.

## Documentation

- A feature is documented in the guide page it belongs to (`docs/guide/`): add a section there, or a new page listed in `docs/guide/_meta.json` if it fits none. State current behaviour only, in plain and short sentences, and verify every statement against `src/`.
- Options and callbacks are documented in the JSDoc of `src/types/`, from which TypeDoc generates `/api/`. Use `@defaultValue` for defaults. `rspress.config.mts` post-processes the generated page.
- Demos: see `demos/README.md`. Embed one in a page with `<Demo id="...">`, as in `docs/guide/getting-started.mdx`.
- `README.md` stays short: details belong to the site.
- The docs build also writes `llms.txt`, `llms-full.txt` and a `.md` twin of every page to `doc_build/`, except for the licenses page, which is also kept out of the sitemap.

## Gotchas

- pnpm rejects releases younger than 24 hours (its default) and runs build scripts only if allowed in `pnpm-workspace.yaml`.
- Keep `src/types/` flat: with a subdirectory in it the docs build crashes with "mini.matchOne is not a function".
- jsdom does not lay out elements. Integration tests use non-responsive charts and `makeCanvasMeasurable()` from `tests/integration/__utils__/drag.ts`; unit tests that need `chart.scales` use `setupChartWithScales()`.
- The Playwright projects "Chrome" and "Microsoft Edge" use the browsers installed on the machine. To skip browsers you do not have, create `tests/__config__/local-development.yml` (see `tests/README.md`); do not edit `default.yml`.
- `tsconfig.json` covers the tests and configuration, `tsconfig.docs.json` covers `docs/` and `demos/`, and `tsconfig.build.json` covers `src/`. In the demos and docs, `chartjs-plugin-dragdata` resolves to `src/index.ts`.
- The plugin does not register itself: demos call `Chart.register(ChartJSDragDataPlugin)`, tests pass it in the `plugins` of their charts. It only handles charts that set `options.plugins.dragData` to `true` or to an options object, and keeps one state object for each of them until `chart.destroy()`: the Vitest setup destroys the charts that a test leaves behind.
