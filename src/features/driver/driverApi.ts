import { supabase } from "@/lib/supabase";
import type {
  Profile,
  Ride,
  RideRequest,
  RideRequestWithRider,
} from "@/lib/database.types";
import type {
  CreateRideInput,
  DriverApiResult,
  DriverDashboardStats,
  PendingRequestGroup,
  RideWithBookings,
  UpdateRideInput,
} from "@/features/driver/types";

function fail(error: string, code?: string): DriverApiResult<never> {
  return { ok: false, error, code };
}

export function isUpcomingActive(ride: Ride, now = new Date()): boolean {
  return (
    ride.status === "active" &&
    new Date(ride.departure_time).getTime() > now.getTime()
  );
}

export async function getDriverProfile(): Promise<DriverApiResult<Profile>> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      return fail(error.message, error.code);
    }

    if (!data) {
      return fail("Driver profile was not found.");
    }

    return {
      ok: true,
      data: data as Profile,
    };
  } catch {
    return fail("Unable to load driver profile.");
  }
}

export async function getDriverRides(): Promise<DriverApiResult<Ride[]>> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    const { data, error } = await supabase
      .from("rides")
      .select("*")
      .eq("driver_id", user.id)
      .order("departure_time", { ascending: true });

    if (error) {
      return fail(error.message, error.code);
    }

    return {
      ok: true,
      data: (data ?? []) as Ride[],
    };
  } catch {
    return fail("Unable to load rides. Please try again.");
  }
}

export async function getDriverDashboardStats(): Promise<
  DriverApiResult<DriverDashboardStats>
> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    const { data, error: ridesError } = await supabase
      .from("rides")
      .select("*")
      .eq("driver_id", user.id)
      .eq("status", "active")
      .gt("departure_time", new Date().toISOString())
      .order("departure_time", { ascending: true });

    if (ridesError) {
      return fail(ridesError.message, ridesError.code);
    }

    const upcomingRides = (data ?? []) as Ride[];

    if (upcomingRides.length === 0) {
      return {
        ok: true,
        data: {
          activeRides: 0,
          pendingRequests: 0,
          upcomingRides: [],
        },
      };
    }

    const rideIds = upcomingRides.map((ride) => ride.id);

    const { count, error: requestsError } = await supabase
      .from("ride_requests")
      .select("id", { count: "exact", head: true })
      .in("ride_id", rideIds)
      .eq("status", "pending");

    if (requestsError) {
      return fail(requestsError.message, requestsError.code);
    }

    return {
      ok: true,
      data: {
        activeRides: upcomingRides.length,
        pendingRequests: count ?? 0,
        upcomingRides,
      },
    };
  } catch {
    return fail("Unable to load dashboard statistics.");
  }
}

export async function createRide(
  rideData: CreateRideInput,
): Promise<DriverApiResult<Ride>> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in before publishing a ride.");
    }

    const { data, error } = await supabase
      .from("rides")
      .insert({
        driver_id: user.id,
        pickup_point: rideData.pickup_point,
        dropoff_point: rideData.dropoff_point,
        departure_time: rideData.departure_time,
        total_seats: rideData.total_seats,
        available_seats: rideData.total_seats,
        fare: rideData.fare,
        status: "active",
      })
      .select("*")
      .single();

    if (error) {
      return fail(error.message, error.code);
    }

    if (!data) {
      return fail("Ride could not be saved.");
    }

    return {
      ok: true,
      data: data as Ride,
    };
  } catch {
    return fail("Unable to connect to Supabase. Please try again.");
  }
}

export async function getRideById(
  rideId: string,
): Promise<DriverApiResult<RideWithBookings>> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    const { data: ride, error: rideError } = await supabase
      .from("rides")
      .select("*")
      .eq("id", rideId)
      .eq("driver_id", user.id)
      .maybeSingle();

    if (rideError) {
      return fail(rideError.message, rideError.code);
    }

    if (!ride) {
      return fail("Ride not found.");
    }

    const { data: requests, error: requestsError } = await supabase
      .from("ride_requests")
      .select("requested_seats")
      .eq("ride_id", rideId)
      .eq("status", "accepted");

    if (requestsError) {
      return fail(requestsError.message, requestsError.code);
    }

    const acceptedSeats = (requests ?? []).reduce(
      (total, request) => total + request.requested_seats,
      0,
    );

    return {
      ok: true,
      data: {
        ...(ride as Ride),
        accepted_seats: acceptedSeats,
      },
    };
  } catch {
    return fail("Unable to load ride. Please try again.");
  }
}

export async function updateRide(
  rideId: string,
  updates: UpdateRideInput,
): Promise<DriverApiResult<Ride>> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    const current = await getRideById(rideId);

    if (!current.ok) {
      return fail(current.error, current.code);
    }

    if (
      current.data.status !== "active" ||
      new Date(current.data.departure_time).getTime() <= Date.now()
    ) {
      return fail("Only active upcoming rides can be edited.");
    }

    if (updates.total_seats < current.data.accepted_seats) {
      return fail("Total seats cannot be less than accepted seats.");
    }

    if (
      !updates.pickup_point.trim() ||
      !updates.dropoff_point.trim() ||
      updates.total_seats < 1 ||
      updates.total_seats > 6 ||
      !Number.isFinite(updates.fare) ||
      updates.fare <= 0 ||
      !Number.isFinite(new Date(updates.departure_time).getTime()) ||
      new Date(updates.departure_time).getTime() <= Date.now()
    ) {
      return fail("Please enter valid ride details.");
    }

    const availableSeats = updates.total_seats - current.data.accepted_seats;

    const { data, error } = await supabase
      .from("rides")
      .update({
        pickup_point: updates.pickup_point.trim(),
        dropoff_point: updates.dropoff_point.trim(),
        departure_time: updates.departure_time,
        total_seats: updates.total_seats,
        available_seats: availableSeats,
        fare: updates.fare,
        updated_at: new Date().toISOString(),
      })
      .eq("id", rideId)
      .eq("driver_id", user.id)
      .eq("status", "active")
      .gt("departure_time", new Date().toISOString())
      .select("*")
      .maybeSingle();

    if (error) {
      return fail(error.message, error.code);
    }

    if (!data) {
      return fail("Ride was not updated.");
    }

    return {
      ok: true,
      data: data as Ride,
    };
  } catch {
    return fail("Unable to update ride. Please try again.");
  }
}

export async function cancelRide(
  rideId: string,
): Promise<DriverApiResult<Ride>> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    // Prefer the server-side RPC: it also cancels every pending/accepted
    // request on the ride and notifies the riders. A plain UPDATE would
    // leave riders' requests stuck as "pending"/"accepted" on a dead ride.
    const { data: rpcRide, error: rpcError } = await supabase.rpc(
      "cancel_driver_ride",
      { p_ride_id: rideId },
    );

    if (!rpcError && rpcRide) {
      return {
        ok: true,
        data: rpcRide as Ride,
      };
    }

    // PGRST202 = function not found in this database; fall back to a direct update.
    if (rpcError && rpcError.code !== "PGRST202") {
      return fail(rpcError.message, rpcError.code);
    }

    const { data, error } = await supabase
      .from("rides")
      .update({
        status: "canceled",
        updated_at: new Date().toISOString(),
      })
      .eq("id", rideId)
      .eq("driver_id", user.id)
      .eq("status", "active")
      .select("*")
      .maybeSingle();

    if (error) {
      return fail(error.message, error.code);
    }

    if (!data) {
      return fail("Ride not found or already canceled.");
    }

    return {
      ok: true,
      data: data as Ride,
    };
  } catch {
    return fail("Unable to cancel ride. Please try again.");
  }
}

export async function getDriverPendingRequestGroups(): Promise<
  DriverApiResult<PendingRequestGroup[]>
> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    const { data: ridesData, error: ridesError } = await supabase
      .from("rides")
      .select("*")
      .eq("driver_id", user.id)
      .eq("status", "active")
      .gt("departure_time", new Date().toISOString())
      .order("departure_time", { ascending: true });

    if (ridesError) {
      return fail(ridesError.message, ridesError.code);
    }

    const driverRides = (ridesData ?? []) as Ride[];

    if (driverRides.length === 0) {
      return { ok: true, data: [] };
    }

    const rideIds = driverRides.map((ride) => ride.id);

    const { data: requestsData, error: requestsError } = await supabase
      .from("ride_requests")
      .select("*")
      .in("ride_id", rideIds)
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    if (requestsError) {
      return fail(requestsError.message, requestsError.code);
    }

    const pendingRequests = (requestsData ?? []) as RideRequest[];

    if (pendingRequests.length === 0) {
      return { ok: true, data: [] };
    }

    const riderIds = [
      ...new Set(pendingRequests.map((request) => request.rider_id)),
    ];

    const { data: profilesData, error: profilesError } = await supabase
      .from("profiles")
      .select("*")
      .in("id", riderIds);

    if (profilesError) {
      return fail(profilesError.message, profilesError.code);
    }

    const profiles = (profilesData ?? []) as Profile[];

    const realGroups: PendingRequestGroup[] = driverRides
      .map((ride) => {
        const requests: RideRequestWithRider[] = pendingRequests
          .filter((request) => request.ride_id === ride.id)
          .map((request) => ({
            ...request,
            rider:
              profiles.find((profile) => profile.id === request.rider_id) ??
              null,
          }));

        const acceptedSeats = ride.total_seats - ride.available_seats;

        return {
          ride: {
            ...ride,
            accepted_seats: acceptedSeats,
          },
          requests,
        };
      })
      .filter((group) => group.requests.length > 0);

    return {
      ok: true,
      data: realGroups,
    };
  } catch {
    return fail("Unable to load driver requests. Please try again.");
  }
}

export async function getRideRequests(
  rideId: string,
): Promise<DriverApiResult<RideRequestWithRider[]>> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    const { data: ride, error: rideError } = await supabase
      .from("rides")
      .select("id")
      .eq("id", rideId)
      .eq("driver_id", user.id)
      .maybeSingle();

    if (rideError) {
      return fail(rideError.message, rideError.code);
    }

    if (!ride) {
      return fail("Ride not found.");
    }

    const { data: requestsData, error: requestsError } = await supabase
      .from("ride_requests")
      .select("*")
      .eq("ride_id", rideId)
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    if (requestsError) {
      return fail(requestsError.message, requestsError.code);
    }

    const requests = (requestsData ?? []) as RideRequest[];

    if (requests.length === 0) {
      return { ok: true, data: [] };
    }

    const riderIds = [...new Set(requests.map((request) => request.rider_id))];

    const { data: profilesData, error: profilesError } = await supabase
      .from("profiles")
      .select("*")
      .in("id", riderIds);

    if (profilesError) {
      return fail(profilesError.message, profilesError.code);
    }

    const profiles = (profilesData ?? []) as Profile[];

    const requestsWithRiders: RideRequestWithRider[] = requests.map(
      (request) => ({
        ...request,
        rider:
          profiles.find((profile) => profile.id === request.rider_id) ?? null,
      }),
    );

    return {
      ok: true,
      data: requestsWithRiders,
    };
  } catch {
    return fail("Unable to load ride requests. Please try again.");
  }
}

export async function acceptRideRequest(
  requestId: string,
): Promise<DriverApiResult<RideRequest>> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    const { error } = await supabase.rpc("driver_accept_request", {
      p_request_id: requestId,
    });

    if (error) {
      return fail(error.message, error.code);
    }

    const { data, error: fetchError } = await supabase
      .from("ride_requests")
      .select("*")
      .eq("id", requestId)
      .eq("status", "accepted")
      .maybeSingle();

    if (fetchError) {
      return fail(fetchError.message, fetchError.code);
    }

    if (!data) {
      return fail(
        "Request was processed, but its updated status could not be loaded.",
      );
    }

    return {
      ok: true,
      data: data as RideRequest,
    };
  } catch {
    return fail("Unable to accept request. Please try again.");
  }
}

export async function rejectRideRequest(
  requestId: string,
): Promise<DriverApiResult<RideRequest>> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return fail(authError.message);
    }

    if (!user) {
      return fail("Please log in first.");
    }

    const { error } = await supabase.rpc("driver_reject_request", {
      p_request_id: requestId,
    });

    if (error) {
      return fail(error.message, error.code);
    }

    const { data, error: fetchError } = await supabase
      .from("ride_requests")
      .select("*")
      .eq("id", requestId)
      .eq("status", "rejected")
      .maybeSingle();

    if (fetchError) {
      return fail(fetchError.message, fetchError.code);
    }

    if (!data) {
      return fail(
        "Request was processed, but its updated status could not be loaded.",
      );
    }

    return {
      ok: true,
      data: data as RideRequest,
    };
  } catch {
    return fail("Unable to reject request. Please try again.");
  }
}

export type AcceptedRider = {
  id: string;
  rideId: string;
  name: string;
  rated: boolean;
};

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getAcceptedRiders(
  completedRides: Ride[],
): Promise<AcceptedRider[]> {
  const rideIds = completedRides
    .filter((ride) => ride.status === "completed" && UUID_PATTERN.test(ride.id))
    .map((ride) => ride.id);

  if (rideIds.length === 0) return [];

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw new Error(authError.message);
  if (!user) throw new Error("Please log in.");

  const { data: requests, error: requestsError } = await supabase
    .from("ride_requests")
    .select("ride_id, rider_id")
    .in("ride_id", rideIds)
    .eq("status", "accepted");

  if (requestsError) throw new Error(requestsError.message);
  if (!requests || requests.length === 0) return [];

  const riderIds = [...new Set(requests.map((request) => request.rider_id))];

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", riderIds);

  if (profilesError) throw new Error(profilesError.message);

  const { data: reviews, error: reviewsError } = await supabase
    .from("reviews")
    .select("ride_id, reviewed_user_id")
    .eq("reviewer_id", user.id)
    .in("ride_id", rideIds);

  if (reviewsError) throw new Error(reviewsError.message);

  const result: AcceptedRider[] = [];

  for (const request of requests) {
    if (
      result.some(
        (item) =>
          item.rideId === request.ride_id && item.id === request.rider_id,
      )
    ) {
      continue;
    }

    const profile = (profiles ?? []).find(
      (item) => item.id === request.rider_id,
    );

    const rated = (reviews ?? []).some(
      (review) =>
        review.ride_id === request.ride_id &&
        review.reviewed_user_id === request.rider_id,
    );

    result.push({
      id: request.rider_id,
      rideId: request.ride_id,
      name: profile?.full_name?.trim() || "Uni Carpool User",
      rated,
    });
  }

  return result;
}
