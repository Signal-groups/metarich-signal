// 실행: npx tsx lib/insurance/n-surgery.check.ts
import assert from 'node:assert/strict'
import { SURGERY_DB } from './surgery-db'
import { N_SURGERY_COVERAGES, N_SURGERY_DISEASE_DETAILS, findNSurgeryCoverages, matchesNSurgeryText, needsCauseDisease } from './n-surgery-db'

const find = (id: string) => findNSurgeryCoverages(SURGERY_DB.find(i => i.id === id)!)
const linked = (id: string, company: string, group: string) => find(id).some(c => c.company === company && c.groupName.startsWith(group))

// 틀렸던 연결이 다시 생기지 않는지
assert(!linked('s-006', 'KB손해보험', '112대 III'), "'악관절 제외' 문구로 연결되면 안 됨")
assert(!linked('s-007', '메리츠화재', '특정다빈도29대'), "'수면무호흡 제외' 문구로 연결되면 안 됨")
assert(!linked('s-022', '한화손해보험', '7대생활'), "'하지정맥류 제외' 문구로 연결되면 안 됨")
assert(!linked('s-060', '삼성생명', '25대'), "신경 수술이 '마비'로 연결되면 안 됨")
// 맞는 연결이 남아 있는지
assert(linked('s-044', 'KB손해보험', '6대질병'))
assert(linked('s-023', '한화손해보험', '7대생활'))
assert(linked('s-063', '한화손해보험', '7대생활'))
assert(linked('s-071', '삼성화재', '62대'))
// 코드가 있는 담보는 겹치는 코드가 반드시 있고, 질병 상세는 모두 담보에 붙어 있는지
for (const item of SURGERY_DB) for (const c of findNSurgeryCoverages(item)) assert(!c.diseaseCodes?.length || c.matchedCodes.length > 0, item.id)
for (const d of N_SURGERY_DISEASE_DETAILS) assert(N_SURGERY_COVERAGES.some(c => c.company === d.company && c.groupName === d.groupName), `${d.company} ${d.groupName}`)
assert(!matchesNSurgeryText(SURGERY_DB.find(i => i.id === 's-006')!, '치핵'), "'치핵' 검색에 두개골 수술이 나오면 안 됨")
assert.deepEqual(SURGERY_DB.filter(i => matchesNSurgeryText(i, 'K63.5')).map(i => i.id), ['s-088-3'])
assert.deepEqual(SURGERY_DB.filter(i => matchesNSurgeryText(i, 'K81')).map(i => i.id), ['s-036', 's-088-2'])
assert(needsCauseDisease(SURGERY_DB.find(i => i.id === 's-048')!))
console.log('수술비 연결 확인 완료')
