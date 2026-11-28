import { parseFare } from "./rideValidation";
import { describe, test, expect } from "@jest/globals";

describe("Ride Fare Validation", () => {
  test("accepts a valid fare", () => {
    expect(parseFare("50")).toBe(50);
  });

  test("accepts a decimal fare", () => {
    expect(parseFare("25.5")).toBe(25.5);
  });

  test("identifies invalid fare text", () => {
    expect(Number.isNaN(parseFare("abc"))).toBe(true);
  });
});
