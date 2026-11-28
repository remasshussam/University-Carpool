import { describe, test, expect } from "@jest/globals";
import { validateRideForm, hasFormErrors } from "./rideValidation";

const validRide = {
  pickupPoint: "New Cairo",
  dropoffPoint: "BUE",
  departureDate: "2027-01-15",
  departureTime: "8:00 AM",
  totalSeats: 3,
  fare: "50",
};

const now = new Date(2026, 0, 1);

describe("Ride Creation Validation", () => {
  test("accepts valid ride details", () => {
    const errors = validateRideForm(validRide, now);
    expect(hasFormErrors(errors)).toBe(false);
  });

  test("rejects missing pickup location", () => {
    const errors = validateRideForm({ ...validRide, pickupPoint: "" }, now);
    expect(errors.pickupPoint).toBe("Pickup point is required.");
  });

  test("rejects invalid number of seats", () => {
    const errors = validateRideForm({ ...validRide, totalSeats: 0 }, now);
    expect(errors.totalSeats).toBe("Seats must be an integer from 1 to 6.");
  });

  test("rejects a zero fare", () => {
    const errors = validateRideForm({ ...validRide, fare: "0" }, now);
    expect(errors.fare).toBe("Fare must be a positive number in EGP.");
  });
});
