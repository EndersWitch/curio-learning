'use client'

import { useState } from 'react'
import { Check } from '@/components/icons'
import { PRODUCTS, MILLIE_LAUNCH_LABEL, comingSoon, type Interval, type PlanPrice, type Product } from '@/lib/plans'

interface Props {
  /** Founder pricing still on offer */
  founder: boolean
  /** Which product the visitor already pays for, if any */
  current?: Product | null
  signedIn: boolean
  busy: boolean
  /** Label for the plan being opened, shown on its button */
  busyLabel: string
  busyCode: string | null
  onChoose: (code: string) => void
}

function rand(n: number) {
  return `R${n.toLocaleString('en-ZA').replace(/\u00a0/g, ',')}`
}

export default function PlanPicker({ founder, current, signedIn, busy, busyLabel, busyCode, onChoose }: Props) {
  const [interval, setInterval_] = useState<Interval>('yearly')

  return (
    <section className="plans" id="plans">
      <div className="plans-head">
        <div className="sub-eyebrow">pick a plan</div>
        <h2 className="plans-title">One plan for each job, or both.</h2>
        <div className="plans-toggle" role="group" aria-label="Billing period">
          <button className={interval === 'monthly' ? 'on' : ''} onClick={() => setInterval_('monthly')}>Monthly</button>
          <button className={interval === 'yearly' ? 'on' : ''} onClick={() => setInterval_('yearly')}>
            Yearly <span>2 months free</span>
          </button>
        </div>
      </div>

      <div className="plans-grid">
        {PRODUCTS.map((p) => {
          const tier = founder ? p.founder[interval] : p.standard[interval]
          const regular = p.standard[interval]
          const owned = current === p.id
          const covered = current === 'both' && p.id !== 'both'
          const featured = p.id === 'both'
          const plan: PlanPrice = tier
          const soon = comingSoon(p.id)
          const opening = busy && busyCode === plan.code
          return (
            <article className={`plan${featured ? ' featured' : ''}${soon ? ' soon' : ''}`} key={p.id}>
              {soon && <span className="plan-sticker" aria-hidden="true">Coming<br />{MILLIE_LAUNCH_LABEL}</span>}
              {featured && <span className="plan-mark">saves the most</span>}
              <h3 className="plan-name">{p.name}</h3>
              <p className="plan-tag">{p.tagline}</p>
              <div className="plan-price">
                <span className="plan-amount">{rand(plan.price)}</span>
                <span className="plan-per">/{interval === 'monthly' ? 'month' : 'year'}</span>
              </div>
              <div className="plan-was">
                {founder ? (
                  <>
                    <s>{rand(regular.price)}</s> founder price, kept for as long as you stay
                  </>
                ) : (
                  <>&nbsp;</>
                )}
              </div>
              <ul className="plan-list">
                {p.features.map((f) => (
                  <li key={f}><Check size={13} /> <span>{f}</span></li>
                ))}
              </ul>
              {soon ? (
                <button className="report-cta report-cta-free" disabled>Coming soon</button>
              ) : owned || covered ? (
                <div className="plan-have">{owned ? 'Your current plan' : 'Included in your plan'}</div>
              ) : !signedIn ? (
                <a href="/login?tab=signup" className="report-cta report-cta-pro">Create an account</a>
              ) : plan.code ? (
                <button className="report-cta report-cta-pro" disabled={busy} onClick={() => onChoose(plan.code as string)}>
                  {opening ? busyLabel : current ? 'Switch to this plan' : 'Choose'}
                </button>
              ) : (
                <button className="report-cta report-cta-free" disabled>Opening soon</button>
              )}
            </article>
          )
        })}
      </div>
      <p className="sub-footnote">
        Cancel anytime · No hidden fees · ZAR incl. VAT
        {current ? <><br />Switching plans stops your old subscription, so you are only ever charged once.</> : null}
      </p>
    </section>
  )
}
