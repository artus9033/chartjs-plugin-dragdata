import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "bubble",
		data: {
			datasets: [
				{
					label: "Bubble",
					data: [{ x: 10, y: 15, r: 30 }],
					backgroundColor: "rgb(189, 80, 105)",
				},
			],
		},
		options: {
			scales: {
				x: { min: 9, max: 11 },
				y: { min: 0, max: 25 },
			},
			plugins: {
				dragData: {
					// off by default
					dragX: true,
					round: 2,
				},
			},
		},
	});
}
