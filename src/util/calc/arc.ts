import type { ArcElement, Chart, ChartType } from "chart.js";
import { _normalizeAngle, getAngleFromPoint } from "chart.js/helpers";

import type {
	ChartDataItemType,
	DragDataEvent,
	DragDataState,
	OptionalPluginConfiguration,
} from "../../types";
import { getCursorPosition } from "../getCursorPosition";
import {
	getCoordinateKeys,
	isObjectDataPoint,
	setObjectKey,
} from "../objectKey";
import { resolveRound } from "../resolveRound";
import { roundValue } from "../roundValue";
import { clipValue } from "./clipValue";

/** the minimum share of the chart's circumference that a dragged arc (and all the other arcs together) keeps */
const MIN_ARC_SHARE = 0.02;

/** chart types rendering their data as arcs (pie / doughnut), which have no scales */
export function isArcChartType(type: ChartType | undefined): boolean {
	return type === "pie" || type === "doughnut";
}

/** Returns the arc element at the given index of the dataset */
function getArcElement<TType extends ChartType>(
	chartInstance: Chart<TType>,
	datasetIndex: number,
	index: number,
) {
	return chartInstance.getDatasetMeta(datasetIndex).data[
		index
	] as unknown as ArcElement;
}

/** Returns the angle of the cursor around the center of the arc, in radians */
function getCursorAngle<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	arc: ArcElement,
	state: DragDataState,
): number {
	return getAngleFromPoint(
		arc.getProps(["x", "y"], true),
		getCursorPosition(event, chartInstance, state),
	).angle;
}

/**
 * Stores in the state which boundary of the arc at the given index is dragged & where it is: its end boundary, or
 * its start boundary for the last visible arc (whose end is the end of the chart), relative to the chart's rotation.
 */
export function startArcDrag<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	datasetIndex: number,
	index: number,
	state: DragDataState,
) {
	const controller = chartInstance.getDatasetMeta(datasetIndex)
		.controller as any;
	const arc = getArcElement(chartInstance, datasetIndex, index);
	const { startAngle, endAngle } = arc.getProps(
		["startAngle", "endAngle"],
		true,
	);
	const rotation: number = controller._getRotation(),
		atEnd = rotation + controller._getCircumference() - endAngle > 1e-9;

	state.arc = {
		edgeAngle: (atEnd ? endAngle : startAngle) - rotation,
		atEnd,
		cursorAngle: getCursorAngle(event, chartInstance, arc, state),
	};
}

/**
 * Calculates the new value of a pie / doughnut chart arc being dragged, so that its dragged boundary (see
 * {@link startArcDrag}) moves by the angle the cursor moved around the center since the drag started.
 * All other values stay unchanged.
 *
 * The angle (relative to the rotation) of the end boundary of an arc of value `v` is `C * (P + v) / (O + v)`
 * & of its start boundary `C * P / (O + v)`, where `C` is the chart's circumference, `P` the sum of the
 * (visible) values before the arc & `O` the sum of all other (visible) values; solving these for `v` gives
 * the new value. The arc is kept between {@link MIN_ARC_SHARE} & `1 - MIN_ARC_SHARE` of the circumference,
 * so that it (& the other arcs) can always be grabbed again. An arc keeps its value, which cannot be inferred
 * from an angle, if no other visible arc of its dataset has one. The sign of the value is kept.
 *
 * @returns the new data point (a number, or an object with the value under the parsing `key`)
 */
export function calcArc<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	datasetIndex: number,
	index: number,
	state: DragDataState,
): ChartDataItemType<TType> {
	const dataPoint = chartInstance.data.datasets[datasetIndex].data[index];
	const meta = chartInstance.getDatasetMeta(datasetIndex);
	const controller = meta.controller as any;
	const arc = getArcElement(chartInstance, datasetIndex, index);
	const total: number = (meta as any).total,
		C: number = controller._getCircumference(),
		// Chart.js sizes an arc by the absolute value
		sign = controller.getParsed(index) < 0 ? -1 : 1,
		current = Math.abs(controller.getParsed(index)),
		// read on every move, as `onDrag` may have changed the other values
		O = total - current,
		P =
			(total *
				(arc.getProps(["startAngle"], true).startAngle -
					controller._getRotation())) /
			C;

	if (!state.arc || !(O > 0)) return dataPoint;

	const cursorAngle = getCursorAngle(event, chartInstance, arc, state);

	// accumulate the signed angle the cursor moved since the last event (in [-PI, PI)), so that crossing the
	// arc's start or going around the center more than half a turn never makes the boundary jump
	state.arc.edgeAngle +=
		_normalizeAngle(cursorAngle - state.arc.cursorAngle + Math.PI) - Math.PI;
	state.arc.cursorAngle = cursorAngle;

	const { edgeAngle, atEnd } = state.arc;
	// edgeAngle = C * (P + v) / (O + v) for the end boundary & C * P / (O + v) for the start boundary,
	// which can only be reached for edgeAngle < C (end) & edgeAngle > 0 (start) respectively
	const divisor = atEnd ? edgeAngle - C : edgeAngle;

	const value = clipValue(
		roundValue(
			(atEnd ? divisor < 0 : divisor > 0)
				? (C * P - edgeAngle * O) / divisor
				: Infinity,
			resolveRound(
				(
					chartInstance.config.options?.plugins
						?.dragData as OptionalPluginConfiguration<TType>
				)?.round,
				// arcs have no axis: like `dragY`, the `y` of a per-axis `round` applies to their values
				"y",
			),
		),
		// an arc that is beyond a limit already is not moved to it, it only cannot move further out
		Math.min((O * MIN_ARC_SHARE) / (1 - MIN_ARC_SHARE), current),
		Math.max((O * (1 - MIN_ARC_SHARE)) / MIN_ARC_SHARE, current),
	);

	return (
		isObjectDataPoint(dataPoint)
			? setObjectKey(dataPoint, getCoordinateKeys(state)[0], sign * value)
			: sign * value
	) as ChartDataItemType<TType>;
}
