create or replace function public.refresh_user_rating(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set
    average_rating = (
      select round(avg(stars)::numeric, 1)
      from public.reviews
      where reviewed_user_id = p_user_id
    ),
    rating_count = (
      select count(*)
      from public.reviews
      where reviewed_user_id = p_user_id
    )
  where id = p_user_id;
end;
$$;

revoke execute on function public.refresh_user_rating(uuid) from public, anon, authenticated;

create or replace function public.reviews_refresh_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_user_rating(old.reviewed_user_id);
    return old;
  end if;

  perform public.refresh_user_rating(new.reviewed_user_id);
  return new;
end;
$$;

drop trigger if exists reviews_refresh_rating on public.reviews;

create trigger reviews_refresh_rating
after insert or update or delete on public.reviews
for each row
execute function public.reviews_refresh_rating();

update public.profiles p
set
  average_rating = r.avg_stars,
  rating_count = r.total
from (
  select
    reviewed_user_id,
    round(avg(stars)::numeric, 1) as avg_stars,
    count(*) as total
  from public.reviews
  group by reviewed_user_id
) r
where p.id = r.reviewed_user_id;

notify pgrst, 'reload schema';
