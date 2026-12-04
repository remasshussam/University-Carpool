-- Uni Carpool – Ride Experience: the driver marks a ride as completed.
-- Called from the Ride Completion screen (rideExperienceApi.ts → completeRideAsDriver).
-- Same rules as the screen: only the ride's driver, only an active ride,
-- and only after its departure time.

create or replace function public.driver_complete_ride(p_ride_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_driver_id uuid;
  v_status text;
  v_departure_time timestamptz;
begin
  if v_user_id is null then
    raise exception 'Please log in to complete this ride.';
  end if;

  select driver_id, status, departure_time
  into v_driver_id, v_status, v_departure_time
  from public.rides
  where id = p_ride_id
  for update;

  if not found then
    raise exception 'Ride not found.';
  end if;

  if v_driver_id <> v_user_id then
    raise exception 'Only the ride driver can complete this ride.';
  end if;

  if v_status <> 'active' then
    raise exception 'Only active rides can be completed. Current status: %', v_status;
  end if;

  if v_departure_time > now() then
    raise exception 'This ride can only be completed after its departure time.';
  end if;

  update public.rides
  set status = 'completed'
  where id = p_ride_id;
end;
$$;

grant execute on function public.driver_complete_ride(uuid) to authenticated;

notify pgrst, 'reload schema';
