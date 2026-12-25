import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "bar",
		data: {
			labels: ["Red", "Blue", "Yellow", "Green", "Purple", "Orange"],
			datasets: [
				{
					label: "# of Votes",
					// [start, end] of each bar: either end can be dragged
					data: [
						[6, 18],
						[9.5, 28.5],
						[1.5, 4.5],
						[2.5, 7.5],
						[1, 3],
						[1.5, 4.5],
					],
					borderWidth: 1,
				},
				{
					label: "# of Points",
					data: [
						[3.5, 10.5],
						[5.5, 16.5],
						[2.5, 7.5],
						[4, 12],
						[1.5, 4.5],
						[3.5, 10.5],
					],
					borderWidth: 1,
				},
			],
		},
		options: {
			indexAxis: "y",
			scales: {
				x: { min: 0, max: 30 },
			},
			plugins: {
				dragData: {
					// the values are on the x-axis, where dragging is off by default
					dragX: true,
					round: 1,
				},
			},
		},
	});
}
