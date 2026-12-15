import * as matchers from "@testing-library/jest-dom/matchers";
import type {} from "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, expect } from "vitest";

// Register jest-dom matchers (toBeInTheDocument, toHaveAttribute, ...) explicitly.
// The "@testing-library/jest-dom/vitest" side-effect entry did not attach them
// under Vitest 5, which made every DOM assertion fail with "Invalid Chai property".
expect.extend(matchers);

afterEach(() => {
  cleanup();
});
