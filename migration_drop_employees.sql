-- 옛 직원 표 삭제. 되돌릴 수 없으므로 사용자가 대상 2건을 확인한 뒤에만 실행한다.
begin;
-- 암호화되지 않은 비밀번호는 백업에 남기지 않는다
create table im_backup.employees_20261223 as select id, employee_id, role from public.employees;
drop table public.employees restrict;
commit;
