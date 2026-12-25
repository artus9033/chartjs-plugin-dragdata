import type { ChartData, ChartOptions } from "chart.js";

/** The data of the charts of the unit & integration tests, unless a test brings its own. */
export const genericChartData = {
	labels: ["Red", "Blue", "Yellow", "Green", "Purple", "Orange"],
	datasets: [
		{
			label: "# of Votes",
			data: [12, 19, 3, 5, 2, 3],
			fill: true,
			tension: 0.4,
			borderWidth: 1,
			pointHitRadius: 25,
		},
		{
			label: "# of Points",
			data: [7, 11, 5, 8, 3, 7],
			fill: true,
			tension: 0.4,
			borderWidth: 1,
			pointHitRadius: 25,
		},
	],
} satisfies ChartData;

export const JsdomTestChartOptions: ChartOptions = {
	plugins: {
		dragData: true,
	},
	animation: false,
};
