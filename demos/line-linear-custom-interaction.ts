import Chart, {
	Interaction,
	type InteractionModeFunction,
} from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

declare module "chart.js" {
	interface InteractionModeMap {
		maxValue: InteractionModeFunction;
	}
}

// A custom interaction mode: of the points nearest to the cursor
// along the x-axis, it picks the one with the highest value.
Interaction.modes.maxValue = (chart, event, _options, useFinalPosition) => {
	const items = Interaction.modes.nearest(
		chart,
		event,
		{ axis: "x", intersect: false },
		useFinalPosition,
	);
	const value = ({ datasetIndex, index }: (typeof items)[number]) =>
		(chart.data.datasets[datasetIndex].data[index] as { y: number }).y;

	return items.sort((a, b) => value(b) - value(a)).slice(0, 1);
};

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "line",
		data: {
			datasets: [
				{
					label: "# of Votes",
					data: [
						{ x: 0, y: 12 },
						{ x: 1, y: 19 },
						{ x: 2, y: 3 },
						{ x: 3, y: 5 },
						{ x: 4, y: 2 },
						{ x: 5, y: 3 },
					],
					fill: true,
					tension: 0.4,
					borderWidth: 1,
				},
				{
					label: "# of Points",
					data: [
						{ x: 0, y: 7 },
						{ x: 1, y: 11 },
						{ x: 2, y: 5 },
						{ x: 3, y: 8 },
						{ x: 4, y: 3 },
						{ x: 5, y: 7 },
					],
					fill: true,
					tension: 0.4,
					borderWidth: 1,
				},
			],
		},
		options: {
			// The plugin finds the point to drag with the interaction mode of
			// the chart: here, a drag started anywhere above or below a point
			// moves the highest point at that x position.
			interaction: { mode: "maxValue" },
			scales: {
				x: { type: "linear", min: 0, max: 5 },
				y: { min: 2, max: 19 },
			},
			plugins: {
				dragData: { round: 2 },
			},
		},
	});
}
