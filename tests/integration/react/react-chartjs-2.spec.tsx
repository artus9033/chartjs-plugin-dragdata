import React from "react";

import { Chart } from "react-chartjs-2";

import { cleanup, render } from "@testing-library/react";

import type ChartJS from "chart.js/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

let chartInstance: ChartJS | null = null;

beforeEach(() => {
	chartInstance = null;
});

afterEach(() => {
	if (chartInstance) chartInstance.destroy();

	cleanup();
});

function ChartComponent() {
	return (
		<Chart
			ref={(ref) => {
				chartInstance = ref!;
			}}
			type="line"
			data={genericChartScenarioBase.configuration.data}
			options={{
				...JsdomTestChartOptions,
			}}
			plugins={[ChartJSDragDataPlugin]}
		/>
	);
}

(integrationAllowed("react") ? describe : describe.skip)("react.js", () => {
	it("renders chart canvas in the document", () => {
		render(<ChartComponent />);

		expect(chartInstance!.canvas).toBeInTheDocument();
	});

	it("lets the user drag a data point & reports the new value via onDragEnd", () => {
		const onDragEnd = vi.fn();
		render(
			<Chart
				ref={(ref) => {
					chartInstance = ref!;
				}}
				type="line"
				// non-responsive charts take their size from the canvas attributes
				width={CHART_CANVAS_SIZE_PX}
				height={CHART_CANVAS_SIZE_PX}
				data={{ labels: ["a", "b", "c"], datasets: [{ data: [10, 20, 30] }] }}
				options={{
					responsive: false,
					animation: false,
					scales: { y: { min: 0, max: 50 } },
					plugins: { dragData: { round: 0, onDragEnd } },
				}}
				plugins={[ChartJSDragDataPlugin]}
			/>,
		);
		makeCanvasMeasurable(chartInstance!);

		dragDataPoint(chartInstance!, { datasetIndex: 0, index: 1 }, { y: 35 });

		expect(chartInstance!.data.datasets[0].data).toEqual([10, 35, 30]);
		expect(onDragEnd).toHaveBeenCalledExactlyOnceWith(
			expect.any(MouseEvent),
			0,
			1,
			35,
		);
	});
});
