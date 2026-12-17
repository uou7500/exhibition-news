-- 앙데팡당: 앱 출시 준비 (2026-12-07)
-- Supabase SQL Editor → New query 에 통째로 붙여넣고 Run. 한 번만 실행하면 된다.

-- 1) '내 기록 모두 지우기': 로그인한(익명) 본인 계정만 지운다.
--    방명록·신고·전시 등록 요청은 계정과 함께 지워진다 (on delete cascade)
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 2) 신고로 숨겨진 글을 글쓴이가 스스로 되살릴 수 없게 한다 (지우기는 가능)
drop policy if exists "reviews_update_own" on public.reviews;
create policy "reviews_update_own" on public.reviews for update to authenticated
  using (auth.uid() = user_id and hidden = false) with check (auth.uid() = user_id and hidden = false);
