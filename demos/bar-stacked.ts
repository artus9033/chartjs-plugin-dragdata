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
			scales: {
				x: { stacked: true },
				y: { stacked: true, min: 0, max: 40 },
			},
			plugins: {
				// a segment is resized by its end: those stacked on it move along
				dragData: { round: 1 },
			},
		},
	});
}
