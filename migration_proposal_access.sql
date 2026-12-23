-- 보장제안 개인별 권한. 앱을 배포하기 전에 먼저 실행한다. (기존 데이터는 바뀌지 않음)
begin;

alter table public.users add column if not exists proposal_access boolean not null default false;

-- 회원이 자기 권한을 직접 켜지 못하게 막는 기존 함수에 proposal_access만 추가
create or replace function public.guard_user_privileged_columns()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if current_user not in ('authenticated', 'anon') or public.is_super_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.role := case when new.company_type = 'metarich' then 'agent' else 'guest' end;
    new.role_level := case when new.company_type = 'metarich' then 'staff' else 'guest' end;
    new.rank := new.role; new.is_approved := false; new.crm_access := false; new.office_access := false;
    new.claim_access := false; new.branding_access := false; new.proposal_access := false; new.service_level := 'guest'; new.premium_expires_at := null;
    return new;
  end if;
  if (new.role, new.role_level, new.rank, new.is_approved, new.company_type, new.company_name, new.crm_access, new.office_access, new.claim_access, new.branding_access, new.proposal_access, new.service_level, new.premium_expires_at)
     is distinct from (old.role, old.role_level, old.rank, old.is_approved, old.company_type, old.company_name, old.crm_access, old.office_access, old.claim_access, old.branding_access, old.proposal_access, old.service_level, old.premium_expires_at) then
    raise exception '권한 관련 항목은 관리자만 변경할 수 있습니다.' using errcode = '42501';
  end if;
  return new;
end $function$;

commit;
