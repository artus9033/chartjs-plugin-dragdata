import { vi } from "vitest";

export const call = vi
	.fn(function (this: unknown, ...args: any[]) {
		var callback = args[0];
		args[0] = this;
		(callback as any).apply(null, args);
		return this;
	})
	.mockReturnThis();

export const select = vi.fn(() => ({ call }));
