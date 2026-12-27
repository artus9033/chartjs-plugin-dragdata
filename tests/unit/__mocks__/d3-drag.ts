import { type Mock, vi } from "vitest";

export const drag: Mock = vi.fn(() => ({
	container: vi.fn().mockReturnThis(),
	on: vi.fn().mockReturnThis(),
	apply: vi.fn().mockReturnThis(),
}));
