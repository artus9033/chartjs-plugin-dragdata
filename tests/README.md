# Tests

The tests double as the specification of the plugin: to learn how a feature behaves, read its tests.

## Quick start

```bash
pnpm run test:unit         # unit tests (Vitest)
pnpm run test:integration  # integration tests (Vitest)

pnpm run build             # build the bundle that the E2E tests load (dist/test/*)
pnpm run build:pages       # build the HTML pages that the E2E tests open
pnpm run test:e2e          # end-to-end tests (Playwright)

pnpm test                  # everything above
pnpm run check             # type check, ESLint, knip, build, unit & integration tests - run by lefthook before a push
pnpm run check:all         # check + the E2E tests on Chrome
```

Unit & integration tests import the plugin from `src/`, so they need no build. `pnpm test` runs `build` & `build:pages` for you (via `pretest`); `test:e2e` **does not**, so rebuild after changing `src/` (or keep `pnpm run build:watch` running), otherwise the E2E tests run on a stale bundle.

## Test layers

| Layer       | Location             | Runner       | What it covers                                                                                                                             |
| ----------- | -------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| unit        | `tests/unit/`        | Vitest/jsdom | single functions from `src/util` (e.g. `calcCartesian`, `getElement`, `updateData`) with Chart.js partially mocked & `d3-*` fully mocked   |
| integration | `tests/integration/` | Vitest/jsdom | real Chart.js charts (also via `react-chartjs-2` & `vue-chartjs`) dragged with DOM mouse events - the whole pipeline, without mocks        |
| E2E         | `tests/e2e/`         | Playwright   | the pages from `pages/` in real browsers: line & bar charts dragged on every axis, magnets, configuration changes & screenshot comparisons |

Where to add a test:

- a calculation or branch inside one function: unit (`tests/unit/<function>.spec.ts`, value calculations in `tests/unit/calc/`)
- the behaviour of an option or callback: integration (`tests/integration/chartjs/dragging.spec.ts`)
- anything that depends on rendering, layout, touch or the browser: E2E

### Unit tests

- jsdom does not lay out the canvas, so charts created with `setupChartInstance()` (`tests/unit/__utils__/utils.ts`) have no scales. When the code under test needs `chart.scales`, use `setupChartWithScales()` (`tests/unit/__utils__/dragState.ts`) and mock the pixel-to-value conversions, e.g. `vi.spyOn(chart.scales.y, "getValueForPixel")`.
- `mockHitTest(chart, [item])` puts a point under the cursor; `getDragState(chart)` reads the state of the plugin.
- `d3-drag` and `d3-selection` are replaced by the mocks in `tests/unit/__mocks__/` (aliased in `vitest.config.mts` for the `unit` project only).

### Integration tests

`tests/integration/__utils__/drag.ts` makes real dragging work in jsdom:

- charts are created with `responsive: false`, so their size comes from the `width` and `height` of the canvas
- `makeCanvasMeasurable(chart)` stubs `canvas.getBoundingClientRect()`, which Chart.js uses to translate mouse coordinates
- `dragDataPoint(chart, { datasetIndex, index }, { y: 35 })` dispatches `mousedown` on the canvas and `mousemove`/`mouseup` on the window, like a browser does; `dragBetweenPixels()` does the same for arbitrary canvas positions.

Test APIs (`describe`, `it`, `expect`, `vi`, ...) are imported from `vitest` explicitly - there are no globals.

Values reached by dragging are only as precise as a pixel, so compare them with `toBeCloseTo` / `expect.closeTo` (see `DRAG_PRECISION`) or set the `round` option.

### E2E tests

The E2E tests open the pages built into `pages/dist-e2e/` by `pnpm run build:pages`, drag points with Playwright in several browsers (see `playwright.config.ts`) & compare screenshots stored in `tests/e2e/*.spec.ts-snapshots/`. Test scenarios (pages, drag steps, expected outcomes) are defined in `tests/__data__/`.

`pnpm install` also installs the Playwright browsers. The "Chrome" and "Microsoft Edge" projects use the browsers installed on your system: if you lack one, exclude it in a [local configuration](#local-configuration).

Scripts:

- `pnpm test:e2e:ui`: Playwright's UI mode, for debugging
- `pnpm test:e2e:headed`: watch the tests run in a browser window
- `pnpm test:e2e:updateSnapshots`: re-creates the screenshots after an intended visual change. Review the changed `.png` files before committing: rendering differs between operating systems, and the committed ones have to match CI (Linux).

## Running a subset of tests

```bash
pnpm test:unit getElement                # files matching a pattern
pnpm test:unit updateData -t "onDrag"    # tests whose name matches
pnpm test:integration chartjs/dragging
pnpm test:unit --coverage.enabled=false  # skip coverage
pnpm test:e2e:base tests/e2e/interaction.spec.ts --project=Firefox -g "bar chart"
```

`pnpm test:watch` re-runs the unit and integration tests affected by a change.

### Local configuration

Much of the suite is parametrised by chart type, axis, browser and magnet. `tests/__config__/default.yml` documents whitelists that narrow it down, e.g. to Firefox and the bar chart. Do not edit it: put your overrides in a git-ignored file next to it:

- `local-test.yml` for the unit and integration tests
- `local-development.yml` for the E2E tests
- `local.yml` for both

Each run prints the configuration in effect.

## Coverage

Coverage is collected with Istanbul separately for each layer, always for the files in `src/`:

- `test:unit` → `coverage/unit/`, `test:integration` → `coverage/integration/`: Vitest instruments the sources (`coverage` in `vitest.config.mts`),
- `test:e2e` → `coverage/e2e/`: the E2E pages load `dist/test/chartjs-plugin-dragdata-test-browser.js`, a UMD bundle instrumented by the `istanbul()` plugin in `rollup.config.js`; `playwright-test-coverage` collects the raw data from the browsers into `coverage/e2e/raw/` & `scripts/e2eCoverageReport.mts` maps it back to the sources.

Each layer prints a summary and writes `lcov.info` and an HTML report (`coverage/<layer>/lcov-report/index.html`). There is no merged local report: CI uploads the three `lcov.info` files to Codecov, flagged `unit`, `integration` and `e2e`, and Codecov merges them.

## Pitfalls

- Errors thrown by the plugin in E2E tests point into the instrumented bundle. For readable stack traces, rebuild with `pnpm build:no-coverage`; coverage is then empty.
- Known bugs are specified by tests marked `it.fails`, with a `BUG:` comment. When you fix one, turn its test into a regular `it`.
- The plugin keeps a state per chart until `chart.destroy()`. `tests/__setup__/vitestSetup.ts` destroys the charts that a test leaves behind; a canvas attached to the document has to be removed by the test (see the `afterEach` in the integration specs).
