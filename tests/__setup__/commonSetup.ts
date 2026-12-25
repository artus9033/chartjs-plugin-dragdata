import { euclideanDistance } from "../__utils__/cartesian";
import type Point2D from "../__utils__/structures/Point2D";

type MatcherUtils = Record<
	"printExpected" | "printReceived",
	(value: unknown) => string
>;

// matchers shared by Vitest & Playwright; each runner registers them with its own `expect` (see vitestSetup.ts & playwrightSetup.ts),
// so that this module does not load Playwright at runtime (it cannot be loaded inside the jsdom environment)
export const customMatchers = {
	pointsToBeClose(
		this: { utils: MatcherUtils },
		p1: Point2D,
		p2: Point2D,
		maxDistancePx: number = 2,
		additionalInfo?: string,
	) {
		const absDistance = Math.abs(euclideanDistance(p1, p2)),
			pass = absDistance <= maxDistancePx;

		if (pass) {
			return {
				message: () =>
					`Expected the points to be absolutely-distant by at most: ${this.utils.printExpected(
						maxDistancePx,
					)}\n` + `Actual distance: ${this.utils.printReceived(absDistance)}`,
				pass: true,
			};
		}

		return {
			message: () =>
				`Expected the points to be absolutely-distant by at most: ${this.utils.printExpected(
					maxDistancePx,
				)}\n` +
				`Actual distance: ${this.utils.printReceived(absDistance)}\n\n` +
				`The points:\n\t> expected: ${this.utils.printExpected(p2.toString())}\n\t> actual: ${this.utils.printExpected(p1.toString())}` +
				`${additionalInfo ? `\n\nAdditional information:\n${additionalInfo}` : ""}`,
			pass: false,
		};
	},
};
