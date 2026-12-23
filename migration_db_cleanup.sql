-- 배포 직전에 한 번 실행. migration_proposal_access.sql과 함께 쓴다.
begin;

-- 1) 백업: 앱에서 접근할 수 없는 별도 공간. 사용자가 게시판을 확인한 뒤 지운다.
create schema if not exists im_backup;
revoke all on schema im_backup from public, anon, authenticated;
create table im_backup.strategy_board_20261223 as select * from public.team_settings where key = 'strategy_board_v1';

-- 백업이 비었으면 여기서 전체 취소
do $$ begin
  if (select count(*) from im_backup.strategy_board_20261223) <> 1 then raise exception '백업 확인 실패'; end if;
end $$;

-- 2) 전략 게시판 이미지 저장소 (비공개). 읽기는 로그인 회원, 쓰기는 게시판 글을 고칠 수 있는 사람만
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-assets', 'team-assets', false, 10485760, '{image/jpeg,image/png,image/webp,image/gif}');

create policy im_team_assets_read on storage.objects for select to authenticated
  using (bucket_id = 'team-assets');
create policy im_team_assets_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'team-assets' and (select public.im_can_write_setting('strategy_board_v1')));
create policy im_team_assets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'team-assets' and (select public.im_can_write_setting('strategy_board_v1')));

commit;
