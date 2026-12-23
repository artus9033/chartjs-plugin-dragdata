import "@testing-library/jest-dom/vitest";

import * as ChartJS from "chart.js/auto";
import ResizeObserver from "resize-observer-polyfill";
import { afterEach, expect } from "vitest";

import { customMatchers } from "./commonSetup";

expect.extend(customMatchers);

// like the CommonJS & UMD builds of Chart.js, expose its exports (e.g. `Chart.Interaction`) on the global `Chart`
globalThis.Chart = Object.assign(ChartJS.default, ChartJS);

globalThis.ResizeObserver = ResizeObserver;

// the plugin keeps a state object for every chart until the chart is destroyed
afterEach(() => {
	for (const chart of Object.values(ChartJS.Chart.instances)) {
		chart.destroy();
	}
});
