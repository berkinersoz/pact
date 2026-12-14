-- Exactly two members per couple, enforced in the database so concurrent
-- invite accepts can never add a third member.

create function enforce_member_limit() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.couple_id = old.couple_id then
    return new;
  end if;
  -- Serialise joins per couple: concurrent inserts wait on the couple row lock.
  perform 1 from couples where id = new.couple_id for update;
  if (select count(*) from members where couple_id = new.couple_id) >= 2 then
    raise exception 'couple_full' using errcode = 'P0001', hint = 'couple_full';
  end if;
  return new;
end;
$$;

create trigger members_limit_two
  before insert or update of couple_id on members
  for each row execute function enforce_member_limit();

-- Helper functions are for signed-in users only.
revoke execute on function is_member(uuid), my_couple_id() from anon;
