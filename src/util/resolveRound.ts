import type { PerAxisRoundConfiguration } from "../types";

/**
 * Resolves the number of decimal places for the given axis from the `round` plugin option.
 *
 * @param round the `round` plugin option: a number applying to all axes, or an object with per-axis values
 * @param axis the direction of the value: `x` (horizontal), `y` (vertical) or `r` (radial)
 * @returns the number of decimal places, or `undefined` if no rounding is configured for the axis
 */
export function resolveRound(
	round: number | PerAxisRoundConfiguration | undefined,
	axis: keyof PerAxisRoundConfiguration,
): number | undefined {
	return typeof round === "object" ? round?.[axis] : round;
}
