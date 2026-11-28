create or replace function public.rider_cancel_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_rider_id uuid;
  v_status text;
begin
  if v_user_id is null then
    raise exception 'Please log in to cancel your request.';
  end if;

  select rider_id, status into v_rider_id, v_status
  from public.ride_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Request not found.';
  end if;

  if v_rider_id <> v_user_id then
    raise exception 'You can only cancel your own request.';
  end if;

  if lower(trim(coalesce(v_status, ''))) <> 'pending' then
    raise exception 'Only pending requests can be cancelled. Current status: %', v_status;
  end if;

  update public.ride_requests
  set status = 'canceled'
  where id = p_request_id;
end;
$$;

grant execute on function public.rider_cancel_request(uuid) to authenticated;

notify pgrst, 'reload schema';
