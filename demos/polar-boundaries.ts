import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "polarArea",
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
			scales: {
				r: { min: 0, max: 20 },
			},
			plugins: {
				dragData: {
					round: 1,
					// a drag that starts on the line between two segments moves that line;
					// one that starts inside a segment still changes its value
					polarArea: { dragBoundaries: true },
				},
			},
		},
	});
}
