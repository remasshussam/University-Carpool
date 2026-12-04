import { describe, test, expect } from "@jest/globals";
import {
  canCompleteRide,
  formatChatTime,
  getInitials,
} from "./rideExperienceHelpers";

describe("Chat list initials", () => {
  test("takes the first letter of the first two names", () => {
    expect(getInitials("Ahmed Shakib")).toBe("AS");
  });

  test("works with one name and extra spaces", () => {
    expect(getInitials("  remas  ")).toBe("R");
    expect(getInitials("habiba   sayed  ali")).toBe("HS");
  });

  test("an empty name shows a question mark", () => {
    expect(getInitials("   ")).toBe("?");
  });
});

describe("Chat message time", () => {
  test("shows the time in Cairo", () => {
    // 13:05 UTC is 3:05 PM in Cairo (UTC+2, no daylight saving in December).
    expect(formatChatTime("2026-12-05T13:05:00Z")).toMatch(/^3:05\sPM$/);
  });

  test("is empty when there is no message or the date is invalid", () => {
    expect(formatChatTime("")).toBe("");
    expect(formatChatTime(null)).toBe("");
    expect(formatChatTime("not a date")).toBe("");
  });
});

describe("Ride completion", () => {
  const now = new Date("2026-12-05T12:00:00Z").getTime();

  test("an active ride that has departed can be completed", () => {
    const ride = { status: "active", departure_time: "2026-12-05T08:00:00Z" };

    expect(canCompleteRide(ride, now)).toBe(true);
  });

  test("a ride that has not departed yet cannot be completed", () => {
    const ride = { status: "active", departure_time: "2026-12-05T18:00:00Z" };

    expect(canCompleteRide(ride, now)).toBe(false);
  });

  test("completed or canceled rides cannot be completed again", () => {
    expect(
      canCompleteRide({ status: "completed", departure_time: "2026-12-05T08:00:00Z" }, now),
    ).toBe(false);
    expect(
      canCompleteRide({ status: "canceled", departure_time: "2026-12-05T08:00:00Z" }, now),
    ).toBe(false);
  });

  test("no ride or a bad date cannot be completed", () => {
    expect(canCompleteRide(null, now)).toBe(false);
    expect(canCompleteRide({ status: "active", departure_time: "oops" }, now)).toBe(false);
  });
});
