import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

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
					// a larger hit area: easier to grab on touch devices
					pointHitRadius: 25,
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
					pointHitRadius: 25,
				},
			],
		},
		options: {
			scales: {
				// fixed bounds keep the axes still during a drag
				x: { type: "linear", min: 0, max: 5 },
				y: { min: 2, max: 19 },
			},
			plugins: {
				dragData: {
					// off by default; needs a linear x-axis
					dragX: true,
					round: 2,
				},
			},
		},
	});
}
