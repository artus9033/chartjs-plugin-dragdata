# Tests

The tests double as the specification of the plugin: to learn how a feature behaves, read its tests.

## Quick start

```bash
pnpm test:unit        # unit tests (Vitest)
pnpm test:integration # integration tests (Vitest)

pnpm build            # build the page that the E2E tests run in (dist/test/*)
pnpm test:e2e         # end-to-end tests (Playwright)

pnpm test             # everything above
```

Unit and integration tests import the plugin from `src/` and need no build. The E2E tests run on `dist/test/`: `pnpm test` builds it first, `pnpm test:e2e` does not, so rebuild after changing `src/` or `demos/`, or keep `pnpm build:watch` running.

## Test layers

| Layer       | Location             | Runner        | What it covers                                                                                     |
| ----------- | -------------------- | ------------- | -------------------------------------------------------------------------------------------------- |
| unit        | `tests/unit/`        | Vitest, jsdom | single functions of `src/util`, with Chart.js partly mocked and `d3-*` mocked                      |
| integration | `tests/integration/` | Vitest, jsdom | real charts, also through react-chartjs-2 and vue-chartjs, dragged with DOM mouse events; no mocks |
| E2E         | `tests/e2e/`         | Playwright    | the line and bar demos in real browsers: every axis, magnets, screenshots                          |

Test APIs (`describe`, `it`, `expect`, `vi`, ...) are imported from `vitest` explicitly: there are no globals.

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
- `dragDataPoint(chart, { datasetIndex, index }, { y: 35 })` dispatches `mousedown` on the canvas and `mousemove`/`mouseup` on the window, like a browser does; `dragBetweenPixels()` does the same for arbitrary canvas positions

Values reached by dragging are only as precise as a pixel, so compare them with `toBeCloseTo` / `expect.closeTo` (see `DRAG_PRECISION`) or set the `round` option.

### E2E tests

The E2E tests run on the demos of the documentation site (see [demos/README.md](../demos/README.md)):

- `pnpm build` bundles the harness in `tests/e2e/harness/` into `dist/test/e2e-harness.html`, the one page that the tests open. Its `window.setupChart({ demo, ... })` creates the chart of a demo by its id and exposes it as `window.testedChart`.
- In the harness bundle, the `chart.js/auto` import of the demos resolves to `tests/e2e/harness/chart.ts`, which adds the options of the test to the demo's own: draggable axes, magnet, rounding, animations off, plugin disabled.
- What the tests do with each demo (drag steps, which axes are category axes, whether it is tested at all) is defined by id in `tests/__data__/data.ts`. A demo without an entry there is skipped.
- Playwright drags points in the browsers of `playwright.config.ts` and compares screenshots stored in `tests/e2e/*.spec.ts-snapshots/`. Changing the looks of a tested demo requires updating them.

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

Istanbul collects coverage of `src/` for each layer separately, into `coverage/<layer>/`:

- unit and integration: Vitest instruments the sources (`coverage` in `vitest.config.mts`)
- E2E: the `istanbul()` plugin in `rollup.config.js` instruments the plugin inside `dist/test/e2e-harness.js`; `playwright-test-coverage` collects the raw data into `coverage/e2e/raw/` and `scripts/e2eCoverageReport.mts` maps it back to the sources

Each layer prints a summary and writes `lcov.info` and an HTML report (`coverage/<layer>/lcov-report/index.html`). There is no merged local report: CI uploads the three `lcov.info` files to Codecov, flagged `unit`, `integration` and `e2e`, and Codecov merges them.

## Pitfalls

- Errors thrown by the plugin in E2E tests point into the instrumented bundle. For readable stack traces, rebuild with `pnpm build:no-coverage`; coverage is then empty.
- Known bugs are specified by tests marked `it.fails`, with a `BUG:` comment. When you fix one, turn its test into a regular `it`.
- The plugin keeps a state per chart until `chart.destroy()`. `tests/__setup__/vitestSetup.ts` destroys the charts that a test leaves behind; a canvas attached to the document has to be removed by the test (see the `afterEach` in the integration specs).
