import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "doughnut",
		data: {
			labels: ["Red", "Blue", "Yellow", "Green", "Purple", "Orange"],
			// each dataset is a ring: a drag changes a value of the ring it starts in
			datasets: [
				{
					label: "# of Votes",
					data: [12, 19, 3, 5, 2, 3],
					borderWidth: 1,
				},
				{
					label: "# of Points",
					data: [7, 11, 5, 8, 3, 7],
					borderWidth: 1,
				},
			],
		},
		options: {
			plugins: {
				dragData: { round: 1 },
			},
		},
	});
}
