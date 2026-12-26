import "@testing-library/jest-dom/jest-globals";

import Chart from "chart.js/auto";
import * as matchers from "jest-extended";
import ResizeObserver from "resize-observer-polyfill";

import { customMatchers } from "./commonSetup";

expect.extend(matchers);
expect.extend(customMatchers);

global.Chart = Chart;

global.ResizeObserver = ResizeObserver;
