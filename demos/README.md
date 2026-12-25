# Demos

Each demo is defined once here and used twice: the [documentation site](https://artus9033.github.io/chartjs-plugin-dragdata/demos/) shows it live next to its source, and the [E2E tests](../tests/README.md#e2e-tests) drag its points in real browsers.

## Adding a demo

1. Create `demos/<id>.ts`. Its default export receives a canvas and returns the chart:

   ```ts
   import Chart from "chart.js/auto";
   import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

   Chart.register(ChartJSDragDataPlugin);

   export default function (canvas: HTMLCanvasElement) {
   	return new Chart(canvas, {
   		// ...
   		options: {
   			// dragging is enabled per chart
   			plugins: { dragData: true },
   		},
   	});
   }
   ```

2. Add an entry to the registry in [`index.ts`](index.ts): the `id` (the file name), a title, a one-line description and the category it is listed under.

The demos page then lists it at `/demos/#<id>` (`pnpm docs:dev`). To have it tested, add a scenario for its `id` to [`tests/__data__/data.ts`](../tests/__data__/data.ts).

## Rules

The source of a demo is shown to users, so it contains only what an application would:

- Import only `chart.js/auto`, `chartjs-plugin-dragdata` and the third-party plugins the demo uses: no shared helpers, no site or test code.
- Write the data as readable literals.
- Call `Chart.register(ChartJSDragDataPlugin)`, as an application would. Keep everything else local to the chart, as all demos share a page: pass third-party plugins in `plugins` instead of registering them, and do not change `Chart.defaults`.

The site themes the charts and the E2E tests apply their own options (draggable axes, magnet, ...) from outside the module. Demos with a scenario are compared with screenshots: if you change how one looks, update them with `pnpm test:e2e:updateSnapshots`.
