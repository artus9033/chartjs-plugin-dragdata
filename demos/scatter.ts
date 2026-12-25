import Chart from "chart.js/auto";
import ChartJSDragDataPlugin from "chartjs-plugin-dragdata";

Chart.register(ChartJSDragDataPlugin);

export default function (canvas: HTMLCanvasElement) {
	return new Chart(canvas, {
		type: "scatter",
		data: {
			datasets: [
				{
					label: "A dataset",
					data: [
						{ x: 0, y: -49 },
						{ x: 10, y: -54 },
						{ x: 20, y: -48 },
						{ x: 30, y: -42.9 },
						{ x: 40, y: 46 },
						{ x: 50, y: 44 },
						{ x: 60, y: -76 },
						{ x: 70, y: 78 },
						{ x: 80, y: 34 },
						{ x: 90, y: 49 },
					],
					backgroundColor: "rgb(255, 99, 132)",
					borderWidth: 2.5,
					pointRadius: 10,
					pointHitRadius: 25,
					showLine: true,
				},
			],
		},
		options: {
			scales: {
				x: { min: -10, max: 100 },
				y: { min: -100, max: 100 },
			},
			plugins: {
				dragData: {
					// off by default
					dragX: true,
					round: 1,
				},
			},
		},
	});
}
