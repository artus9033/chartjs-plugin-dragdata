import "@testing-library/jest-dom/vitest";

import * as ChartJS from "chart.js/auto";
import ResizeObserver from "resize-observer-polyfill";
import { expect } from "vitest";

import { customMatchers } from "./commonSetup";

expect.extend(customMatchers);

// like the CommonJS & UMD builds of Chart.js, expose its exports (e.g. `Chart.Interaction`) on the global `Chart`
globalThis.Chart = Object.assign(ChartJS.default, ChartJS);

globalThis.ResizeObserver = ResizeObserver;
