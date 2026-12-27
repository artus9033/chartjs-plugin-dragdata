import "chart.js/auto";

import { cleanup, render } from "@testing-library/vue";

import ChartJS, { type ChartOptions } from "chart.js/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Line } from "vue-chartjs";

import ChartJSDragDataPlugin from "../../../src";
import {
	JsdomTestChartOptions,
	genericChartScenarioBase,
} from "../../__data__/data";
import { integrationAllowed } from "../__utils__";
import {
	CHART_CANVAS_SIZE_PX,
	dragDataPoint,
	makeCanvasMeasurable,
} from "../__utils__/drag";

afterEach(() => {
	cleanup();
});

(integrationAllowed("vue") ? describe : describe.skip)("vue.js", () => {
	it("renders chart canvas in the document", () => {
		const wrapper = render(Line, {
			props: {
				data: genericChartScenarioBase.configuration.data,
				options: JsdomTestChartOptions as ChartOptions<"line">,
				// @ts-expect-error the plugin is typed for every chart type, the prop accepts only Plugin<"line">
				plugins: [ChartJSDragDataPlugin],
			},
		});

		const canvas = wrapper.getByRole("img");

		expect(canvas).toBeTruthy();
	});

	it("lets the user drag a data point & reports the new value via onDragEnd", () => {
		const onDragEnd = vi.fn();
		const wrapper = render(Line, {
			props: {
				data: { labels: ["a", "b", "c"], datasets: [{ data: [10, 20, 30] }] },
				options: {
					responsive: false,
					animation: false,
					scales: { y: { min: 0, max: 50 } },
					plugins: { dragData: { round: 0, onDragEnd } },
				},
				// @ts-expect-error the plugin is typed for every chart type, the prop accepts only Plugin<"line">
				plugins: [ChartJSDragDataPlugin],
			},
			// non-responsive charts take their size from the canvas attributes
			attrs: { width: CHART_CANVAS_SIZE_PX, height: CHART_CANVAS_SIZE_PX },
		});
		const chart = ChartJS.getChart(
			wrapper.getByRole("img") as HTMLCanvasElement,
		)!;
		makeCanvasMeasurable(chart);

		dragDataPoint(chart, { datasetIndex: 0, index: 1 }, { y: 35 });

		// note: vue-chartjs passes a copy of the `data` prop to Chart.js, so the prop itself is not updated
		expect(chart.data.datasets[0].data).toEqual([10, 35, 30]);
		expect(onDragEnd).toHaveBeenCalledExactlyOnceWith(
			expect.any(MouseEvent),
			0,
			1,
			35,
		);
	});
});
