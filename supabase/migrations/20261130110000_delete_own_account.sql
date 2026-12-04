create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Please log in to delete your account.';
  end if;

  update public.rides r
  set available_seats = least(r.total_seats, r.available_seats + 1)
  from public.ride_requests rr
  where rr.ride_id = r.id
    and rr.rider_id = v_user_id
    and rr.status = 'accepted'
    and r.status = 'active';

  delete from public.messages
  where sender_id = v_user_id
    or receiver_id = v_user_id
    or ride_id in (select id from public.rides where driver_id = v_user_id);

  delete from public.reviews
  where reviewer_id = v_user_id
    or reviewed_user_id = v_user_id
    or ride_id in (select id from public.rides where driver_id = v_user_id);

  delete from public.notifications
  where user_id = v_user_id
    or ride_id in (select id from public.rides where driver_id = v_user_id)
    or request_id in (
      select id from public.ride_requests
      where rider_id = v_user_id
        or ride_id in (select id from public.rides where driver_id = v_user_id)
    );

  delete from public.ride_requests
  where rider_id = v_user_id
    or ride_id in (select id from public.rides where driver_id = v_user_id);

  delete from public.rides
  where driver_id = v_user_id;

  delete from public.profiles
  where id = v_user_id;

  delete from auth.users
  where id = v_user_id;
end;
$$;

revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

notify pgrst, 'reload schema';
