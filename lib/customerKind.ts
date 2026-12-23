/**
 * 일반 / DB 고객 구분.
 * DB 표를 바꾸지 않으려고 customers.tags 안의 예약 태그 하나로 표시한다.
 *   "DB고객"        유입 경로를 적지 않은 DB 고객
 *   "DB고객:당근"   유입 경로가 당근인 DB 고객
 * 예약 태그가 없으면 모두 일반 고객이다(기존 고객은 전부 일반).
 */
const DB_TAG = 'DB고객'
export const DB_SOURCES = ['당근', '인스타그램', '블로그', '홈페이지', '유튜브', '회사 배정', '소개']

type Tags = string[] | null | undefined

const isKindTag = (tag: string) => tag === DB_TAG || tag.startsWith(`${DB_TAG}:`)

export const isDbCustomer = (tags: Tags) => (tags ?? []).some(isKindTag)

export const dbSource = (tags: Tags) => (tags ?? []).find(isKindTag)?.slice(DB_TAG.length + 1) ?? ''

/** 화면에 보여 줄 태그. 예약 태그는 뺀다. */
export const plainTags = (tags: Tags) => (tags ?? []).filter((tag) => !isKindTag(tag))

/** 다른 태그는 그대로 두고 구분만 바꾼다. */
export function withKind(tags: Tags, isDb: boolean, source = ''): string[] {
  if (!isDb) return plainTags(tags)
  const name = source.trim()
  return [name ? `${DB_TAG}:${name}` : DB_TAG, ...plainTags(tags)]
}
