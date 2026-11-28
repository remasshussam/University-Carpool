import { rides } from "./riderData";

export type SearchRide = (typeof rides)[number];

export function searchRides(
  search: string,
  sortBy: string,
  sourceRides: SearchRide[] = rides,
): SearchRide[] {
  const query = search.trim().toLowerCase();

  return sourceRides
    .filter(
      (ride) =>
        ride.from.toLowerCase().includes(query) ||
        ride.to.toLowerCase().includes(query) ||
        ride.driver.toLowerCase().includes(query),
    )
    .sort((a, b) =>
      sortBy === "cheapest"
        ? a.price - b.price
        : sortBy === "top"
          ? b.rating - a.rating
          : 0,
    );
}
