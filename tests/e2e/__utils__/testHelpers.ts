import { test } from "playwright-test-coverage";

import { demos } from "../../../demos";
import { TestScenarios } from "../../__data__/data";
import type { TestScenario } from "../../__utils__/structures/scenario";
import type { E2EInteraction } from "../../__utils__/testsConfig";
import { isTestsConfigWhitelistItemAllowed } from "../../__utils__/testsConfig";
import type { TestSuiteIdentifier } from "./types";

/** Generates the tests of a suite for every demo, skipping those that are not to be tested. */
export function describeEachChartType(
	testGenerator: (
		demo: string,
		scenario: TestScenario<E2EInteraction>,
	) => void | Promise<void>,
	/** used for excluding demos from specific test suites based on their scenario in tests/__data__/data.ts */
	testSuiteIdentifier: TestSuiteIdentifier,
) {
	const unknownIds = Object.keys(TestScenarios).filter(
		(id) => !demos.some((demo) => demo.id === id),
	);
	if (unknownIds.length > 0) {
		throw new Error(
			`tests/__data__/data.ts has scenarios for demos that do not exist: ${unknownIds.join(", ")}`,
		);
	}

	for (const { id } of demos) {
		const scenario = TestScenarios[id] ?? {
			skipE2ETesting: true,
			stepGroups: [],
		};

		(isTestsConfigWhitelistItemAllowed("e2e", "whitelistedDemos", id) &&
			scenario.skipE2ETesting !== true &&
			!scenario.excludedTestSuites?.includes(testSuiteIdentifier)
			? test.describe
			: test.describe.skip)(`${id} chart`, async () => {
			await testGenerator(id, scenario);
		});
	}
}

export function hasGUI() {
	if (process.argv.includes("--headed") || process.argv.includes("--ui"))
		process.env.HEADED_MODE = "1";

	return Boolean(process.env.HEADED_MODE);
}
