import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "radar",
		data: {
			labels: ["Red", "Blue", "Yellow", "Green", "Purple", "Orange"],
			datasets: [
				{
					label: "# of Votes",
					data: [12, 19, 3, 5, 2, 3],
					borderWidth: 1,
					pointHitRadius: 25,
				},
				{
					label: "# of Points",
					data: [7, 11, 5, 8, 3, 7],
					borderWidth: 1,
					pointHitRadius: 25,
				},
			],
		},
		options: {
			scales: {
				// points are dragged along their spoke, within these bounds
				r: { min: 0, max: 20 },
			},
			plugins: {
				dragData: { round: 1 },
			},
		},
	});
}
