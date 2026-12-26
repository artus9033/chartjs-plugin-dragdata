import type { ChartOptions, Point, Chart as TChart } from "chart.js";

import Offset2D from "./structures/Offset2D";
import type Point2D from "./structures/Point2D";
import type { DatasetPointSpec } from "./testTypes";

export type GetChartDatasetSamplePixelPositionFunc = (
	datasetIndex: number,
	sampleIndex: number,
) => Promise<Point2D> | Point2D;

export type GetChartScalesFunc = () =>
	Promise<TChart["scales"]> | TChart["scales"];

/**
 * Function to get the location of a point on the canvas by its specs (w.r.t. the dataset) on the screen
 * @param getChartDatasetSamplePixelPosition function returning the position ({@see {Point2D}}) of the specified dataset sample
 * @param pointSpec specification on which dataset and which point to get the location of
 * @param canvasBB the bounding box of the canvas
 * @returns the coordinates of the point on the screen
 */
export async function getDatasetPointLocationOnScreen(
	getChartDatasetSamplePixelPosition: GetChartDatasetSamplePixelPositionFunc,
	pointSpec: DatasetPointSpec,
	canvasBB: DOMRect | null = null,
): Promise<Point2D> {
	const positionOnCanvas = await getChartDatasetSamplePixelPosition(
		pointSpec.datasetIndex,
		pointSpec.index,
	);

	return new Offset2D({
		xAbs: canvasBB?.left ?? 0,
		yAbs: canvasBB?.top ?? 0,
	}).translatePoint(positionOnCanvas);
}

/** Custom interaction mode; its source is also inlined into the E2E page, hence it uses the global `Chart` */
export function maxValueCustomMode(
	chart: TChart,
	e: MouseEvent,
	options: ChartOptions,
	useFinalPosition: boolean,
) {
	const nearestItems = Chart.Interaction.modes.nearest(
		chart,
		e,
		{ axis: "x", intersect: false },
		useFinalPosition,
	);

	let maxItem = null,
		maxValue = -Infinity;
	for (const item of nearestItems) {
		const value = (
			chart.data.datasets[item.datasetIndex].data[item.index] as Point
		).y;

		if (value !== null && value > maxValue) {
			maxValue = value;
			maxItem = item;
		}
	}

	return maxItem ? [maxItem] : [];
}
