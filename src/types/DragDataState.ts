import type {
	AnimationSpec,
	CartesianScaleOptions,
	ChartType,
	InteractionItem,
} from "chart.js";

/** @internal */
export type DragDataState = {
	element: InteractionItem | null;
	yAxisID: string;
	xAxisID: string;
	rAxisID: string;
	type: ChartType | undefined;
	stacked: CartesianScaleOptions["stacked"];
	floatingBar: boolean;
	/** the index of the dragged end of a floating bar, decided at drag start */
	floatingBarEnd?: 0 | 1;
	initValue: number;
	curDatasetIndex: number | undefined;
	curIndex: number | undefined;
	eventSettings: AnimationSpec<ChartType> | false | undefined;
	isDragging: boolean;
	/** The finger that drags, while a touch gesture is tracked */
	touch?: Touch;
};
