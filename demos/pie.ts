import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "pie",
		data: {
			labels: ["Red", "Blue", "Yellow", "Green", "Purple", "Orange"],
			datasets: [
				{
					label: "# of Votes",
					data: [12, 19, 3, 5, 2, 3],
					borderWidth: 1,
				},
			],
		},
		options: {
			plugins: {
				// a drag moves the end of a slice and changes its value; the other values stay
				dragData: { round: 1 },
			},
		},
	});
}
