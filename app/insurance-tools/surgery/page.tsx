'use client'

import { useState, useMemo, useCallback } from 'react'
import { AlertTriangle, ChevronDown, Search, X } from 'lucide-react'
import Modal from '../../components/Modal'
import { SURGERY_DB } from '../../../lib/insurance/surgery-db'
import {
  N_SURGERY_BODY_PARTS,
  N_SURGERY_COMPANIES,
  N_SURGERY_COVERAGES,
  N_SURGERY_DISEASE_DETAILS,
  findNSurgeryCoverages,
  getCoverageBodyParts,
  getNSurgeryDiseaseDetailsForItem,
  matchesNSurgeryText,
  needsCauseDisease,
} from '../../../lib/insurance/n-surgery-db'
import {
  SURGERY_FIELD_QUICK_TERMS,
  SURGERY_FIELD_SEARCH_GUIDES,
  expandSurgeryFieldSearchTerms,
  matchesSurgeryFieldGuide,
} from '../../../lib/insurance/surgery-field-search'
import type { SurgeryItem, SurgeryAmounts } from '../../../lib/insurance/types'
import type { NSurgeryCompany, NSurgeryCoverage, NSurgeryMatch } from '../../../lib/insurance/n-surgery-db'

// ─────────────────────────────────────────────────────────
// 타입 확장 (상급종합병원 질병수술비 추가)
// ─────────────────────────────────────────────────────────
interface ExtendedSurgeryAmounts extends SurgeryAmounts {
  diseaseHospital: number  // 상급종합병원 질병수술비
}

interface ExtendedSurgeryItem extends SurgeryItem {
  desc?: string
}

// ─────────────────────────────────────────────────────────
// 상수
// ─────────────────────────────────────────────────────────
const DEFAULT_AMOUNTS: ExtendedSurgeryAmounts = {
  type1: 30, type2: 50, type3: 200, type4: 500, type5: 1000,
  disease: 30, diseaseHospital: 50,
}

const CATEGORIES = [
  { key: 'all',            label: '전체' },
  { key: 'eye',            label: '눈·안과' },
  { key: 'digestive',      label: '소화기' },
  { key: 'cardiovascular', label: '심장·혈관' },
  { key: 'musculoskeletal',label: '근골격' },
  { key: 'respiratory',    label: '호흡기·귀코목' },
  { key: 'neurological',   label: '뇌·신경' },
  { key: 'urogenital',     label: '비뇨·생식' },
  { key: 'skin_breast',    label: '유방·피부' },
  { key: 'endocrine',      label: '갑상선·내분비' },
  { key: 'ear',            label: '청각기(귀)' },
  { key: 'cancer',         label: '암 수술' },
]

const CHIOGOL_DATA = [
  { company: 'ING생명',   until: '~2008년 03월 31일' },
  { company: '한화생명',   until: '~2006년 02월 28일' },
  { company: '교보생명',   until: '~2006년 02월 20일' },
  { company: '삼성생명',   until: '~2005년 03월 31일' },
  { company: '신한라이프', until: '~2006년 03월 12일' },
  { company: '동부생명',   until: '~2007년 03월 31일' },
  { company: '알리안츠',   until: '~2006년 03월 31일' },
  { company: '메트라이프', until: '~2008년 03월 31일' },
  { company: '푸르덴셜',   until: '~2008년 03월 31일' },
  { company: '동양생명',   until: '~2006년 03월 31일' },
  { company: '미래에셋',   until: '~2006년 03월 31일' },
  { company: '하나생명',   until: '~2006년 03월 31일' },
]

const SURGERY_REFERENCE_IMAGES = [
  {
    title: '종수술비의 종류와 보장 내용',
    image: '/coverage-stats/surgery-type-compare-2605.png',
    buttonLabel: '종수술비 비교',
  },
  {
    title: '종수술비 VS N대 수술비',
    image: '/coverage-stats/surgery-type-vs-n-surgery-2605.png',
    buttonLabel: '종수술비 · N대 비교',
  },
] as const

const SURGERY_TERM_GLOSSARY = [
  { term: '감압술', desc: '압박된 병변의 압력을 낮추거나 압박 원인을 줄이는 수술입니다.' },
  { term: '거상술', desc: '처지고 늘어진 조직을 끌어 올려 고정하는 수술입니다.' },
  { term: '견인술', desc: '고정 장치 등으로 환부를 견인해 공간을 확보하는 치료입니다. 약관상 수술 해당 여부는 별도 확인이 필요합니다.' },
  { term: '개두술', desc: '두개골을 절개하고 뇌를 노출해 시행하는 수술입니다.' },
  { term: '개복술', desc: '복강 내 장기 수술이나 검사를 위해 배를 절개하는 수술입니다.' },
  { term: '개심술', desc: '흉부를 절개해 심장을 직접 보면서 조작하는 수술입니다.' },
  { term: '개흉술', desc: '폐나 심장 등 흉강 내 장기 치료를 위해 흉벽을 절개하는 수술입니다.' },
  { term: '결찰술', desc: '실이나 끈으로 혈관이나 관을 묶는 수술입니다.' },
  { term: '고정술', desc: '조직이나 뼈 등을 일정 위치에 지지·봉합·고정하는 수술입니다.' },
  { term: '관절경하 수술', desc: '관절경을 관절강 안에 넣어 관찰하면서 시행하는 수술입니다.' },
  { term: '관혈적 수술', desc: '피부나 조직을 절개해 병변을 직접 확인하며 시행하는 수술입니다.' },
  { term: '내시경 수술', desc: '내시경을 이용해 몸 안 병소에 도달해 시행하는 수술입니다.' },
  { term: '냉동술', desc: '액화질소나 이산화탄소 등을 이용해 조직을 얼려 파괴하는 방식입니다.' },
  { term: '단단성형술', desc: '절단 부위 끝을 주변 피부조직 등으로 감싸주는 수술입니다. 약관상 비해당 가능성이 있어 확인이 필요합니다.' },
  { term: '단락술', desc: '뇌척수액 등을 다른 공간으로 배액하도록 우회로를 만드는 수술입니다.' },
  { term: '문합술', desc: '장기와 장기 또는 혈관 등을 서로 접합해 잇는 수술입니다.' },
  { term: '박리술', desc: '피부나 근육, 유착 조직 등을 분리하거나 벗겨내는 수술입니다.' },
  { term: '배농술', desc: '농양 안의 고름을 배출하는 처치입니다. 약관상 수술 비해당 가능성이 있습니다.' },
  { term: '변연절제술', desc: '괴사조직이나 이물질을 제거해 환부를 치료하는 수술입니다.' },
  { term: '복강경수술', desc: '복부에 작은 절개창을 만들고 카메라와 기구를 넣어 시행하는 수술입니다.' },
  { term: '복강경하 수술', desc: '복강경으로 장기를 관찰하면서 일부를 절제하거나 치료하는 수술입니다.' },
  { term: '봉합술', desc: '조직 결손이나 창상면을 꿰매어 치유를 돕는 처치 또는 수술입니다.' },
  { term: '비관혈적 수술', desc: '피부나 근육의 외과적 절개 없이 시행하는 시술입니다. 수술 보장 비해당 가능성이 있습니다.' },
  { term: '삽관술', desc: '인공관을 삽입하는 수술 또는 처치입니다.' },
  { term: '색전술', desc: '혈관을 인위적으로 막아 병변으로 가는 혈류를 차단하는 치료입니다.' },
  { term: '생검술', desc: '조직 일부를 떼어내 검사하는 행위입니다. 검사 목적이면 수술비 비해당 가능성이 있습니다.' },
  { term: '소작술', desc: '열, 전류, 레이저, 냉동, 부식성 물질 등으로 병소를 태우거나 파괴하는 수술입니다.' },
  { term: '소파술', desc: '병소 조직이나 염증 조직을 긁어내는 수술입니다.' },
  { term: '식피술', desc: '떼어낸 피부편을 피부 결손 부위에 이식하는 수술입니다.' },
  { term: '신경 BLOCK', desc: '통증 완화를 위해 약물을 주입해 신경 전달을 차단하는 시술입니다. 신경차단술은 비해당 가능성이 있습니다.' },
  { term: '우회술', desc: '막히거나 병적인 혈관 대신 새로운 통로를 연결하는 수술입니다.' },
  { term: '위루술', desc: '위에 구멍을 내고 관을 연결하는 수술입니다.' },
  { term: '적출술', desc: '장기의 전체나 일부를 떼어내는 수술입니다.' },
  { term: '절개술', desc: '피부, 조직, 기관 등을 째고 시행하는 수술입니다.' },
  { term: '절제술', desc: '병적 상태에 있는 장기나 조직 일부를 잘라 제거하는 수술입니다.' },
  { term: '정복술', desc: '골절되거나 어긋난 뼈를 맞추는 의료 기술입니다.' },
  { term: '제거술', desc: '필요 없거나 병적인 부위를 없애는 수술입니다.' },
  { term: '조루술', desc: '인체 밖으로 배출구를 만들어주는 수술입니다.' },
  { term: '조성술', desc: '인공항문이나 동정맥루처럼 새로운 구조를 만들어주는 수술입니다.' },
  { term: '천공술', desc: '뼈나 조직에 구멍을 내어 내부 조직을 노출하거나 접근하는 수술입니다.' },
  { term: '천자술', desc: '침이나 주사기로 몸 안의 액체를 빼내는 처치입니다. 수술비 비해당 가능성이 있습니다.' },
  { term: '치환술', desc: '병적 이상 부위를 인공물 등으로 교체하는 수술입니다.' },
  { term: '피판술', desc: '피부 결손 부위에 주변 피부와 조직을 끌어 덮어주는 수술입니다.' },
  { term: '흉강경하 수술', desc: '흉부에 내시경을 넣어 폐나 종격을 관찰하며 절제 또는 치료하는 수술입니다.' },
  { term: '흡인술', desc: '병소 부위의 기체나 액체를 빨아들이는 처치입니다. 수술비 비해당 가능성이 있습니다.' },
] as const

// ─────────────────────────────────────────────────────────
// 유틸리티 함수
// ─────────────────────────────────────────────────────────
function fmoney(v: number): string {
  if (v === 0) return '미가입'
  if (v >= 10000) return `${(v / 10000).toFixed(v % 10000 === 0 ? 0 : 1)}억원`
  if (v >= 1000)  return `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}천만원`
  return `${v.toLocaleString()}만원`
}

/** 상품명에서 'N대' 표시를 뽑는다. 상품이 둘이면 '112대·116대' */
function getNLabel(coverages: NSurgeryCoverage[]): string {
  return [...new Set(coverages.map(c => c.productName.match(/(\d+)대/)?.[0] ?? 'N대'))].join('·')
}

/** groupName에서 짧은 레이블. e.g. '49대질병' → '49대', '5대/22대/62대' → '5대' */
function getGroupShortLabel(groupName: string): string {
  const match = groupName.match(/^(\d+대)/)
  // '112대 I'과 '112대 III/IV'처럼 뒤가 다르면 그대로 둔다
  return match && !/ [IVX]/.test(groupName) ? match[1] : groupName
}

/** 데이터 미등록 회사인지 여부 (note에 '이미지 자료 확인' 포함) */
function isDataMissing(coverages: NSurgeryCoverage[]): boolean {
  return coverages.every(c => c.note?.includes('이미지 자료 확인') || c.note?.includes('원자료 대조'))
}

function calcPayout(item: SurgeryItem, amounts: ExtendedSurgeryAmounts) {
  const amtMap: Record<number, number> = {
    1: amounts.type1, 2: amounts.type2, 3: amounts.type3,
    4: amounts.type4, 5: amounts.type5,
  }
  const surgPay = item.is_cancer
    ? (item.type === 5 ? amounts.type5 : amounts.type3)
    : (amtMap[item.type] ?? 0)
  return {
    surgPay,
    disPay: amounts.disease,
    disHospPay: amounts.diseaseHospital,
    total: surgPay + amounts.disease + amounts.diseaseHospital,
  }
}

function matchItemByTerm(item: SurgeryItem, term: string): boolean {
  const ql = term.toLowerCase()
  return (
    item.name.toLowerCase().includes(ql) ||
    item.kcd_codes.some(k => k.toLowerCase().includes(ql)) ||
    ((item as ExtendedSurgeryItem).desc?.toLowerCase().includes(ql) || false) ||
    item.synonyms.some(s => s.toLowerCase().includes(ql)) ||
    matchesNSurgeryText(item, term)
  )
}

function matchItem(item: SurgeryItem, q: string): boolean {
  const terms = expandSurgeryFieldSearchTerms(q)
  if (terms.length === 0) return false
  return terms.some(term => matchItemByTerm(item, term))
}

// ─────────────────────────────────────────────────────────
// 메인 페이지
// ─────────────────────────────────────────────────────────
type Popup = 'terms' | 'chiogol' | 'companies' | { image: string; title: string } | { company: NSurgeryCompany } | null

const AMOUNT_FIELDS: { key: keyof ExtendedSurgeryAmounts; label: string }[] = [
  { key: 'type1', label: '1종' },
  { key: 'type2', label: '2종' },
  { key: 'type3', label: '3종' },
  { key: 'type4', label: '4종' },
  { key: 'type5', label: '5종' },
  { key: 'disease', label: '질병수술' },
  { key: 'diseaseHospital', label: '상급병원' },
]

export default function SurgeryPage() {
  const [query, setQuery]             = useState('')
  const [category, setCategory]       = useState('all')
  const [typeFilter, setTypeFilter]   = useState<number | 'cancer' | null>(null)
  const [amounts, setAmounts]         = useState<ExtendedSurgeryAmounts>(DEFAULT_AMOUNTS)
  const [settingsOpen, setSettingsOpen] = useState(false)  // 휴대폰에서만 접고 편다
  const [popup, setPopup]             = useState<Popup>(null)
  const [selectedCompany, setSelectedCompany] = useState<NSurgeryCompany | 'all'>('all')
  // 회사별 그룹별 가입금액 Record<groupName, 만원>
  const [nSurgeryAmountsByGroup, setNSurgeryAmountsByGroup] = useState<Record<string, number>>({})

  // 선택 회사의 그룹 목록
  const selectedCompanyGroups = useMemo(() => {
    if (selectedCompany === 'all') return []
    return N_SURGERY_COVERAGES.filter(c => c.company === selectedCompany)
  }, [selectedCompany])

  // 등록된 금액이 있으면 그 금액으로 시작하고, 없으면 비워 둔다(금액 미등록)
  const handleCompanySelect = useCallback((company: NSurgeryCompany | 'all') => {
    setSelectedCompany(company)
    setNSurgeryAmountsByGroup(Object.fromEntries(
      N_SURGERY_COVERAGES.flatMap(g => g.company === company && g.baseAmount != null ? [[g.groupName, g.baseAmount]] : [])
    ))
  }, [])

  // 필터링 결과
  const filtered = useMemo(() => {
    return SURGERY_DB.filter(item => {
      const catOk  = category === 'all' || item.category === category
      const typeOk = typeFilter === null
        ? true
        : typeFilter === 'cancer'
          ? item.is_cancer
          : item.type === typeFilter && !item.is_cancer
      const textOk = !query || matchItem(item, query)
      return catOk && typeOk && textOk
    })
  }, [query, category, typeFilter])

  const matchedGuides = useMemo(() => {
    return query ? SURGERY_FIELD_SEARCH_GUIDES.filter(guide => matchesSurgeryFieldGuide(guide, query)) : []
  }, [query])

  const resetAll = () => {
    setAmounts(DEFAULT_AMOUNTS)
    setQuery('')
    setCategory('all')
    setTypeFilter(null)
    setSelectedCompany('all')
    setNSurgeryAmountsByGroup({})
  }

  const normalItems = filtered.filter(x => !x.is_cancer)
  const cancerItems = filtered.filter(x => x.is_cancer)
  const popupCompany = popup && typeof popup === 'object' && 'company' in popup ? popup.company : null
  const popupImage = popup && typeof popup === 'object' && 'image' in popup ? popup : null

  const renderCard = (item: SurgeryItem) => (
    <SurgeryCard
      key={item.id}
      item={item}
      amounts={amounts}
      query={query}
      selectedCompany={selectedCompany}
      nSurgeryAmountsByGroup={nSurgeryAmountsByGroup}
    />
  )

  return (
    <div className="im im-page">
      <header className="im-page-head">
        <div>
          <h1>수술비 검색</h1>
          <p>종수술비, N대 수술비, 질병수술비를 한 번에 확인합니다.</p>
        </div>
        <button type="button" className="im-btn" onClick={() => window.close()}>창 닫기</button>
      </header>

      <div className="im-scroll" aria-label="참고 자료">
        <button type="button" className="im-chip" onClick={() => setPopup('terms')}>수술명 용어 정리</button>
        {SURGERY_REFERENCE_IMAGES.map(item => (
          <button key={item.image} type="button" className="im-chip" onClick={() => setPopup(item)}>{item.buttonLabel}</button>
        ))}
        <button type="button" className="im-chip" onClick={() => setPopup('chiogol')}>치조골이식 지급시기</button>
        <button type="button" className="im-chip" onClick={() => setPopup('companies')}>회사별 N대 목록</button>
      </div>

      <div className="im-split">
        {/* ── 가입금액 설정 ── */}
        <section className={`im-card im-fold${settingsOpen ? ' open' : ''}`}>
          <button type="button" className="im-fold-head" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(o => !o)}>
            <span>
              <b>가입금액 설정</b>
              <small>{selectedCompany === 'all' ? 'N대 전체 회사' : selectedCompany} · 1~5종 {amounts.type1}/{amounts.type2}/{amounts.type3}/{amounts.type4}/{amounts.type5}만원</small>
            </span>
            <ChevronDown size={20} className="chev" />
          </button>
          <div className="im-fold-body">
            <p className="im-label">종수술비 · 질병수술비</p>
            <div className="im-amounts">
              {AMOUNT_FIELDS.map(f => (
                <AmountInput key={f.key} label={f.label} value={amounts[f.key]} onChange={v => setAmounts(prev => ({ ...prev, [f.key]: v ?? 0 }))} />
              ))}
            </div>

            <label className="im-label" htmlFor="n-company">N대 수술비 보험사</label>
            <select id="n-company" className="im-input" value={selectedCompany} onChange={e => handleCompanySelect(e.target.value as NSurgeryCompany | 'all')}>
              <option value="all">전체 회사</option>
              {N_SURGERY_COMPANIES.map(c => {
                return <option key={c} value={c}>{c} ({getNLabel(N_SURGERY_COVERAGES.filter(x => x.company === c))})</option>
              })}
            </select>

            {selectedCompany !== 'all' && isDataMissing(selectedCompanyGroups) && (
              <p className="im-warn">세부 약관 자료가 아직 없습니다. 지금은 병명으로만 연결되니 약관을 꼭 확인하세요.</p>
            )}

            <div className="im-amounts">
              {selectedCompany === 'all' ? (
                <AmountInput label="미등록 회사" value={nSurgeryAmountsByGroup.__default__} onChange={v => setNSurgeryAmountsByGroup(v == null ? {} : { __default__: v })} />
              ) : selectedCompanyGroups.map(g => (
                <AmountInput
                  key={g.groupName}
                  label={getGroupShortLabel(g.groupName)}
                  value={nSurgeryAmountsByGroup[g.groupName]}
                  onChange={v => setNSurgeryAmountsByGroup(prev => {
                    const next = { ...prev }
                    if (v == null) delete next[g.groupName]
                    else next[g.groupName] = v
                    return next
                  })}
                />
              ))}
            </div>
            <p className="im-hint">{selectedCompany === 'all' ? '금액이 등록되지 않은 회사에 넣을 금액입니다. 비워 두면 합계에서 뺍니다.' : '빈칸은 등록된 금액이 없는 담보입니다. 고객 증권의 금액을 넣어 주세요.'}</p>
            <button type="button" className="im-btn" onClick={resetAll}>전체 초기화</button>
          </div>
        </section>

        {/* ── 검색 · 결과 ── */}
        <div className="im-stack">
          <section className="im-card">
            <form className="im-search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur() }}>
              <div className="im-search-box">
                <Search size={18} aria-hidden />
                <input
                  className="im-input"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="수술명, 부위, 질병코드"
                  aria-label="수술 검색"
                  enterKeyHint="search"
                />
                {query && <button type="button" className="im-icon-btn" onClick={() => setQuery('')} aria-label="검색어 지우기"><X size={18} /></button>}
              </div>
              <button type="submit" className="im-btn primary">조회</button>
            </form>
            <div className="im-scroll tight">
              {SURGERY_FIELD_QUICK_TERMS.map(hint => (
                <button key={hint} type="button" className={`im-chip${query === hint ? ' on' : ''}`} onClick={() => setQuery(hint)}>{hint}</button>
              ))}
            </div>
            <div className="im-filter">
              <select className="im-input" aria-label="수술 부위" value={category} onChange={e => { setCategory(e.target.value); setTypeFilter(null); setQuery('') }}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.key === 'all' ? '부위 전체' : c.label}</option>)}
              </select>
              <div className="im-types" role="group" aria-label="수술 종류">
                {([1, 2, 3, 4, 5, 'cancer'] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    className={typeFilter === t ? 'on' : ''}
                    aria-pressed={typeFilter === t}
                    onClick={() => { setTypeFilter(prev => prev === t ? null : t); setCategory('all'); setQuery('') }}
                  >{t === 'cancer' ? '암' : `${t}종`}</button>
                ))}
              </div>
            </div>
          </section>

          {matchedGuides.map(guide => (
            <section key={guide.title} className="im-notice">
              <b>{guide.title}</b>
              <p>{guide.note}</p>
              <div className="im-wrap">
                {guide.searchTerms.map(term => (
                  <button key={term} type="button" className="im-chip" onClick={() => setQuery(term)}>{term} 조회</button>
                ))}
              </div>
              <p className="im-hint">필요 서류: {guide.docs.join(', ')}</p>
            </section>
          ))}

          <div className="im-result-head">
            <h2>{query ? `"${query}" 검색 결과` : typeFilter === 'cancer' ? '암 수술' : typeFilter ? `${typeFilter}종 수술` : category !== 'all' ? CATEGORIES.find(c => c.key === category)?.label : '전체 수술'}</h2>
            <span>{filtered.length}건{selectedCompany !== 'all' && ` · ${selectedCompany} 기준`}</span>
          </div>

          {filtered.length === 0 ? (
            <div className="im-card im-empty">
              <b>검색 결과가 없습니다</b>
              <p>질병명이나 부위로 다시 검색해 보세요. 예: 백내장, 담낭, K80</p>
            </div>
          ) : (
            <>
              {normalItems.length > 0 && <div className="im-rows">{normalItems.map(renderCard)}</div>}
              {cancerItems.length > 0 && normalItems.length > 0 && <h2 className="im-divider">암 수술 <small>암 특약은 따로 확인하세요</small></h2>}
              {cancerItems.length > 0 && <div className="im-rows">{cancerItems.map(renderCard)}</div>}
            </>
          )}

          <p className="im-hint">
            본 정보는 보험 약관의 일반적인 해석을 돕기 위한 참고 자료이며, 보험금 지급 여부는 가입하신 상품의 <strong>증권 및 특별약관</strong>에 따라 결정됩니다.
            수술 시기, 보험사별 상이한 기준에 따라 차이가 발생할 수 있으니 반드시 담당 설계사나 고객센터를 통해 확정 받으시기 바랍니다.
          </p>
        </div>
      </div>

      {/* ── 팝업 ── */}
      {popup === 'chiogol' && (
        <Modal title="치조골이식 보험금" desc="생명보험 1~3종 수술비 지급 가능 시기" onClose={() => setPopup(null)}>
          <table className="im-table">
            <thead><tr><th>생명보험사</th><th>보험시기</th></tr></thead>
            <tbody>{CHIOGOL_DATA.map(row => <tr key={row.company}><th>{row.company}</th><td>{row.until}</td></tr>)}</tbody>
          </table>
          <p className="im-hint">위 날짜 <strong>이전 가입자</strong>만 수술비(2종 등) 청구 가능합니다.</p>
        </Modal>
      )}

      {popup === 'terms' && (
        <Modal wide title={`수술명 용어 정리 ${SURGERY_TERM_GLOSSARY.length}건`} onClose={() => setPopup(null)}>
          <p className="im-warn">아래 용어는 상담자가 수술확인서와 약관을 해석할 때 참고하는 설명입니다. 실제 수술비 지급 여부는 보험사 약관, 수술 목적, 검사/치료 목적, 진료기록에 따라 달라질 수 있습니다.</p>
          <dl className="im-terms">
            {SURGERY_TERM_GLOSSARY.map(item => <div key={item.term}><dt>{item.term}</dt><dd>{item.desc}</dd></div>)}
          </dl>
        </Modal>
      )}

      {popupImage && (
        <Modal wide title={popupImage.title} onClose={() => setPopup(null)}>
          <div className="im-figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={popupImage.image} alt={popupImage.title} />
          </div>
        </Modal>
      )}

      {popup === 'companies' && (
        <Modal title="회사별 N대 수술비" desc="회사를 고르면 그 회사 기준으로 결과를 보여 줍니다." onClose={() => setPopup(null)}>
          <ul className="im-people">
            <li>
              <span><b>전체 회사</b><small>{N_SURGERY_COVERAGES.length}개 그룹을 함께 봅니다</small></span>
              <button type="button" className={`im-btn${selectedCompany === 'all' ? ' primary' : ''}`} onClick={() => { handleCompanySelect('all'); setPopup(null) }}>선택</button>
            </li>
            {N_SURGERY_COMPANIES.map(company => {
              const groups = N_SURGERY_COVERAGES.filter(c => c.company === company)
              return (
                <li key={company}>
                  <span><b>{company}</b><small>{isDataMissing(groups) ? '세부 약관 자료 없음' : `${groups.length}개 담보 그룹`}</small></span>
                  <span className="im-wrap">
                    <button type="button" className="im-btn" onClick={() => setPopup({ company })}>상세</button>
                    <button type="button" className={`im-btn${selectedCompany === company ? ' primary' : ''}`} onClick={() => { handleCompanySelect(company); setPopup(null) }}>선택</button>
                  </span>
                </li>
              )
            })}
          </ul>
        </Modal>
      )}

      {popupCompany && <CompanyDetail company={popupCompany} onClose={() => setPopup('companies')} />}
    </div>
  )
}

function AmountInput({ label, value, onChange }: { label: string; value?: number; onChange: (v?: number) => void }) {
  return (
    <label className="im-amount">
      <span title={label}>{label}</span>
      <input className="im-input" type="number" inputMode="numeric" min={0} placeholder="미등록" value={value ?? ''} onChange={e => onChange(e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0))} />
      <i>만원</i>
    </label>
  )
}

/** 검색어와 같은 부분만 굵게 */
function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}

// ─────────────────────────────────────────────────────────
// 회사별 N대 상세 팝업
// ─────────────────────────────────────────────────────────
function CompanyDetail({ company, onClose }: { company: NSurgeryCompany; onClose: () => void }) {
  const coverages = N_SURGERY_COVERAGES.filter(c => c.company === company)
  const details = N_SURGERY_DISEASE_DETAILS.filter(d => d.company === company)
  return (
    <Modal wide title={`${company} N대 수술비`} desc="담보 그룹, 질병명, 질병코드" onClose={onClose}>
      <h3>담보 그룹</h3>
      <div className="im-groups">
        {coverages.map((coverage, i) => (
          <CoverageBox key={`${coverage.groupName}-${i}`} coverage={coverage} amount={coverage.baseAmount} codes={(coverage.diseaseCodes ?? []).map(code => ({ code }))}>
            <p className="im-hint">
              {getCoverageBodyParts(coverage).map(key => N_SURGERY_BODY_PARTS.find(p => p.key === key)?.label).filter(Boolean).join(', ')}
            </p>
          </CoverageBox>
        ))}
      </div>
      {details.length > 0 && <h3>질병코드 상세</h3>}
      {Array.from(new Set(details.map(d => d.groupName))).map(groupName => (
        <div key={groupName}>
          <p className="im-label">{groupName}</p>
          <table className="im-table">
            <tbody>
              {details.filter(d => d.groupName === groupName).map((d, i) => (
                <tr key={i}><th>{d.disease}{d.aliases?.length ? <small>{d.aliases.slice(0, 2).join(', ')}</small> : null}</th><td>{d.code}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </Modal>
  )
}

function CoverageBox({ coverage, amount, codes, children }: {
  coverage: NSurgeryCoverage & { partial?: boolean }
  amount?: number
  codes: { code: string; disease?: string }[]
  children?: React.ReactNode
}) {
  return (
    <div className="im-group">
      <div className="im-group-head">
        <span><b>{coverage.groupName}</b><small>{coverage.productName}</small></span>
        <span className="amt">{amount == null ? '금액 미등록' : fmoney(amount)}{amount != null && coverage.baseAmount == null && <small>입력한 금액</small>}</span>
      </div>
      {codes.length > 0
        ? <p className="im-codes">{codes.map((c, i) => <span key={i}><b>{c.code}</b>{c.disease && ` ${c.disease}`}</span>)}</p>
        : <p className="im-hint">질병코드 자료가 없습니다. 약관 원문을 확인하세요.</p>}
      {children}
      {coverage.partial && codes.length > 0 && <p className="im-hint">이 수술의 질병 중 위 코드로 진단받은 때만 해당합니다.</p>}
      {coverage.note && <p className="im-hint">{coverage.note}</p>}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
// 수술 결과 카드 컴포넌트
// ─────────────────────────────────────────────────────────
function SurgeryCard({
  item, amounts, query, selectedCompany, nSurgeryAmountsByGroup
}: {
  item: SurgeryItem
  amounts: ExtendedSurgeryAmounts
  query: string
  selectedCompany: NSurgeryCompany | 'all'
  nSurgeryAmountsByGroup: Record<string, number>
}) {
  const [open, setOpen] = useState(false)
  const [expandedCompany, setExpandedCompany] = useState<NSurgeryCompany | null>(null)

  const { surgPay, disPay, disHospPay, total } = calcPayout(item, amounts)

  // 이 수술에 연결된 N대 담보 (전체)
  const nSurgeryCoverages = useMemo(() => findNSurgeryCoverages(item, query), [item, query])

  // 선택 회사 필터
  const filteredCoverages = useMemo(() => {
    if (selectedCompany === 'all') return nSurgeryCoverages
    return nSurgeryCoverages.filter(c => c.company === selectedCompany)
  }, [nSurgeryCoverages, selectedCompany])

  // 회사별 그룹핑 (전체 모드용)
  const byCompany = useMemo(() => {
    const map = new Map<NSurgeryCompany, NSurgeryMatch[]>()
    for (const coverage of nSurgeryCoverages) {
      map.set(coverage.company, [...(map.get(coverage.company) ?? []), coverage])
    }
    return Array.from(map.entries())
  }, [nSurgeryCoverages])

  // 담보 금액: 회사를 골랐으면 입력칸 값, 아니면 등록 금액. 둘 다 없으면 undefined(미등록)
  const getGroupAmount = (coverage: NSurgeryCoverage): number | undefined =>
    selectedCompany !== 'all'
      ? nSurgeryAmountsByGroup[coverage.groupName]
      : coverage.baseAmount ?? nSurgeryAmountsByGroup.__default__
  const maxAmount = (list: NSurgeryMatch[]) => {
    const values = list.map(getGroupAmount).filter(v => v != null)
    return values.length ? Math.max(...values) : undefined
  }

  // 합계에는 질병코드가 확실히 맞는 담보만 더한다. 일부 질병만 맞는 담보는 따로 보여 준다
  const nExpected = maxAmount(filteredCoverages.filter(c => !c.partial)) ?? 0
  const nPossible = maxAmount(filteredCoverages.filter(c => c.partial)) ?? 0
  const diseaseDetails = useMemo(() => getNSurgeryDiseaseDetailsForItem(item), [item])
  const codesFor = (coverage: NSurgeryMatch): { code: string; disease?: string }[] => {
    const details = diseaseDetails.filter(d => d.company === coverage.company && d.groupName === coverage.groupName)
    return [...details, ...coverage.matchedCodes.filter(code => !details.some(d => d.code === code)).map(code => ({ code }))]
  }
  const causeNeeded = needsCauseDisease(item)

  const matchedSyn = query && !item.name.toLowerCase().includes(query.toLowerCase())
    ? item.synonyms.find(s => s.toLowerCase().includes(query.toLowerCase()))
    : undefined

  const grandTotal = total + nExpected
  const desc = (item as ExtendedSurgeryItem).desc

  return (
    <article className={`im-row${open ? ' open' : ''}`}>
      <button type="button" className="im-row-head" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="im-type">{item.is_cancer ? '암' : `${item.type}종`}</span>
        <span className="im-row-main">
          <b><Mark text={item.name} q={query} /></b>
          <small>
            {item.kcd_codes.slice(0, 3).join(', ')}
            {matchedSyn && ` · ${matchedSyn}`}
            {' · '}{byCompany.length > 0 ? `N대 ${byCompany.length}개사` : causeNeeded ? 'N대는 원인 질병 확인' : 'N대 해당 없음'}
            {item.is_disputed && <em> · 분쟁 주의</em>}
          </small>
        </span>
        <span className="im-row-amt"><small>최대 예상</small><b>{fmoney(grandTotal)}</b></span>
        <ChevronDown size={18} className="chev" />
      </button>

      {open && (
        <div className="im-row-body">
          <dl className="im-pay">
            <div><dt>종수술비 <small>{item.type}종</small></dt><dd>{fmoney(surgPay)}</dd></div>
            <div><dt>질병수술</dt><dd>{fmoney(disPay)}</dd></div>
            <div><dt>상급병원</dt><dd>{fmoney(disHospPay)}</dd></div>
            <div><dt>N대 수술비</dt><dd>{nExpected > 0 ? fmoney(nExpected) : '-'}</dd></div>
            {nPossible > nExpected && <div><dt>N대 수술비 <small>질병에 따라</small></dt><dd>최대 {fmoney(nPossible)}</dd></div>}
            <div className="sum"><dt>{selectedCompany !== 'all' ? `${selectedCompany} 기준 합계` : '최대 예상 합계'}</dt><dd>{fmoney(grandTotal)}</dd></div>
          </dl>
          {nPossible > nExpected && <p className="im-hint">‘질병에 따라’ 금액은 합계에 넣지 않았습니다. 진단서의 질병코드가 담보 코드와 맞는지 확인하세요.</p>}
          {selectedCompany === 'all' && nExpected > 0 && <p className="im-hint">N대는 연결된 회사 중 금액이 가장 큰 곳을 기준으로 더했습니다. 실제 가입 회사를 고르면 정확해집니다.</p>}

          {desc && <div><h3>수술 정의와 범위</h3><p>{desc}</p></div>}
          {item.notes && <div><h3>참고 안내</h3><p>{item.notes}</p></div>}
          {item.is_cancer && (
            <div>
              <h3>암 특약 별도 확인</h3>
              <p>본 수술은 암 전용 수술비 특약에서 별도로 지급될 수 있습니다. 악성 신생물 및 상피내암 분류에 따라 가입금액의 10~100%가 차등 지급됩니다.</p>
            </div>
          )}

          {item.no_pay && item.no_pay.length > 0 && (
            <div className="im-warn">
              <b><AlertTriangle size={16} aria-hidden /> 지급 제외 및 부지급 유의사항</b>
              <ul>{item.no_pay.map((np, i) => <li key={i}>{np}</li>)}</ul>
            </div>
          )}

          <div>
            <h3>보험회사별 N대 수술비</h3>
            {selectedCompany !== 'all' ? (
              filteredCoverages.length > 0 ? (
                <div className="im-groups">
                  {filteredCoverages.map((c, i) => <CoverageBox key={i} coverage={c} amount={getGroupAmount(c)} codes={codesFor(c)} />)}
                </div>
              ) : <p>{causeNeeded ? '이 수술은 원인이 된 질병의 코드로 N대 해당 여부가 정해집니다. 진단서를 확인하세요.' : `${selectedCompany} 자료에서 직접 연결되는 N대 수술비가 없습니다.`}</p>
            ) : byCompany.length > 0 ? (
              <div className="im-acc">
                {byCompany.map(([company, coverages]) => {
                  const isExpanded = expandedCompany === company
                  const amount = maxAmount(coverages)
                  return (
                    <div key={company} className={isExpanded ? 'open' : ''}>
                      <button type="button" aria-expanded={isExpanded} onClick={() => setExpandedCompany(isExpanded ? null : company)}>
                        <span>{company} <small>{getNLabel(coverages)}</small></span>
                        {isDataMissing(coverages) && <span className="im-badge none">약관 확인 필요</span>}
                        {!isDataMissing(coverages) && coverages.every(c => c.partial) && <span className="im-badge warn">일부 질병만</span>}
                        <b>{amount == null ? '금액 미등록' : fmoney(amount)}</b>
                        <ChevronDown size={16} className="chev" />
                      </button>
                      {isExpanded && (
                        <div className="im-groups">
                          {coverages.map((c, i) => <CoverageBox key={i} coverage={c} amount={getGroupAmount(c)} codes={codesFor(c)} />)}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : <p>{causeNeeded ? '이 수술은 원인이 된 질병의 코드로 N대 해당 여부가 정해집니다. 진단서를 확인하세요.' : '현재 등록된 N대 수술비 자료에서 직접 연결되는 지급회사가 없습니다.'}</p>}
          </div>

          {item.type_by_company && (
            <div>
              <h3>보험사별 종 구분</h3>
              <p>{Object.entries(item.type_by_company).map(([co, t]) => `${co} ${t}종`).join(' · ')}</p>
            </div>
          )}

          <p className="im-hint">출처: {item.sources.join(', ')}</p>
        </div>
      )}
    </article>
  )
}
