// 실행: npx tsx lib/crmAccess.check.ts
import assert from 'node:assert/strict'
import { dbSource, isDbCustomer, plainTags, withKind } from './customerKind'
import { canAccessProposalGenerator } from './roles'

// 일반/DB 구분
assert.equal(isDbCustomer(null), false)
assert.equal(isDbCustomer(['#암부족']), false)
assert.equal(isDbCustomer(['DB고객관리자']), false)
const tags = withKind(['#암부족'], true, ' 당근 ')
assert.deepEqual(tags, ['DB고객:당근', '#암부족'])
assert.equal(dbSource(tags), '당근')
assert.deepEqual(plainTags(tags), ['#암부족'])
assert.deepEqual(withKind(tags, true), ['DB고객', '#암부족']) // 경로를 비워도 예약 태그는 하나만
assert.equal(dbSource(['DB고객']), '')
assert.deepEqual(withKind(tags, false), ['#암부족'])

// 보장제안: 마스터·본부장 + 개별 권한을 받은 승인 회원
const can = (role: string, is_approved = true) => canAccessProposalGenerator({ role, is_approved })
assert.equal(can('master'), true)
assert.equal(can('headquarters'), true)
assert.equal(can('headquarters', false), false)
for (const role of ['leader', 'director', 'manager', 'agent', 'guest', '']) assert.equal(can(role), false)
assert.equal(canAccessProposalGenerator(null), false)
for (const role of ['leader', 'manager', 'agent', 'guest']) {
  assert.equal(canAccessProposalGenerator({ role, is_approved: true, proposal_access: true }), true)
  assert.equal(canAccessProposalGenerator({ role, is_approved: false, proposal_access: true }), false) // 승인 해제되면 막힘
  assert.equal(canAccessProposalGenerator({ role, is_approved: true, proposal_access: false }), false)
}
console.log('ok')
