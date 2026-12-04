import { describe, test, expect } from "@jest/globals";
import { searchRides, type SearchableRide } from "./rideSearch";

const sampleRides: SearchableRide[] = [
  {
    id: "1",
    pickup_point: "Nasr City",
    dropoff_point: "BUE University",
    driver_name: "Ahmed Mohamed",
    driver_rating: 4.8,
    departure_time: "2026-12-01T08:00:00Z",
    available_seats: 2,
    fare: 50,
  },
  {
    id: "2",
    pickup_point: "Heliopolis",
    dropoff_point: "BUE University",
    driver_name: "Sara Ali",
    driver_rating: 4.9,
    departure_time: "2026-12-01T07:00:00Z",
    available_seats: 3,
    fare: 60,
  },
  {
    id: "3",
    pickup_point: "Maadi",
    dropoff_point: "BUE University",
    driver_name: "Omar Khaled",
    driver_rating: null,
    departure_time: "2026-12-01T09:00:00Z",
    available_seats: 1,
    fare: 40,
  },
];

describe("Ride Search", () => {
  test("shows all rides when search is empty", () => {
    expect(searchRides(sampleRides, "", "all")).toHaveLength(3);
  });

  test("finds rides by pickup location, ignoring capital letters", () => {
    const results = searchRides(sampleRides, "nasr", "all");

    expect(results).toHaveLength(1);
    expect(results[0].from).toBe("Nasr City");
  });

  test("finds rides by driver name", () => {
    const results = searchRides(sampleRides, "Sara", "all");

    expect(results).toHaveLength(1);
    expect(results[0].driver).toBe("Sara Ali");
  });

  test("returns no rides for an unknown search", () => {
    expect(searchRides(sampleRides, "xyzunknown", "all")).toHaveLength(0);
  });

  test("sorts rides by cheapest fare", () => {
    const results = searchRides(sampleRides, "", "cheapest");

    expect(results.map((ride) => ride.price)).toEqual([40, 50, 60]);
  });

  test("sorts by top rating and puts unrated drivers last", () => {
    const results = searchRides(sampleRides, "", "top");

    expect(results.map((ride) => ride.id)).toEqual(["2", "1", "3"]);
  });

  test("sorts by earliest departure by default", () => {
    const results = searchRides(sampleRides, "", "all");

    expect(results.map((ride) => ride.id)).toEqual(["2", "1", "3"]);
  });
});
