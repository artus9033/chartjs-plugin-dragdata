import Chart, { type Plugin } from "chart.js/auto";

import "chartjs-adapter-date-fns";

import ChartDataLabels from "chartjs-plugin-datalabels";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

const DAY = 24 * 60 * 60 * 1000;
const START = Date.parse("2024-04-09");

const steps = [
	{ name: "Hypothesis", color: "#69d2e7" },
	{ name: "Researching", color: "#a7dbd8" },
	{ name: "Outlining", color: "#e0e4cc" },
	{ name: "Drafting", color: "#f38630" },
	{ name: "Finalizing", color: "#fa6900" },
];

// for each project: its first day and the days each step takes
const projects = [
	{ start: 0, durations: [19, 6, 25, 11, 39] },
	{ start: 10, durations: [40, 9, 38, 21, 22] },
	{ start: 40, durations: [39, 32, 10, 11, 25] },
	{ start: 50, durations: [21, 26, 10, 32, 25] },
	{ start: 55, durations: [28, 19, 26, 14, 16] },
	{ start: 70, durations: [18, 9, 6, 40, 40] },
	{ start: 90, durations: [7, 19, 34, 30, 39] },
	{ start: 94, durations: [36, 26, 21, 18, 29] },
];

// [start, end] of a step: it starts when the previous step ends
function range({ start, durations }: (typeof projects)[number], step: number) {
	const days = (count: number) =>
		durations.slice(0, count).reduce((sum, duration) => sum + duration, start);

	return [START + days(step) * DAY, START + days(step + 1) * DAY];
}

export default function (canvas: HTMLCanvasElement) {
	const chart = new Chart(canvas, {
		type: "bar",
		// for this chart only; the cast is needed as chartjs-plugin-dragdata
		// ties the types of the plugins of a chart to the type of the chart
		plugins: [ChartDataLabels as Plugin<"bar">],
		data: {
			labels: projects.map((_, index) => `Project ${index + 1}`),
			// a floating bar per step, stacked into one row per project
			datasets: steps.map(({ name, color }, step) => ({
				label: name,
				data: projects.map((project) => range(project, step)),
				backgroundColor: color,
			})),
		},
		options: {
			indexAxis: "y",
			scales: {
				// the time scale needs a date adapter: chartjs-adapter-date-fns
				x: { type: "time", min: START },
				y: { stacked: true },
			},
			plugins: {
				tooltip: { enabled: false },
				datalabels: {
					color: "white",
					formatter: ([start, end]: number[]) =>
						`${Math.round((end - start) / DAY)}d`,
				},
				dragData: {
					dragX: true,
					// keeps the steps of a project adjoining:
					// the neighbours of the dragged step follow its ends
					onDrag(_event, datasetIndex, index, value) {
						const [start, end] = value as number[];
						const neighbour = (offset: number) =>
							chart.data.datasets[datasetIndex + offset]?.data[index] as
								number[] | undefined;
						const previous = neighbour(-1);
						const next = neighbour(1);

						// false rejects the value: steps cannot be turned around
						if (start > end) return false;
						if (previous && start < previous[0]) return false;
						if (next && end > next[1]) return false;

						if (previous) previous[1] = start;
						if (next) next[0] = end;
					},
				},
			},
		},
	});

	return chart;
}
