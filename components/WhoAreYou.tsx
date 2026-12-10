'use client'

// Sign-up and account settings: who you are, your name, and how curio should greet you.
// Parents pick Mom / Dad / Mrs Surname / first name; teachers pick Mr Surname or Teacher First name.

import { addressChoices, HONORIFICS, ROLES, type AddressAs, type Honorific, type Role } from '@/lib/address'

export type WhoValue = {
  role: Role | null
  first: string
  surname: string
  honorific: Honorific | null
  addressAs: AddressAs
  grade: string
}

const chip = (on: boolean): React.CSSProperties => ({
  padding: '0.55rem 0.85rem',
  borderRadius: 999,
  border: `1.5px solid ${on ? 'var(--rust-text)' : 'var(--ink15)'}`,
  background: on ? 'var(--rust-tint)' : 'var(--paper-raised)',
  color: 'var(--ink)',
  fontFamily: 'var(--b)',
  fontSize: '0.84rem',
  fontWeight: on ? 600 : 500,
  cursor: 'pointer',
  lineHeight: 1.2,
  textAlign: 'left',
})

export function WhoAreYou({ value, onChange }: { value: WhoValue; onChange: (v: WhoValue) => void }) {
  const set = (patch: Partial<WhoValue>) => onChange({ ...value, ...patch })
  const needsTitle = value.role === 'parent' || value.role === 'teacher'
  const choices = addressChoices(value.role, value.first, value.surname, value.honorific)

  return (
    <>
      <div className="field">
        <span className="field-label" id="who-label">I&apos;m a…</span>
        <div role="radiogroup" aria-labelledby="who-label" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              role="radio"
              aria-checked={value.role === r.value}
              style={chip(value.role === r.value)}
              onClick={() => set({ role: r.value, addressAs: r.value === 'teacher' ? 'title' : r.value === 'parent' ? value.addressAs : 'first' })}
            >
              {r.label}
              {r.hint ? <span style={{ display: 'block', fontSize: '0.68rem', color: 'var(--ink35)', fontWeight: 400 }}>{r.hint}</span> : null}
            </button>
          ))}
        </div>
      </div>

      <div className="field" style={{ display: 'grid', gridTemplateColumns: needsTitle ? '92px 1fr 1fr' : '1fr 1fr', gap: 8 }}>
        {needsTitle ? (
          <label>
            <span className="field-label">Title</span>
            <select className="field-input" value={value.honorific ?? ''} onChange={(e) => set({ honorific: (e.target.value || null) as Honorific | null })}>
              <option value="">–</option>
              {HONORIFICS.map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label>
          <span className="field-label">First name</span>
          <input className="field-input" value={value.first} onChange={(e) => set({ first: e.target.value })} autoComplete="given-name" maxLength={40} />
        </label>
        <label>
          <span className="field-label">Surname</span>
          <input className="field-input" value={value.surname} onChange={(e) => set({ surname: e.target.value })} autoComplete="family-name" maxLength={60} />
        </label>
      </div>

      {choices.length > 1 ? (
        <div className="field">
          <span className="field-label" id="call-label">What should we call you?</span>
          <div role="radiogroup" aria-labelledby="call-label" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {choices.map((c) => (
              <button key={c.value} type="button" role="radio" aria-checked={value.addressAs === c.value} style={chip(value.addressAs === c.value)} onClick={() => set({ addressAs: c.value })}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="field-hint">
            {value.role === 'parent' ? 'Millie uses this too: “Dad’s taking Liv to hockey.”' : 'This is how curio greets you.'}
          </div>
        </div>
      ) : null}

      {value.role === 'student' ? (
        <div className="field">
          <label className="field-label" htmlFor="who-grade">Your grade</label>
          <select id="who-grade" className="field-input" value={value.grade} onChange={(e) => set({ grade: e.target.value })}>
            <option value="">Select grade (optional)</option>
            {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
              <option key={g} value={String(g)}>Grade {g}{g === 12 ? ' (Matric)' : ''}</option>
            ))}
          </select>
          <div className="field-hint">Helps us show you the most relevant content.</div>
        </div>
      ) : null}
    </>
  )
}

/** The profile/metadata fields to save for a WhoValue */
export function whoFields(v: WhoValue) {
  const first = v.first.trim()
  const surname = v.surname.trim()
  return {
    role: v.role,
    first_name: first || null,
    surname: surname || null,
    honorific: v.role === 'parent' || v.role === 'teacher' ? v.honorific : null,
    address_as: v.addressAs,
    full_name: [first, surname].filter(Boolean).join(' '),
    grade: v.role === 'student' ? v.grade || null : null,
  }
}
