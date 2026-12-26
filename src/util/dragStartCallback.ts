import type { CartesianScaleOptions, ChartType } from "chart.js";
import type { Chart } from "chart.js";

import ChartJSDragDataPlugin from "../plugin";
import type {
	DragDataEvent,
	DragDataState,
	OptionalPluginConfiguration,
} from "../types";
import { checkDraggingConfiguration } from "../util/checkDraggingConfiguration";
import { calcCartesian } from "./calc";
import { isArcChartType, startArcDrag } from "./calc/arc";
import { startPolarBoundaryDrag } from "./calc/polarBoundary";
import { getCursorPosition } from "./getCursorPosition";
import { getBarValue } from "./objectKey";

/** @internal */
export function dragStartCallback<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	state: DragDataState | undefined = ChartJSDragDataPlugin.statesStore.get(
		chartInstance.id,
	),
	/** only find out whether the press grabs a data point (`state.element`), without starting a drag */
	probe = false,
) {
	const callback = (
		chartInstance.options?.plugins
			?.dragData as OptionalPluginConfiguration<TType>
	)?.onDragStart;

	if (!state) return;

	// save the tooltip animation settings, restored in dragEndCallback also after a press that grabs nothing
	// the value is only stored to be restored verbatim in dragEndCallback, hence the cast across chart types
	state.eventSettings = chartInstance.config.options?.plugins?.tooltip
		?.animation as DragDataState["eventSettings"];

	// dragging a boundary between polar area chart segments (opt-in) takes precedence over dragging a value
	if (startPolarBoundaryDrag(event, chartInstance, state, probe)) return;

	const interaction = chartInstance.config.options?.interaction,
		searchMode = interaction?.mode ?? "nearest",
		// as in Chart.js, `intersect` is `true` unless it is set
		searchOptions = { intersect: true, ...interaction };

	state.element = chartInstance.getElementsAtEventForMode(
		// the finger that drags, which need not be the first one of a touch event, the one that Chart.js would read
		(state.touch ?? event) as Event,
		searchMode,
		searchOptions,
		false,
	)[0];

	if (state.element) {
		let datasetIndex = state.element.datasetIndex;
		let index = state.element.index;

		const dataset = chartInstance.data.datasets[datasetIndex];
		const datasetMeta = chartInstance.getDatasetMeta(datasetIndex);
		// as resolved by Chart.js, for the dataset: its type & index axis may differ from those of the chart
		state.type = datasetMeta.type as ChartType;
		state.valueAxis = datasetMeta.vScale?.axis;
		const isBar = state.type === "bar",
			isHorizontal = state.valueAxis === "x";
		let curValue = dataset.data[index];
		// get the id of the datasets scale
		state.xAxisID = datasetMeta.xAxisID!;
		state.yAxisID = datasetMeta.yAxisID!;
		state.rAxisID = datasetMeta.rAxisID!;
		// the keys of object data points: the chart.js `parsing` option as resolved by chart.js (`true` by default)
		const parsing = (datasetMeta.controller as any)?._parsing;
		state.parsing = typeof parsing === "object" && parsing ? parsing : false;

		const draggingConfiguration = checkDraggingConfiguration(
				chartInstance,
				datasetIndex,
				index,
			),
			{
				datasetDraggingDisabled,
				xAxisDraggingDisabled,
				yAxisDraggingDisabled,
				dataPointDraggingDisabled,
			} = draggingConfiguration;

		// check if dragging the dataset or datapoint is prohibited
		if (
			// a dataset whose `data` is an object of labels & values is not dragged
			!Array.isArray(dataset.data) ||
			datasetDraggingDisabled ||
			// radial charts are dragged along their value axis only, which `dragY` governs, as it does pie / doughnut arcs
			(state.type === "radar" ||
			state.type === "polarArea" ||
			isArcChartType(state.type)
				? yAxisDraggingDisabled
				: // so are bars: their value axis is the x-axis if they are horizontal
					isBar
					? isHorizontal
						? xAxisDraggingDisabled
						: yAxisDraggingDisabled
					: // dragging disabled on all scales
						xAxisDraggingDisabled && yAxisDraggingDisabled) ||
			dataPointDraggingDisabled
		) {
			state.element = null;
			return;
		}

		if (isArcChartType(state.type)) {
			startArcDrag(event, chartInstance, datasetIndex, index, state);
		}

		// both are set for every drag, so that they do not outlive the drag of a bar
		// note: stacked may be missing in RadialLinearScaleOptions
		state.stacked = isBar
			? (
					chartInstance.config.options?.scales?.[
						state.xAxisID
					] as CartesianScaleOptions
				)?.stacked
			: undefined;
		// a bar whose value is an array of (at least) 2 values, also inside an object data point, is a floating bar
		const barValue = isBar ? getBarValue(state, curValue) : undefined;
		state.floatingBar = Array.isArray(barValue) && barValue.length >= 2;

		if (isBar) {
			if (state.floatingBar) {
				// a floating bar is dragged along its value axis: x for horizontal bars, y for vertical ones
				const valueScale =
					chartInstance.scales[isHorizontal ? state.xAxisID : state.yAxisID];
				const { x, y } = getCursorPosition(event, chartInstance, state);
				const grabValue = valueScale.getValueForPixel(isHorizontal ? x : y)!;
				// parse() converts e.g. the dates of a time scale to numbers
				const [start, end] = (barValue as unknown[])
					.slice(0, 2)
					.map((value) => valueScale.parse(value, index) as number);

				// "move" mode moves this interval by the distance of the cursor from where it grabbed the bar
				state.floatingBarInitInterval = [start, end];
				state.floatingBarGrabValue = grabValue;
				// "resize" mode drags the end closer to the cursor; it is not re-evaluated during the drag, so that
				// the ends cannot swap (e.g. when a magnet moves the dragged end)
				state.floatingBarEnd =
					Math.abs(grabValue - start) <= Math.abs(grabValue - end) ? 0 : 1;
			} else {
				let newPos = calcCartesian(
					event,
					chartInstance,
					curValue!,
					draggingConfiguration,
					state,
				);
				state.initValue =
					(getBarValue(state, newPos) as number) - (barValue as number);
			}
		}

		if (probe) return;

		// a drag vetoed by onDragStart is not tracked any further (dragEndCallback is not called for it), so this has
		// to happen before any side effect that dragEndCallback would otherwise have to revert; the same goes for
		// a drag that onDragStart ended by disabling dragging or destroying the chart
		if (
			(typeof callback === "function" &&
				callback(event, datasetIndex, index, curValue) === false) ||
			!state.element
		) {
			state.element = null;
			return;
		}

		// disable the animation of the tooltip, unless it is hidden during the drag (see beforeEvent in plugin.ts)
		const showTooltipOptionValue = (
			chartInstance.config.options?.plugins
				?.dragData as OptionalPluginConfiguration<TType>
		)?.showTooltip;
		if (
			showTooltipOptionValue === undefined ||
			showTooltipOptionValue === true
		) {
			chartInstance.config.options ??= {} as any;
			chartInstance.config.options!.plugins ??= {} as any;
			chartInstance.config.options!.plugins!.tooltip ??= {} as any;

			chartInstance.config.options!.plugins!.tooltip!.animation = false;
		}
	}
}
