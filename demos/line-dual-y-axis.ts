import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "line",
		data: {
			labels: ["Red", "Blue", "Yellow", "Green", "Purple", "Orange"],
			datasets: [
				{
					label: "# of Votes (left axis)",
					data: [12, 19, 3, 5, 2, 3],
					tension: 0.4,
					pointHitRadius: 25,
				},
				{
					label: "Share of points in % (right axis)",
					data: [52.5, 82.5, 37.5, 60, 22.5, 52.5],
					// points are dragged along the axis of their dataset
					yAxisID: "y2",
					tension: 0.4,
					pointHitRadius: 25,
				},
			],
		},
		options: {
			scales: {
				y: { position: "left", min: 0, max: 20 },
				y2: {
					position: "right",
					min: 0,
					max: 100,
					grid: { drawOnChartArea: false },
				},
			},
			plugins: {
				dragData: { round: 1 },
			},
		},
	});
}
