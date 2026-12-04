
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

export async function getMyRequests(): Promise<DisplayRequest[]> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw new Error(authError.message);
  }

  if (!user) {
    throw new Error("Please log in to view your requests.");
  }

  const { data: requestData, error: requestError } = await supabase
    .from("ride_requests")
    .select("id, ride_id, status, created_at")
    .eq("rider_id", user.id)
    .order("created_at", { ascending: false });

  if (requestError) {
    throw new Error(requestError.message);
  }

  const savedRequests = requestData ?? [];

  if (savedRequests.length === 0) {
    return [];
  }

  const rideIds = savedRequests.map((request) => request.ride_id);

  const { data: rideData, error: rideError } = await supabase
    .from("rides")
    .select(
      "id, driver_id, pickup_point, dropoff_point, departure_time, fare",
    )
    .in("id", rideIds);

  if (rideError) {
    throw new Error(rideError.message);
  }

  const savedRides = rideData ?? [];
  const driverIds = savedRides.map((ride) => ride.driver_id);

  let driverProfiles: {
    id: string;
    full_name: string | null;
  }[] = [];

  if (driverIds.length > 0) {
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", driverIds);

    if (profileError) {
      throw new Error(profileError.message);
    }

    driverProfiles = profileData ?? [];
  }

  const results: DisplayRequest[] = savedRequests.map((request) => {
    const ride = savedRides.find((item) => item.id === request.ride_id);

    const profile = driverProfiles.find(
      (item) => item.id === ride?.driver_id,
    );

    const date = ride ? new Date(ride.departure_time) : null;

    const status: Status =
      request.status === "canceled" || request.status === "cancelled"
        ? "cancelled"
        : request.status === "accepted"
          ? "accepted"
          : request.status === "rejected"
            ? "rejected"
            : "pending";

    return {
      id: request.id,
      rideId: request.ride_id,
      driver: profile?.full_name?.trim() || "Driver",
      from: ride?.pickup_point ?? "Unavailable",
      to: ride?.dropoff_point ?? "Unavailable",
      date: date ? date.toLocaleDateString() : "-",
      time: date
        ? date.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "-",
      fare: ride?.fare ?? 0,
      status,
    };
  });

  return results;
}

export type Status = "pending" | "accepted" | "rejected" | "cancelled";

export type DisplayRequest = {
  id: string;
  rideId: string;
  driver: string;
  from: string;
  to: string;
  date: string;
  time: string;
  fare: number;
  status: Status;
};

export type Notification = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  ride_id: string | null;
  request_id: string | null;
  is_read: boolean;
  created_at: string;
};

export async function getMyNotifications(): Promise<{
  userId: string;
  notifications: Notification[];
}> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw new Error(authError.message);

  if (!user) {
    throw new Error("Please log in to view notifications.");
  }

  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return {
    userId: user.id,
    notifications: (data ?? []) as Notification[],
  };
}

export async function markNotificationRead(
  id: string,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false);

  if (error) throw new Error(error.message);
}

export async function getHomeRides(): Promise<HomeRide[]> {
  const { data, error: ridesError } = await supabase
    .from("rides")
    .select(
      "id, driver_id, pickup_point, dropoff_point, departure_time, fare, available_seats",
    )
    .eq("status", "active")
    .gt("departure_time", new Date().toISOString())
    .gt("available_seats", 0)
    .order("departure_time", { ascending: true });

  if (ridesError) {
    throw new Error(ridesError.message);
  }

  const availableRides = (data ?? []) as RideRow[];
  const driverIds = availableRides.map((ride) => ride.driver_id);

  let profiles: {
    id: string;
    full_name: string | null;
  }[] = [];

  let reviews: {
    reviewed_user_id: string;
    stars: number;
  }[] = [];

  if (driverIds.length > 0) {
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", driverIds);

    if (profileError) {
      throw new Error(profileError.message);
    }

    profiles = profileData ?? [];

    const { data: reviewData, error: reviewError } = await supabase
      .from("reviews")
      .select("reviewed_user_id, stars")
      .in("reviewed_user_id", driverIds);

    if (reviewError) {
      throw new Error(reviewError.message);
    }

    reviews = reviewData ?? [];
  }

  const formattedRides: HomeRide[] = availableRides.map((ride) => {
    const profile = profiles.find((item) => item.id === ride.driver_id);

    let totalRating = 0;
    let ratingCount = 0;

    for (const review of reviews) {
      if (review.reviewed_user_id === ride.driver_id) {
        totalRating = totalRating + review.stars;
        ratingCount = ratingCount + 1;
      }
    }

    let rating: number | null = null;

    if (ratingCount > 0) {
      rating = totalRating / ratingCount;
    }

    return {
      id: ride.id,
      driver: profile?.full_name?.trim() || "Uni Carpool Driver",
      rating,
      from: ride.pickup_point,
      to: ride.dropoff_point,
      departureTime: ride.departure_time,
      price: Number(ride.fare),
      seats: ride.available_seats,
    };
  });

  return formattedRides;
}

export type HomeRide = {
  id: string;
  driver: string;
  rating: number | null;
  from: string;
  to: string;
  departureTime: string;
  price: number;
  seats: number;
};

export type RideRow = {
  id: string;
  driver_id: string;
  pickup_point: string;
  dropoff_point: string;
  departure_time: string;
  fare: number;
  available_seats: number;
};
