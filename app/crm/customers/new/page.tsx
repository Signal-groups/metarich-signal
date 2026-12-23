'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '../../../../lib/supabase'
import { KindField, STATUSES } from '../../crmShared'

const TAGS = ['#암부족', '#뇌심장부족', '#갱신형주의', '#실손점검', '#운전자없음', '#화재점검필요']

export default function NewCustomerPage() {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [duplicate, setDuplicate] = useState<{ id: string; name: string } | null>(null)
  const [form, setForm] = useState({
    name: '',
    phone: '',
    birth_date: '',
    gender: 'M',
    address: '',
    occupation: '',
    join_date: new Date().toISOString().slice(0, 10),
    status: 'new',
    monthly_premium: '',
    policy_count: '',
    indemnity_generation: '',
    family_count: '',
    consulting_summary: '',
    insurance_reason: '',
    tags: [] as string[],
  })

  const set = (key: string, value: any) => setForm((prev) => ({ ...prev, [key]: value }))

  const toggleTag = (tag: string) => {
    set('tags', form.tags.includes(tag) ? form.tags.filter((item) => item !== tag) : [...form.tags, tag])
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setDuplicate(null)
    if (!form.name || !form.phone) {
      setError('이름과 연락처는 필수입니다.')
      return
    }

    setSaving(true)
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      setSaving(false)
      return
    }

    const phone = normalizePhone(form.phone)
    const payload = {
      advisor_id: session.user.id,
      name: form.name,
      phone,
      birth_date: form.birth_date || null,
      gender: form.gender,
      address: form.address || null,
      occupation: form.occupation || null,
      join_date: form.join_date,
      status: form.status,
      monthly_premium: Number(form.monthly_premium) || 0,
      policy_count: Number(form.policy_count) || 0,
      indemnity_generation: form.indemnity_generation ? Number(form.indemnity_generation) : null,
      family_count: form.family_count ? Number(form.family_count) : null,
      consulting_summary: form.consulting_summary || null,
      insurance_reason: form.insurance_reason || null,
      tags: form.tags,
      deleted_at: null,
      updated_at: new Date().toISOString(),
    }

    // 같은 연락처가 여럿이면 지우지 않은 고객을 먼저 본다.
    const { data: samePhone, error: findError } = await supabase
      .from('customers')
      .select('id, name, deleted_at')
      .eq('advisor_id', session.user.id)
      .eq('phone', phone)
      .order('deleted_at', { ascending: false, nullsFirst: true })
      .limit(1)

    if (findError) {
      setError(getCustomerSaveErrorMessage(findError.message))
      setSaving(false)
      return
    }

    const existing = samePhone?.[0]
    if (existing && !existing.deleted_at) {
      // 새 입력으로 기존 고객의 메모·태그를 덮어쓰지 않는다.
      setDuplicate({ id: existing.id, name: existing.name })
      setSaving(false)
      return
    }

    const { error: dbError } = existing
      ? await supabase.from('customers').update(payload).eq('id', existing.id).eq('advisor_id', session.user.id)
      : await supabase.from('customers').insert(payload)

    if (dbError) {
      setError(getCustomerSaveErrorMessage(dbError.message))
      setSaving(false)
      return
    }

    router.push('/crm/customers')
  }

  return (
    <div className="im im-stack im-narrow">
      <header className="im-page-head"><h1>고객 등록</h1></header>

      <form onSubmit={handleSubmit} className="im-stack">
        <section className="im-card im-form">
          <KindField tags={form.tags} onChange={(tags) => set('tags', tags)} />
          <Field label="이름 (필수)"><input className="im-input" value={form.name} onChange={(event) => set('name', event.target.value)} autoComplete="off" enterKeyHint="next" required /></Field>
          <Field label="연락처 (필수)"><input className="im-input" type="tel" value={form.phone} onChange={(event) => set('phone', event.target.value)} placeholder="010-0000-0000" autoComplete="off" required /></Field>
          <Field label="생년월일"><input type="date" className="im-input" value={form.birth_date} onChange={(event) => set('birth_date', event.target.value)} /></Field>
          <Field label="성별">
            <select className="im-input" value={form.gender} onChange={(event) => set('gender', event.target.value)}>
              <option value="M">남성</option>
              <option value="F">여성</option>
            </select>
          </Field>
          <div className="full">
            <span className="im-label">상태</span>
            <div className="im-wrap" role="group" aria-label="상태">
              {STATUSES.map(({ key, label }) => (
                <button key={key} type="button" className={`im-chip ${form.status === key ? 'on' : ''}`} aria-pressed={form.status === key} onClick={() => set('status', key)}>{label}</button>
              ))}
            </div>
          </div>
          <Field label="상담 요약" full><textarea rows={3} className="im-input" value={form.consulting_summary} onChange={(event) => set('consulting_summary', event.target.value)} /></Field>
        </section>

        <details className="im-card im-more-form">
          <summary>보험·가족 정보 더 적기 <small>나중에 적어도 됩니다</small></summary>
          <div className="im-form">
            <Field label="월 보험료 (원)"><input type="number" inputMode="numeric" min={0} className="im-input" value={form.monthly_premium} onChange={(event) => set('monthly_premium', event.target.value)} placeholder="0" /></Field>
            <Field label="보험 건수"><input type="number" inputMode="numeric" min={0} className="im-input" value={form.policy_count} onChange={(event) => set('policy_count', event.target.value)} placeholder="0" /></Field>
            <Field label="실손 세대">
              <select className="im-input" value={form.indemnity_generation} onChange={(event) => set('indemnity_generation', event.target.value)}>
                <option value="">모름</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}세대</option>)}
              </select>
            </Field>
            <Field label="가족 인원"><input type="number" inputMode="numeric" min={0} className="im-input" value={form.family_count} onChange={(event) => set('family_count', event.target.value)} /></Field>
            <Field label="직업"><input className="im-input" value={form.occupation} onChange={(event) => set('occupation', event.target.value)} /></Field>
            <Field label="등록일"><input type="date" className="im-input" value={form.join_date} onChange={(event) => set('join_date', event.target.value)} required /></Field>
            <Field label="주소" full><input className="im-input" value={form.address} onChange={(event) => set('address', event.target.value)} /></Field>
            <Field label="보험 가입 이유" full><textarea rows={3} className="im-input" value={form.insurance_reason} onChange={(event) => set('insurance_reason', event.target.value)} placeholder="걱정되는 부분, 보장 목표 등" /></Field>
            <div className="full">
              <span className="im-label">태그</span>
              <div className="im-wrap" role="group" aria-label="태그">
                {TAGS.map((tag) => (
                  <button key={tag} type="button" className={`im-chip ${form.tags.includes(tag) ? 'on' : ''}`} aria-pressed={form.tags.includes(tag)} onClick={() => toggleTag(tag)}>{tag}</button>
                ))}
              </div>
            </div>
          </div>
        </details>

        {error && <p className="im-warn" role="alert">{error}</p>}
        {duplicate && (
          <p className="im-warn" role="alert">
            이미 등록된 연락처입니다. 기존 기록을 지키기 위해 저장하지 않았습니다. <Link href={`/crm/customers/${duplicate.id}`}>{duplicate.name} 고객 열기</Link>
          </p>
        )}
        <div className="im-two">
          <button type="button" onClick={() => router.back()} className="im-btn">취소</button>
          <button type="submit" disabled={saving} className="im-btn primary">{saving ? '저장 중' : '고객 등록'}</button>
        </div>
      </form>
    </div>
  )
}

function normalizePhone(value: string) {
  const digits = value.replace(/[^\d]/g, '')
  if (digits.length === 11) return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
  return value.trim()
}

function getCustomerSaveErrorMessage(message: string) {
  if (message.includes('duplicate') || message.includes('unique')) {
    return '이미 등록된 연락처입니다. 기존 고객 정보를 확인한 뒤 다시 시도해주세요.'
  }

  if (message.includes('permission') || message.includes('policy') || message.includes('row-level')) {
    return '고객 등록 권한이 확인되지 않았습니다. 관리자에게 승인 상태와 고객관리 권한을 확인해주세요.'
  }

  return message || '고객 등록 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.'
}

function Field({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return <label className={full ? 'full' : undefined}><span className="im-label">{label}</span>{children}</label>
}
