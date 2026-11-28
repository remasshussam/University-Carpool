import { describe, test, expect } from "@jest/globals";
import { searchRides } from "./rideSearch";
import { rides } from "./riderData";

describe("Ride Search", () => {
  test("shows all rides when search is empty", () => {
    expect(searchRides("", "all")).toHaveLength(rides.length);
  });

  test("finds rides by pickup location", () => {
    const location = rides[0].from;
    const results = searchRides(location, "all");

    expect(results.length).toBeGreaterThan(0);
    expect(results.some((ride) => ride.id === rides[0].id)).toBe(true);
  });

  test("returns no rides for an unknown search", () => {
    expect(searchRides("xyzunknownlocation999", "all")).toHaveLength(0);
  });

  test("sorts rides by cheapest fare", () => {
    const results = searchRides("", "cheapest");

    for (let i = 1; i < results.length; i++) {
      expect(results[i].price).toBeGreaterThanOrEqual(results[i - 1].price);
    }
  });

  test("sorts rides by highest driver rating", () => {
    const results = searchRides("", "top");

    for (let i = 1; i < results.length; i++) {
      expect(results[i].rating).toBeLessThanOrEqual(results[i - 1].rating);
    }
  });
});
