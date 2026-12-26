import Offset2D from "../__utils__/structures/Offset2D";
import type { AxisSpec } from "../__utils__/structures/axisSpec";
import { ALL_AXES_SPECS } from "../__utils__/structures/axisSpec";
import type {
	TestScenario,
	TestScenarioStep,
	TestScenarioStepsGroup,
} from "../__utils__/structures/scenario";
import type { E2EInteraction } from "../__utils__/testsConfig";
import testsConfig, {
	isTestsConfigWhitelistItemAllowed,
} from "../__utils__/testsConfig";
import { BAR_SAFETY_HIT_MARGIN } from "../e2e/__utils__/constants";

function conditionallySkipInteractionForGroupOfSteps(
	category: E2EInteraction,
	steps: Array<TestScenarioStep>,
	shouldAssertScreenshot: boolean,
): TestScenarioStepsGroup<E2EInteraction> {
	let isInteractionAllowed = isTestsConfigWhitelistItemAllowed(
		"e2e",
		"whitelistedInteractions",
		category,
	);

	return {
		groupName: category,
		steps,
		shouldBeSkipped: !isInteractionAllowed,
		shouldAssertScreenshot,
	};
}

function generateStepGroupConfigurationApplicator(axisSpec: AxisSpec) {
	return (group: TestScenarioStepsGroup<E2EInteraction>) => ({
		...group,
		shouldBeSkipped: testsConfig.e2e.testedAxes.includes(axisSpec)
			? group.shouldBeSkipped
			: true,
	});
}

/** Drags of the points of a chart with two datasets of six values each, on every axis. */
const pointSteps = ALL_AXES_SPECS.flatMap((axisSpec) => {
	const shouldAssertScreenshot = axisSpec === "both";

	return [
		conditionallySkipInteractionForGroupOfSteps(
			"standardDragging",
			[
				{
					// dataset index 0 point index 0 -> dataset index 0 point index 1
					axisSpec,
					dragPointSpec: { datasetIndex: 0, index: 0 },
					dragDestPointSpecOrStartPointOffset: {
						datasetIndex: 0,
						index: 1,
					},
				},
				{
					// dataset index 0 point index 2 -> point position offset by +0.8 of a single unit on x and +1.25 of a single unit on y
					// tests moving to that point's coordinates themselves, asserts that the position is not modified (except for the magnet, if applicable)
					axisSpec,
					dragPointSpec: { datasetIndex: 0, index: 2 },
					dragDestPointSpecOrStartPointOffset: new Offset2D({
						xAbs: 0.8, // in chart-value units
						yAbs: 1.25, // in chart-value units
					}),
				},
				{
					// dataset index 0 point index 2 -> dataset index 0 point index 2
					// tests moving to that point's coordinates themselves, asserts that the position is not modified (except for the magnet, if applicable)
					axisSpec,
					dragPointSpec: { datasetIndex: 0, index: 2 },
					dragDestPointSpecOrStartPointOffset: {
						datasetIndex: 0,
						index: 2,
					},
				},
				{
					// dataset index 1 point index 3 -> dataset index 0 point index 3 offset by -0.1 of a single unit on x and +0.1 of a single unit on y
					axisSpec,
					dragPointSpec: { datasetIndex: 1, index: 3 },
					dragDestPointSpecOrStartPointOffset: {
						datasetIndex: 0,
						index: 3,
						additionalOffset: new Offset2D({
							xAbs: -0.1, // in chart-value units
							yAbs: 0.1, // in chart-value units
						}),
					},
				},
				{
					// dataset index 1 point index 2 -> point position offset by +0.18 of a single unit on x and +0.5 of a single unit on y
					axisSpec,
					dragPointSpec: { datasetIndex: 1, index: 2 },
					dragDestPointSpecOrStartPointOffset: new Offset2D({
						xAbs: 0.18, // in chart-value units
						yAbs: 0.5, // in chart-value units
					}),
				},
			],
			shouldAssertScreenshot,
		),
		...(axisSpec === "both"
			? [
					conditionallySkipInteractionForGroupOfSteps(
						"draggingToCanvasBoundsX",
						[
							{
								// dataset index 0 point index 2 -> -150% (up to this value, clipped to window size in drag fixture) of the chart width on x (to the bounds of the chart to the left)
								axisSpec,
								dragPointSpec: { datasetIndex: 0, index: 2 },
								dragDestPointSpecOrStartPointOffset: new Offset2D({
									xRelative: -1.5,
									yRelative: 0,
								}),
							},
							{
								// dataset index 0 point index 3 -> +150% (up to this value, clipped to window size in drag fixture) of the chart width on x (to the bounds of the chart to the right)
								axisSpec,
								dragPointSpec: { datasetIndex: 0, index: 3 },
								dragDestPointSpecOrStartPointOffset: new Offset2D({
									xRelative: 1.5,
									yRelative: 0,
								}),
							},
						],
						shouldAssertScreenshot,
					),
					conditionallySkipInteractionForGroupOfSteps(
						"draggingToCanvasBoundsY",
						[
							{
								// dataset index 0 point index 2 -> -150% (up to this value, clipped to window size in drag fixture) of the chart height on y (to the bounds of the chart to the top)
								axisSpec,
								dragPointSpec: { datasetIndex: 0, index: 2 },
								dragDestPointSpecOrStartPointOffset: new Offset2D({
									xRelative: 0,
									yRelative: -1.5,
								}),
							},
							{
								// dataset index 0 point index 3 -> +150% (up to this value, clipped to window size in drag fixture) of the chart height on y (to the bounds of the chart to the bottom)
								axisSpec,
								dragPointSpec: { datasetIndex: 0, index: 3 },
								dragDestPointSpecOrStartPointOffset: new Offset2D({
									xRelative: 0,
									yRelative: 1.5,
								}),
							},
						],
						shouldAssertScreenshot,
					),
				]
			: []),
	].map(generateStepGroupConfigurationApplicator(axisSpec));
});

/**
 * The same drags for bars. Since the bar chart does not support hit radius extension, we need to be precise
 * and as testing is not perfectly precise, we want a safety margin: we start
 * dragging from a bit inside of the bar's end to make sure we hit the bar.
 */
function barSteps(safetyMargin: Offset2D) {
	return pointSteps.map((group) => ({
		...group,
		steps: group.steps.map((step) => ({
			...step,
			dragPointSpec: {
				...step.dragPointSpec,
				additionalOffset: safetyMargin,
			},
		})),
	}));
}

const verticalBarSteps = barSteps(
	new Offset2D({
		yAbs: -BAR_SAFETY_HIT_MARGIN,
		scalable: false,
		shouldBeLogged: false,
	}),
);

const horizontalBarSteps = barSteps(
	new Offset2D({
		xAbs: BAR_SAFETY_HIT_MARGIN,
		yAbs: -BAR_SAFETY_HIT_MARGIN,
		scalable: false,
		shouldBeLogged: false,
	}),
);

/**
 * What the E2E tests do with the chart of each demo (see demos/index.ts), by the id of the demo.
 * The tests of a demo that is not listed are skipped: the other chart types are too complex to test in E2E, at least for now.
 */
export const TestScenarios: Record<string, TestScenario<E2EInteraction>> = {
	"line-categorical": { stepGroups: pointSteps, isCategoricalX: true },
	"line-linear": { stepGroups: pointSteps },
	"line-linear-custom-interaction": {
		stepGroups: pointSteps,
		// the demo only allows dragging along the y-axis
		forceDraggableAxis: "y",
		excludedTestSuites: ["interaction"],
	},
	// not in the "interaction" suite, which compares screenshots
	"line-parsing": {
		stepGroups: pointSteps,
		excludedTestSuites: ["interaction"],
	},
	bar: { stepGroups: verticalBarSteps, isCategoricalX: true },
	"bar-horizontal": { stepGroups: horizontalBarSteps, isCategoricalY: true },
};
