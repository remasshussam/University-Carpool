// Small pure helpers for the Ride Experience screens, kept apart so they can be unit tested.

/** Up to two initials from a name, e.g. "Ahmed Shakib" → "AS". */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return "?";
  }

  return (words[0].charAt(0) + (words[1]?.charAt(0) ?? "")).toUpperCase();
}

/** Time of a chat message in Cairo time, e.g. "3:05 PM". Empty when there is no message. */
export function formatChatTime(createdAt: string | null | undefined): string {
  if (!createdAt) {
    return "";
  }

  const date = new Date(createdAt);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString("en-US", {
    timeZone: "Africa/Cairo",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** A driver can complete a ride only while it is active and after its departure time. */
export function canCompleteRide(
  ride: { status: string; departure_time: string } | null | undefined,
  now: number,
): boolean {
  if (!ride || ride.status !== "active") {
    return false;
  }

  const departure = new Date(ride.departure_time).getTime();

  return !Number.isNaN(departure) && departure <= now;
}
