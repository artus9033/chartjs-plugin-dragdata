import type { Chart } from "chart.js";

import type Point2D from "./__utils__/structures/Point2D";
import type { AxisSpec } from "./__utils__/structures/axisSpec";

interface CustomMatchers<R = unknown> {
	pointsToBeClose(
		p2: Point2D,
		maxDistance?: number,
		additionalInfo?: string,
	): R;
}

declare global {
	/** The options of a test for the chart of a demo, applied by the E2E harness (tests/e2e/harness). */
	interface TestChartSetupOptions {
		/** The id of the demo, see demos/index.ts */
		demo: string;
		draggableAxis: AxisSpec;
		disablePlugin?: boolean;
		/** The source of the function to use as `magnet.to` */
		magnetImplSerialized?: string;
		roundingPrecision?: number;
	}

	// exposed by the page of the E2E harness
	interface Window {
		/** Creates the chart of a demo; resolves when it is ready to be tested. */
		setupChart(options: TestChartSetupOptions): Promise<void>;
		testedChart: Chart;
		/** Restores the data that the chart was created with. */
		resetData(): void;
	}

	// augment Playwright matchers
	namespace PlaywrightTest {
		interface Matchers<R> extends CustomMatchers<R> {}
		interface MakeMatchers<R> extends CustomMatchers<R> {}
	}

	var Chart: typeof Chart;
}

// augment Vitest matchers
declare module "vitest" {
	interface Matchers<T = any> extends CustomMatchers<T> {}
}
