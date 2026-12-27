import Chart, { type Plugin } from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";
import ChartZoom from "chartjs-plugin-zoom";

Chart.register(ChartJSDragDataPlugin);

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "line",
		// for this chart only; the cast is needed as chartjs-plugin-dragdata
		// ties the types of the plugins of a chart to the type of the chart
		plugins: [
			ChartZoom as Plugin<"line">,
			{
				id: "resetZoomOnDoubleClick",
				afterEvent(chart, { event }) {
					if (event.type === "dblclick") chart.resetZoom();
				},
			},
		],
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
			// Chart.js does not listen to double clicks by default
			events: [...Chart.defaults.events, "dblclick"],
			scales: {
				x: { type: "linear", min: 0, max: 5 },
				y: { min: 2, max: 19 },
			},
			plugins: {
				// a drag that starts on a point moves the point
				dragData: { dragX: true, round: 2 },
				// any other drag zooms into the rectangle it spans
				zoom: {
					zoom: { drag: { enabled: true }, mode: "xy" },
				},
			},
		},
	});
}
