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
					// a drag changes `time` and `percentage` and keeps `id`
					data: [
						{ time: 0, percentage: 12, id: "a" },
						{ time: 1, percentage: 19, id: "b" },
						{ time: 2, percentage: 3, id: "c" },
						{ time: 3, percentage: 5, id: "d" },
						{ time: 4, percentage: 2, id: "e" },
						{ time: 5, percentage: 3, id: "f" },
					],
					fill: true,
					tension: 0.4,
					borderWidth: 1,
					pointHitRadius: 25,
				},
				{
					label: "# of Points",
					data: [
						{ time: 0, percentage: 7, id: "g" },
						{ time: 1, percentage: 11, id: "h" },
						{ time: 2, percentage: 5, id: "i" },
						{ time: 3, percentage: 8, id: "j" },
						{ time: 4, percentage: 3, id: "k" },
						{ time: 5, percentage: 7, id: "l" },
					],
					fill: true,
					tension: 0.4,
					borderWidth: 1,
					pointHitRadius: 25,
				},
			],
		},
		options: {
			// the keys of the coordinates in the data points
			parsing: { xAxisKey: "time", yAxisKey: "percentage" },
			scales: {
				x: { type: "linear", min: 0, max: 5 },
				y: { min: 2, max: 19 },
			},
			plugins: {
				dragData: {
					dragX: true,
					round: 2,
				},
			},
		},
	});
}
