import { supabase } from "@/lib/supabase";

export type ChatMessage = {
  id: string;
  ride_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
};

export async function getConversation(
  rideId: string,
  otherUserId: string,
): Promise<{ userId: string; messages: ChatMessage[] }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw new Error(authError.message);

  if (!user) {
    throw new Error("Please log in to view your messages.");
  }

  const { data, error } = await supabase
    .from("messages")
    .select("id, ride_id, sender_id, receiver_id, content, created_at")
    .eq("ride_id", rideId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);

  const messages = ((data ?? []) as ChatMessage[]).filter(
    (item) =>
      (item.sender_id === user.id && item.receiver_id === otherUserId) ||
      (item.sender_id === otherUserId && item.receiver_id === user.id),
  );

  return { userId: user.id, messages };
}

export async function sendChatMessage(
  rideId: string,
  senderId: string,
  receiverId: string,
  content: string,
): Promise<void> {
  const { error } = await supabase.from("messages").insert({
    ride_id: rideId,
    sender_id: senderId,
    receiver_id: receiverId,
    content,
  });

  if (error) throw new Error(error.message);
}

export async function getMyChats(): Promise<Chat[]> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw new Error(authError.message);
  if (!user) throw new Error("Please log in.");

  const { data: driverRides, error: ridesError } = await supabase
    .from("rides")
    .select("id")
    .eq("driver_id", user.id);

  if (ridesError) throw new Error(ridesError.message);

  const { data: riderRequests, error: riderError } = await supabase
    .from("ride_requests")
    .select("ride_id")
    .eq("rider_id", user.id)
    .eq("status", "accepted");

  if (riderError) throw new Error(riderError.message);

  const conversations: {
    rideId: string;
    otherUserId: string;
  }[] = [];

  const driverRideIds = (driverRides ?? []).map((ride) => ride.id);

  if (driverRideIds.length > 0) {
    const { data: requests, error: requestError } = await supabase
      .from("ride_requests")
      .select("ride_id, rider_id")
      .in("ride_id", driverRideIds)
      .eq("status", "accepted");

    if (requestError) throw new Error(requestError.message);

    for (const request of requests ?? []) {
      conversations.push({
        rideId: request.ride_id,
        otherUserId: request.rider_id,
      });
    }
  }

  const acceptedRideIds = (riderRequests ?? []).map(
    (request) => request.ride_id,
  );

  if (acceptedRideIds.length > 0) {
    const { data: rides, error: rideError } = await supabase
      .from("rides")
      .select("id, driver_id")
      .in("id", acceptedRideIds);

    if (rideError) throw new Error(rideError.message);

    for (const ride of rides ?? []) {
      conversations.push({
        rideId: ride.id,
        otherUserId: ride.driver_id,
      });
    }
  }

  const uniqueConversations: {
    rideId: string;
    otherUserId: string;
  }[] = [];

  for (const conversation of conversations) {
    const exists = uniqueConversations.some(
      (item) =>
        item.rideId === conversation.rideId &&
        item.otherUserId === conversation.otherUserId,
    );

    if (!exists && conversation.otherUserId !== user.id) {
      uniqueConversations.push(conversation);
    }
  }

  if (uniqueConversations.length === 0) {
    return [];
  }

  const userIds = uniqueConversations.map((item) => item.otherUserId);

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", userIds);

  if (profilesError) throw new Error(profilesError.message);

  const rideIds = uniqueConversations.map((item) => item.rideId);

  const { data: messages, error: messagesError } = await supabase
    .from("messages")
    .select("ride_id, sender_id, receiver_id, content, created_at")
    .in("ride_id", rideIds)
    .order("created_at", { ascending: false });

  if (messagesError) throw new Error(messagesError.message);

  const result: Chat[] = [];

  for (const conversation of uniqueConversations) {
    const profile = (profiles ?? []).find(
      (item) => item.id === conversation.otherUserId,
    );

    const name = profile?.full_name || "Uni Carpool User";

    const words = name.trim().split(" ");
    const initials = (
      words[0]?.charAt(0) + (words[1]?.charAt(0) || "")
    ).toUpperCase();

    const lastMessage = (messages ?? []).find(
      (item) =>
        item.ride_id === conversation.rideId &&
        ((item.sender_id === user.id &&
          item.receiver_id === conversation.otherUserId) ||
          (item.sender_id === conversation.otherUserId &&
            item.receiver_id === user.id)),
    );

    result.push({
      id: `${conversation.rideId}-${conversation.otherUserId}`,
      rideId: conversation.rideId,
      otherUserId: conversation.otherUserId,
      name,
      initials,
      message: lastMessage?.content || "Start a conversation",
      time: lastMessage
        ? new Date(lastMessage.created_at).toLocaleTimeString("en-US", {
            timeZone: "Africa/Cairo",
            hour: "numeric",
            minute: "2-digit",
          })
        : "",
      lastMessageTime: lastMessage?.created_at || "",
    });
  }

  result.sort((a, b) =>
    b.lastMessageTime.localeCompare(a.lastMessageTime),
  );

  return result;
}

export type Chat = {
  id: string;
  rideId: string;
  otherUserId: string;
  name: string;
  initials: string;
  message: string;
  time: string;
  lastMessageTime: string;
};

export type RideDetails = {
  id: string;
  driver_id: string;
  pickup_point: string;
  dropoff_point: string;
  departure_time: string;
  fare: number;
  total_seats: number;
  available_seats: number;
  status: string;
};

export type AcceptedRider = {
  id: string;
  name: string;
  rated: boolean;
};

export async function getRideForCompletion(rideId: string): Promise<{
  ride: RideDetails;
  riders: AcceptedRider[];
}> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw new Error(authError.message);
  }

  if (!user) {
    throw new Error("Please log in.");
  }

  const { data: rideData, error: rideError } = await supabase
    .from("rides")
    .select(
      "id, driver_id, pickup_point, dropoff_point, departure_time, fare, total_seats, available_seats, status",
    )
    .eq("id", rideId)
    .single();

  if (rideError) {
    throw new Error(rideError.message);
  }

  if (!rideData) {
    throw new Error("Ride not found.");
  }

  if (rideData.driver_id !== user.id) {
    throw new Error("Only the ride driver can complete this ride.");
  }

  const { data: requests, error: requestsError } = await supabase
    .from("ride_requests")
    .select("rider_id")
    .eq("ride_id", rideId)
    .eq("status", "accepted");

  if (requestsError) {
    throw new Error(requestsError.message);
  }

  const riderIds = [
    ...new Set((requests ?? []).map((request) => request.rider_id)),
  ];

  if (riderIds.length === 0) {
    return { ride: rideData as RideDetails, riders: [] };
  }

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", riderIds);

  if (profilesError) {
    throw new Error(profilesError.message);
  }

  const { data: reviews, error: reviewsError } = await supabase
    .from("reviews")
    .select("reviewed_user_id")
    .eq("ride_id", rideId)
    .eq("reviewer_id", user.id);

  if (reviewsError) {
    throw new Error(reviewsError.message);
  }

  const acceptedRiders = riderIds.map((id) => {
    const profile = (profiles ?? []).find((item) => item.id === id);

    return {
      id,
      name: profile?.full_name?.trim() || "Uni Carpool User",
      rated: (reviews ?? []).some(
        (review) => review.reviewed_user_id === id,
      ),
    };
  });

  return { ride: rideData as RideDetails, riders: acceptedRiders };
}

export async function completeRideAsDriver(rideId: string): Promise<void> {
  const { error } = await supabase.rpc("driver_complete_ride", {
    p_ride_id: rideId,
  });

  if (error) throw new Error(error.message);
}
