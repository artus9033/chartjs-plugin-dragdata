import commonGlobalSetup from "./commonGlobalSetup";

// run just once, not for each Vitest worker
export default function () {
	commonGlobalSetup(["unit", "integration"]);
}
