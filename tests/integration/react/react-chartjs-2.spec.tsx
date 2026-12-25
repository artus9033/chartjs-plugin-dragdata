import React from "react";

import { Chart } from "react-chartjs-2";

import { cleanup, render } from "@testing-library/react";

import type ChartJS from "chart.js/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import ChartJSDragDataPlugin from "../../../src";
import {
	JsdomTestChartOptions,
	genericChartScenarioBase,
} from "../../__data__/data";
import { integrationAllowed } from "../__utils__";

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
});
