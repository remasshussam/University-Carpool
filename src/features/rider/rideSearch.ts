export type SearchableRide = {
  id: string;
  pickup_point: string;
  dropoff_point: string;
  driver_name: string;
  driver_rating: number | null;
  departure_time: string;
  available_seats: number;
  fare: number;
};

export type DisplayRide = {
  id: string;
  driver: string;
  rating: number | null;
  from: string;
  to: string;
  time: string;
  seats: number;
  price: number;
  departureTime: string;
};

export function searchRides(
  rides: SearchableRide[],
  search: string,
  sortBy: string,
): DisplayRide[] {
  const query = search.trim().toLowerCase();

  return rides
    .filter(
      (ride) =>
        ride.pickup_point.toLowerCase().includes(query) ||
        ride.dropoff_point.toLowerCase().includes(query) ||
        ride.driver_name.toLowerCase().includes(query),
    )
    .map((ride) => ({
      id: ride.id,
      driver: ride.driver_name,
      rating: ride.driver_rating,
      from: ride.pickup_point,
      to: ride.dropoff_point,
      time: new Date(ride.departure_time).toLocaleString("en-EG", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
      seats: ride.available_seats,
      price: ride.fare,
      departureTime: ride.departure_time,
    }))
    .sort((a, b) => {
      if (sortBy === "cheapest") {
        return a.price - b.price;
      }

      if (sortBy === "top") {
        return (b.rating ?? -1) - (a.rating ?? -1);
      }

      return (
        new Date(a.departureTime).getTime() -
        new Date(b.departureTime).getTime()
      );
    });
}
