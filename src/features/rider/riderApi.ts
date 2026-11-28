
import type { Ride } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

export type AvailableRide = Ride & {
  driver_name: string;
  driver_rating: number | null;
};

export async function getAvailableRides(): Promise<AvailableRide[]> {
  const { data, error } = await supabase
    .from("rides")
    .select("*, profiles!rides_driver_id_fkey(full_name, average_rating)")
    .eq("status", "active")
    .gt("departure_time", new Date().toISOString())
    .gt("available_seats", 0)
    .order("departure_time", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  const rows = data ?? [];
  const driverIds: string[] = [];

  for (const ride of rows) {
    if (!driverIds.includes(ride.driver_id)) {
      driverIds.push(ride.driver_id);
    }
  }

  const ratings: {
    id: string;
    rating: number;
  }[] = [];

  if (driverIds.length > 0) {
    const { data: reviews, error: reviewsError } = await supabase
      .from("reviews")
      .select("reviewed_user_id, stars")
      .in("reviewed_user_id", driverIds);

    if (!reviewsError && reviews) {
      for (const driverId of driverIds) {
        let total = 0;
        let count = 0;

        for (const review of reviews) {
          if (review.reviewed_user_id === driverId) {
            total = total + review.stars;
            count = count + 1;
          }
        }

        if (count > 0) {
          ratings.push({
            id: driverId,
            rating: total / count,
          });
        }
      }
    }
  }

  return rows.map((ride) => {
    const profile = ride.profiles as {
      full_name: string | null;
      average_rating: number | null;
    } | null;

    const driverRating = ratings.find(
      (item) => item.id === ride.driver_id,
    );

    return {
      id: ride.id,
      driver_id: ride.driver_id,
      pickup_point: ride.pickup_point,
      dropoff_point: ride.dropoff_point,
      departure_time: ride.departure_time,
      total_seats: ride.total_seats,
      available_seats: ride.available_seats,
      fare: ride.fare,
      status: ride.status,
      created_at: ride.created_at,
      updated_at: ride.updated_at,
      driver_name: profile?.full_name ?? "Driver",
      driver_rating:
        driverRating?.rating ?? profile?.average_rating ?? null,
    };
  }) as AvailableRide[];
}

export async function requestRide(rideId: string): Promise<void> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in to request a ride.");
  }

  const { data: ride, error: rideError } = await supabase
    .from("rides")
    .select("id, driver_id, status, departure_time, available_seats")
    .eq("id", rideId)
    .maybeSingle();

  if (rideError) {
    throw new Error(rideError.message);
  }

  if (!ride) {
    throw new Error("Ride not found.");
  }

  if (ride.driver_id === user.id) {
    throw new Error("You cannot request your own ride.");
  }

  if (
    ride.status !== "active" ||
    new Date(ride.departure_time).getTime() <= Date.now()
  ) {
    throw new Error("This ride is no longer available.");
  }

  if (ride.available_seats < 1) {
    throw new Error("No available seats on this ride.");
  }

  const { data: existingRequests, error: existingError } = await supabase
    .from("ride_requests")
    .select("id, status")
    .eq("ride_id", rideId)
    .eq("rider_id", user.id)
    .in("status", ["pending", "accepted"])
    .limit(1);

  if (existingError) {
    throw new Error(existingError.message);
  }

  if (existingRequests && existingRequests.length > 0) {
    throw new Error("You already have an active request for this ride.");
  }

  const { error: requestError } = await supabase
    .from("ride_requests")
    .insert({
      ride_id: rideId,
      rider_id: user.id,
      requested_seats: 1,
      status: "pending",
    });

  if (requestError) {
    throw new Error(requestError.message);
  }
}

export async function cancelRideRequest(requestId: string): Promise<void> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in to cancel your request.");
  }

  const { error } = await supabase.rpc("rider_cancel_request", {
    p_request_id: requestId,
  });

  if (error) {
    throw new Error(error.message);
  }
}
