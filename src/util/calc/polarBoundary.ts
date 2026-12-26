import type { ArcElement, Chart, ChartType } from "chart.js";
import {
	_normalizeAngle,
	getAngleFromPoint,
	toDegrees,
} from "chart.js/helpers";

import type {
	DragDataEvent,
	DragDataState,
	OptionalPluginConfiguration,
} from "../../types";
import { checkDraggingConfiguration } from "../checkDraggingConfiguration";
import { getCursorPosition } from "../getCursorPosition";

const DEFAULT_BOUNDARY_HIT_TOLERANCE_PX = 8;
const DEFAULT_MIN_SEGMENT_ANGLE_DEG = 1;
/** a boundary is never grabbed further from it than this fraction of the angle of the segment under the cursor */
const MAX_BOUNDARY_HIT_SEGMENT_FRACTION = 0.25;

/** the signed difference `a - b` of two angles (in radians), normalized to [-PI, PI) */
function signedAngleDiff(a: number, b: number): number {
	return _normalizeAngle(a - b + Math.PI) - Math.PI;
}

/** the callbacks, which (unlike the other options) are also taken from `Chart.defaults` */
function getCallbacks<TType extends ChartType>(chartInstance: Chart<TType>) {
	return chartInstance.options?.plugins
		?.dragData as OptionalPluginConfiguration<TType>;
}

/** the `polarArea` option of the chart */
function getBoundaryOptions<TType extends ChartType>(
	chartInstance: Chart<TType>,
) {
	return (
		chartInstance.config.options?.plugins
			?.dragData as OptionalPluginConfiguration<TType>
	)?.polarArea;
}

function getArc(
	chartInstance: Chart<any>,
	datasetIndex: number,
	index: number,
) {
	return (
		chartInstance.getDatasetMeta(datasetIndex).data[index] as ArcElement
	).getProps(["x", "y", "startAngle", "endAngle", "outerRadius"], true);
}

/**
 * Returns the angle of the cursor around the center of the polar area chart, in radians,
 * & its distance from the center, in pixels.
 */
function getCursorPolarPosition<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	datasetIndex: number,
	state: DragDataState,
) {
	return getAngleFromPoint(
		getArc(chartInstance, datasetIndex, 0),
		getCursorPosition(event, chartInstance, state),
	);
}

/**
 * Starts dragging the boundary between two (visible) segments of a polar area chart if `polarArea.dragBoundaries`
 * is enabled & the cursor is within `polarArea.boundaryHitTolerancePx` pixels of a boundary (but at most a quarter of
 * the segment's angle away from it); the nearest boundary is grabbed. A boundary of a segment that cannot be dragged
 * (`dragData: false` or `dragY: false` for the chart, the dataset or the data point) cannot be grabbed.
 *
 * @returns whether a boundary was hit (even if the drag was then cancelled by `onBoundaryDragStart`)
 */
export function startPolarBoundaryDrag<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	state: DragDataState,
	/** only find out whether the press grabs a boundary, without calling `onBoundaryDragStart` */
	probe = false,
): boolean {
	const boundaryOptions = getBoundaryOptions(chartInstance);

	state.boundaryDrag = undefined;

	if (boundaryOptions?.dragBoundaries !== true) return false;

	const tolerancePx =
		boundaryOptions.boundaryHitTolerancePx ?? DEFAULT_BOUNDARY_HIT_TOLERANCE_PX;
	let hit:
			| { datasetIndex: number; leftIndex: number; rightIndex: number }
			| undefined,
		hitDistancePx = Infinity;

	chartInstance.data.datasets.forEach((_dataset, datasetIndex) => {
		const meta = chartInstance.getDatasetMeta(datasetIndex);

		if (
			meta.type !== "polarArea" ||
			!chartInstance.isDatasetVisible(datasetIndex)
		)
			return;

		const visibleIndices = meta.data
			.map((_, index) => index)
			.filter((index) => chartInstance.getDataVisibility(index));

		// a boundary needs two segments
		if (visibleIndices.length < 2) return;

		const { angle: cursorAngle, distance } = getCursorPolarPosition(
			event,
			chartInstance,
			datasetIndex,
			state,
		);

		// the boundary at the start of each segment but the first one: that one is where chart.js starts to lay out
		// the segments (`startAngle` of the scale), so it cannot move
		visibleIndices.slice(1).forEach((rightIndex, i) => {
			const leftIndex = visibleIndices[i];
			const left = getArc(chartInstance, datasetIndex, leftIndex),
				right = getArc(chartInstance, datasetIndex, rightIndex);
			const angleDiff = signedAngleDiff(cursorAngle, right.startAngle),
				// the segment under the cursor
				segment = angleDiff < 0 ? left : right,
				distancePx = distance * Math.abs(angleDiff);

			if (
				distance <= Math.max(left.outerRadius, right.outerRadius) &&
				distancePx <= tolerancePx &&
				Math.abs(angleDiff) <=
					(segment.endAngle - segment.startAngle) *
						MAX_BOUNDARY_HIT_SEGMENT_FRACTION &&
				distancePx < hitDistancePx &&
				[leftIndex, rightIndex].every((index) => {
					const { dataPointDraggingDisabled, yAxisDraggingDisabled } =
						checkDraggingConfiguration(
							chartInstance,
							datasetIndex,
							index,
							state,
						);

					// as for dragging its value, which `dragY` governs
					return !dataPointDraggingDisabled && !yAxisDraggingDisabled;
				})
			) {
				hit = { datasetIndex, leftIndex, rightIndex };
				hitDistancePx = distancePx;
			}
		});
	});

	if (!hit) return false;

	const { datasetIndex, leftIndex, rightIndex } = hit;
	const meta = chartInstance.getDatasetMeta(datasetIndex);
	const controller = meta.controller as any;
	// the angles of all segments (also hidden ones), resolved as chart.js does
	const defaultAngle = 360 / controller.countVisibleElements();
	const angles: number[] = meta.data.map(
		(_, index) =>
			controller.resolveDataElementOptions(index).angle || defaultAngle,
	);

	state.element = null;

	if (
		!probe &&
		getCallbacks(chartInstance)?.onBoundaryDragStart?.(
			event,
			datasetIndex,
			leftIndex,
			rightIndex,
			[angles[leftIndex], angles[rightIndex]],
		) === false
	) {
		return true;
	}

	state.boundaryDrag = {
		datasetIndex,
		leftIndex,
		rightIndex,
		angles,
		leftAngle: angles[leftIndex],
		rightAngle: angles[rightIndex],
		totalAngle: angles.reduce(
			(sum, value, index) =>
				chartInstance.getDataVisibility(index) ? sum + value : sum,
			0,
		),
		cursorAngle: getCursorPolarPosition(
			event,
			chartInstance,
			datasetIndex,
			state,
		).angle,
		angleDelta: 0,
	};
	// the grabbed "element" is the segment on the clockwise side of the boundary
	state.element = {
		datasetIndex,
		index: rightIndex,
		element: meta.data[rightIndex],
	};

	return true;
}

/**
 * Moves the grabbed boundary by the angle the cursor moved around the center since the drag started,
 * transferring angle between the two adjacent segments (the sum of the angles is preserved), unless
 * `onBoundaryDrag` returns `false`. The angles are applied to all polar area datasets of the chart, which
 * share one angular layout, via their `angle` option: a function spreading the angles over the visible segments,
 * which keep the total angle that they had when the drag started.
 */
export function updatePolarBoundary<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	state: DragDataState,
) {
	const boundaryDrag = state.boundaryDrag!;
	const { datasetIndex, leftIndex, rightIndex, angles } = boundaryDrag;
	const cursorAngle = getCursorPolarPosition(
		event,
		chartInstance,
		datasetIndex,
		state,
	).angle;

	// accumulate the signed angle the cursor moved since the last event, so that the boundary never jumps
	boundaryDrag.angleDelta += toDegrees(
		signedAngleDiff(cursorAngle, boundaryDrag.cursorAngle),
	);
	boundaryDrag.cursorAngle = cursorAngle;

	// keep both segments at least minSegmentAngleDeg wide; one that was narrower already only cannot get narrower
	const minAngle =
		getBoundaryOptions(chartInstance)?.minSegmentAngleDeg ??
		DEFAULT_MIN_SEGMENT_ANGLE_DEG;
	const delta = Math.min(
		Math.max(
			boundaryDrag.angleDelta,
			Math.min(minAngle - boundaryDrag.leftAngle, 0),
		),
		Math.max(boundaryDrag.rightAngle - minAngle, 0),
	);
	const newAngles: [number, number] = [
		boundaryDrag.leftAngle + delta,
		boundaryDrag.rightAngle - delta,
	];

	if (
		getCallbacks(chartInstance)?.onBoundaryDrag?.(
			event,
			datasetIndex,
			leftIndex,
			rightIndex,
			newAngles,
		) === false ||
		// the drag was aborted by the callback, by disabling dragging
		state.boundaryDrag !== boundaryDrag
	) {
		return;
	}

	[angles[leftIndex], angles[rightIndex]] = newAngles;

	const angle = ({
		chart,
		datasetIndex,
		dataIndex,
	}: {
		chart: Chart;
		datasetIndex: number;
		dataIndex: number;
	}) =>
		// the angles belong to the data points that were there during the drag: once data points are added or
		// removed, chart.js lays out the segments by itself again (as it does for an `angle` that is not set)
		chart.getDatasetMeta(datasetIndex).data.length === angles.length
			? (angles[dataIndex] * boundaryDrag.totalAngle) /
				angles.reduce(
					(sum, value, index) =>
						chart.getDataVisibility(index) ? sum + value : sum,
					0,
				)
			: undefined;

	chartInstance.data.datasets.forEach((dataset, index) => {
		if (chartInstance.getDatasetMeta(index).type === "polarArea") {
			(dataset as any).angle = angle;
		}
	});

	chartInstance.update("none");
}
