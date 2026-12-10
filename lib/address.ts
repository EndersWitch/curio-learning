// Who someone is and how curio (and Millie) should address them.
// Mirrors public.address_name() in the database so both apps say the same thing.

export type Role = 'student' | 'parent' | 'teacher' | 'carer' | 'other'
export type Honorific = 'Mr' | 'Mrs' | 'Ms' | 'Miss' | 'Dr'
export type AddressAs = 'mom' | 'dad' | 'title' | 'teacher_first' | 'first'

export const ROLES: { value: Role; label: string; hint: string }[] = [
  { value: 'student', label: 'Learner', hint: 'Grades 4 to 12' },
  { value: 'parent', label: 'Parent', hint: 'Mom, dad or guardian' },
  { value: 'teacher', label: 'Teacher', hint: 'Or tutor' },
  { value: 'carer', label: 'Family helper', hint: 'Granny, au pair, nanny' },
  { value: 'other', label: 'Something else', hint: '' },
]

export const HONORIFICS: Honorific[] = ['Mr', 'Mrs', 'Ms', 'Miss', 'Dr']

/** The ways each role can be addressed, given their name */
export function addressChoices(role: Role | null, first: string, surname: string, honorific: Honorific | null) {
  const f = first.trim() || 'First name'
  const titled = `${honorific ?? 'Mr/Ms'} ${surname.trim() || 'Surname'}`
  if (role === 'parent')
    return [
      { value: 'mom' as AddressAs, label: 'Mom' },
      { value: 'dad' as AddressAs, label: 'Dad' },
      { value: 'title' as AddressAs, label: titled },
      { value: 'first' as AddressAs, label: `${f} (first-name basis)` },
    ]
  if (role === 'teacher')
    return [
      { value: 'title' as AddressAs, label: titled },
      { value: 'teacher_first' as AddressAs, label: `Teacher ${f}` },
    ]
  return [{ value: 'first' as AddressAs, label: f }]
}

export function defaultAddress(role: Role | null): AddressAs {
  return role === 'teacher' ? 'title' : 'first'
}

/** "Mom", "Mrs Naidoo", "Teacher Sipho", "Thandi" */
export function addressName(p: {
  first_name?: string | null
  surname?: string | null
  honorific?: string | null
  address_as?: string | null
  full_name?: string | null
}): string {
  const first = (p.first_name || (p.full_name || '').trim().split(' ')[0] || '').trim()
  switch (p.address_as) {
    case 'mom':
      return 'Mom'
    case 'dad':
      return 'Dad'
    case 'title':
      return [p.honorific, p.surname || first].filter(Boolean).join(' ') || first
    case 'teacher_first':
      return first ? `Teacher ${first}` : 'Teacher'
    default:
      return first
  }
}
