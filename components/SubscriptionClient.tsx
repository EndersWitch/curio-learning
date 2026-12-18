'use client'

import { useEffect, useRef, useState } from 'react'
import Script from 'next/script'
import { sb } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { Check, FileText, PenLine, Brain, Zap } from '@/components/icons'
import Bloom from '@/components/Bloom'
import { longDay, premiumEndsAt } from '@/lib/billing'
import PlanPicker from '@/components/PlanPicker'
import { planByCode, PRODUCTS, type Product } from '@/lib/plans'

const PAYSTACK_KEY = 'pk_live_6540061572fe506bdb52063847dedb801c38765b'

declare global {
  interface Window {
    PaystackPop?: { setup: (config: Record<string, unknown>) => { openIframe: () => void } }
  }
}

// Only list what exists today. Keep in step with PLAN_FEATURES in
// components/HomePage.tsx.
const PLAN_ROWS = [
  { label: 'Practice paper library', free: true, pro: true },
  { label: 'Download papers as PDF', free: true, pro: true },
  { label: 'Full marking memos', free: true, pro: true },
  { label: 'Subject guides, Grades 4–12', free: true, pro: true },
  { label: 'Free quiz levels with lessons', free: true, pro: true },
  { label: 'Progress tracking & streaks', free: true, pro: true },
  { label: 'Every quiz level, incl. Premium', free: false, pro: true },
  { label: 'No ads', free: false, pro: true },
]

export default function SubscriptionClient() {
  const { user, loading, refreshUser } = useAuth()
  const [ready, setReady] = useState(false)
  const [startedAt, setStartedAt] = useState<string | null>(null)
  const [subStatus, setSubStatus] = useState<string | null>(null)
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [slotsLeft, setSlotsLeft] = useState<number | null>(null)
  const [subscribing, setSubscribing] = useState(false)
  const [busyCode, setBusyCode] = useState<string | null>(null)
  const [subscribeLabel, setSubscribeLabel] = useState('Subscribe →')
  const [subscribeDone, setSubscribeDone] = useState(false)
  const [toast, setToastMsg] = useState<string | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (loading) return
    load()
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user?.id])

  async function load() {
    if (user) {
      const { data } = await sb
        .from('profiles')
        .select('subscription_started_at, subscription_status, subscription_expires_at')
        .eq('id', user.id)
        .single()
      setStartedAt(data?.subscription_started_at ?? null)
      setSubStatus(data?.subscription_status ?? null)
      setExpiresAt(data?.subscription_expires_at ?? null)
    }

    if (!(user?.isPremium || user?.milliePremium)) {
      const { data: slots } = await sb.from('founder_slots').select('total, claimed').eq('id', 1).single()
      if (slots) {
        const remaining = slots.total - slots.claimed
        if (remaining > 0) setSlotsLeft(remaining)
      }
    }

    setReady(true)
  }

  useEffect(() => {
    if (ready && window.location.hash === '#renew') {
      document.getElementById('renew')?.scrollIntoView({ block: 'start' })
    }
  }, [ready])

  function showToast(msg: string, dur = 3500) {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), dur)
  }

  function startUpgrade(planCode: string) {
    if (!user || !window.PaystackPop) return
    setSubscribing(true)
    setBusyCode(planCode)
    setSubscribeLabel('Opening checkout…')

    const handler = window.PaystackPop.setup({
      key: PAYSTACK_KEY,
      email: user.email,
      plan: planCode,
      currency: 'ZAR',
      ref: 'curio_' + Date.now(),
      metadata: { user_id: user.id, custom_fields: [{ display_name: 'User ID', variable_name: 'user_id', value: user.id }] },
      callback: () => {
        setSubscribeLabel('Payment confirmed. Activating…')
        setSubscribeDone(true)
        let tries = 0
        pollRef.current = setInterval(async () => {
          tries++
          // Wait for an active subscription, not just is_premium — someone paying
          // after a failed renewal (or resubscribing) is already premium.
          const { data } = await sb.from('profiles').select('is_premium, millie_premium, plan_code, subscription_status').eq('id', user.id).single()
          // Done once the webhook has switched on the plan they just bought
          if ((data?.is_premium || data?.millie_premium) && data?.plan_code === planCode && data?.subscription_status === 'active') {
            if (pollRef.current) clearInterval(pollRef.current)
            await refreshUser()
            window.location.reload()
            return
          }
          if (tries > 12) {
            if (pollRef.current) clearInterval(pollRef.current)
            setSubscribing(false)
            setBusyCode(null)
            setSubscribeDone(false)
            setSubscribeLabel('Subscribe →')
          }
        }, 5000)
      },
      onClose: () => {
        setSubscribing(false)
        setBusyCode(null)
        setSubscribeDone(false)
        setSubscribeLabel('Subscribe →')
      },
    })
    handler.openIframe()
  }

  async function cancelSub() {
    if (!user || cancelling) return
    if (!confirm('Cancel your Premium subscription?\n\nYou keep Premium access until the end of your current billing period — we just won\'t charge you again after that.')) return

    setCancelling(true)
    try {
      const { data: { session } } = await sb.auth.getSession()
      const res = await fetch('/api/cancel-subscription', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token ?? ''}` },
      })
      const result = await res.json()

      if (!res.ok) {
        showToast(result?.error || 'Something went wrong. Please try again.', 5000)
        return
      }

      setSubStatus('cancelled')
      if (result.access_until) setExpiresAt(result.access_until)
      const until = result.access_until
        ? new Date(result.access_until).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })
        : 'the end of your billing period'
      showToast(`We're sad to see you go 💛 Premium stays active until ${until}. Resubscribe any time to keep enjoying it.`, 6000)
    } catch {
      showToast('Something went wrong. Please try again.', 5000)
    } finally {
      setCancelling(false)
    }
  }

  const firstName = user?.addressName || (user?.fullName || '').split(' ')[0] || 'there'
  const isCancelled = subStatus === 'cancelled'
  const isPaymentFailed = subStatus === 'payment_failed'
  const endsAt = premiumEndsAt(expiresAt)
  const endsLabel = endsAt && endsAt.getTime() > Date.now() ? longDay(endsAt) : 'today'
  const hasAccess = Boolean(user && (user.isPremium || user.milliePremium))
  const mine = planByCode(user?.planCode) // null for the original R49 curio plan
  const myProduct: Product | null = mine?.product ?? (user?.isPremium ? (user?.milliePremium ? 'both' : 'curio') : user?.milliePremium ? 'millie' : null)
  const myName = mine?.name ?? PRODUCTS.find((p) => p.id === myProduct)?.name ?? 'Premium'
  const myPrice = mine ? `R${mine.price.toLocaleString('en-ZA').replace(/\u00a0/g, ',')} / ${mine.interval === 'monthly' ? 'month' : 'year'}` : 'R49 / month'
  const myRenewPrice = mine ? myPrice.split(' / ')[0] : 'R49'
  const payLabel = subscribeLabel === 'Subscribe →' ? `Pay ${myRenewPrice} now` : subscribeLabel
  const retryCode = user?.planCode || PRODUCTS[0].founder.monthly.code!
  const founderOn = slotsLeft !== null

  return (
    <>
      <Script src="https://js.paystack.co/v1/inline.js" strategy="afterInteractive" />

      <div className={`sub-loading-screen${ready ? ' gone' : ''}`} aria-hidden={ready}>
        <svg className="sub-loading-bloom" width="44" height="44" viewBox="0 0 64 64" fill="none">
          <g fill="none" stroke="var(--rust)" strokeWidth="2" strokeLinejoin="round">
            <path d="M32,32 C20,30 20,12 32,4 C44,12 44,30 32,32 Z" transform="rotate(0 32 32)" />
            <path d="M32,32 C20,30 20,12 32,4 C44,12 44,30 32,32 Z" transform="rotate(72 32 32)" />
            <path d="M32,32 C20,30 20,12 32,4 C44,12 44,30 32,32 Z" transform="rotate(144 32 32)" />
            <path d="M32,32 C20,30 20,12 32,4 C44,12 44,30 32,32 Z" transform="rotate(216 32 32)" />
            <path d="M32,32 C20,30 20,12 32,4 C44,12 44,30 32,32 Z" transform="rotate(288 32 32)" />
          </g>
          <circle cx="32" cy="32" r="4.5" fill="var(--ochre)" />
        </svg>
      </div>

      {ready && (
        <div style={{ paddingTop: '60px' }}>
          {!hasAccess ? (
            <div>
              <section className="hero-free">
                <div className="spread-deco o1" style={{ top: '-40px', right: '4%' }}>
                  <Bloom size={220} />
                </div>
                <div className="spread-deco o1" style={{ bottom: '-30px', left: '4%' }}>
                  <Bloom size={160} />
                </div>
                <div className="sub-eyebrow">curio + millie</div>
                <h1 className="sub-hero-title">Papers get you started.<br /><span className="cy">This gets you through it.</span></h1>
                <p className="sub-hero-sub">
                  Papers are always free. Premium unlocks <strong>every quiz level</strong> (about three in four are Premium) and takes the ads away. Bloom, our AI tutor, and Whizz, our practice-test maker, are part of Premium.
                </p>

                {slotsLeft !== null && (
                  <div className="founder-badge">
                    <span className="fb-text">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2c1 3-2 4.5-2 7.5a2 2 0 0 0 4 0c1 1 2 2.5 2 4.5a6 6 0 1 1-12 0c0-4 3-5.5 3-9 0-1.2.5-2.2 1-3z" />
                      </svg>
                      Founder pricing, only <span className="fb-count">{slotsLeft}</span> spots left
                    </span>
                  </div>
                )}
              </section>

              <div className="sub-ledger-wrap">
                <div className="report-card">
                  <div className="report-head">
                    <span className="report-head-label">What you get</span>
                    <span className="report-head-cell">Free</span>
                    <span className="report-head-cell premium">
                      Premium
                      <span className="report-mark">our pick</span>
                    </span>
                  </div>
                  {PLAN_ROWS.map((row) => (
                    <div className="report-row" key={row.label}>
                      <span className="report-row-label">{row.label}</span>
                      <span className={`report-row-cell${row.free ? ' on' : ''}`}>{row.free ? <Check size={14} /> : '—'}</span>
                      <span className={`report-row-cell premium${row.pro ? ' on' : ''}`}>{row.pro ? <Check size={14} /> : '—'}</span>
                    </div>
                  ))}
                  <div className="report-foot">
                    <span className="report-foot-label" />
                    <div className="report-foot-cell">
                      <div className="report-price"><sup>R</sup>0</div>
                      <div className="report-price-sub">forever</div>
                      {!user && <a href="/login?tab=signup" className="report-cta report-cta-free">Get started free</a>}
                    </div>
                    <div className="report-foot-cell">
                      <div className="report-price"><sup>R</sup>49<small>/mo</small></div>
                      <div className="report-price-sub">{founderOn ? 'founder pricing' : 'from R109/mo'}</div>
                      <a href="#plans" className="report-cta report-cta-pro">See plans →</a>
                    </div>
                  </div>
                </div>
                {user && (
                  <p className="sub-footnote">
                    Already subscribed? <a href="#" onClick={(e) => { e.preventDefault(); window.location.reload() }}>Refresh page</a>
                  </p>
                )}
              </div>
              <PlanPicker
                founder={founderOn}
                signedIn={Boolean(user)}
                busy={subscribing}
                busyLabel={subscribeLabel}
                busyCode={busyCode}
                onChoose={startUpgrade}
              />
            </div>
          ) : (
            <div>
              <section className="premium-hero" id="renew">
                <div className="spread-deco o1" style={{ top: '-30px', right: '6%' }}>
                  <Bloom size={180} />
                </div>
                {isPaymentFailed ? (
                  <>
                    <div className="prem-badge is-failed"><div className="prem-badge-dot" /><span className="prem-badge-text">{myName} · Payment failed</span></div>
                    <h1 className="prem-title">Your payment didn&apos;t go through.</h1>
                    <p className="prem-sub">
                      Your {myName} plan stays on until <strong>{endsLabel}</strong>. Pay {myRenewPrice} now to keep it going.
                    </p>
                    <div className="renew-actions">
                      <button
                        className="report-cta report-cta-pro renew-cta"
                        disabled={subscribing}
                        onClick={() => startUpgrade(retryCode)}
                        style={subscribeDone ? { background: 'var(--rust10)', color: 'var(--rust)' } : undefined}
                      >
                        {payLabel}
                      </button>
                      <p className="renew-note">You can use a different card. Your old subscription is stopped automatically, so you&apos;re only charged once.</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="prem-badge"><div className="prem-badge-dot" /><span className="prem-badge-text">{myName} · Active</span></div>
                    <h1 className="prem-title">You&apos;re in, {firstName}.</h1>
                    <p className="prem-sub">{myProduct === 'millie' ? 'Millie is switched on. Your family fridge is ready.' : myProduct === 'both' ? 'Curio and Millie are both switched on. Let\'s get to work.' : 'Full access to everything curio has to offer. Let\'s get to work.'}</p>
                  </>
                )}
                <div className="quick-grid">
                  {user?.isPremium && (
                    <>
                      <a href="/papers" className="premqa"><span className="premqa-icon"><FileText size={22} /></span><span className="premqa-lbl">Papers</span></a>
                      <a href="/quiz" className="premqa"><span className="premqa-icon"><PenLine size={22} /></span><span className="premqa-lbl">Quiz</span></a>
                      <a href="/whizz" className="premqa"><span className="premqa-icon"><Zap size={22} /></span><span className="premqa-lbl">Whizz</span></a>
                      <a href="/bloom" className="premqa"><span className="premqa-icon"><Brain size={22} /></span><span className="premqa-lbl">Bloom</span></a>
                    </>
                  )}
                  {user?.milliePremium && (
                    <a href="https://millie.expo.app" className="premqa"><span className="premqa-icon"><FileText size={22} /></span><span className="premqa-lbl">Open Millie</span></a>
                  )}
                </div>
              </section>

              <div className="mem-section">
                <div className="mem-card">
                  <div className="mem-card-head">
                    <div>
                      <div className="mem-plan-label">Your plan</div>
                      <div className="mem-plan-name">
                        {myName === 'Premium' ? 'Curio Premium' : myName}
                        {user?.isFounder && (
                          <span className="founder-pill">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 2 }}>
                              <path d="M12 2c1 3-2 4.5-2 7.5a2 2 0 0 0 4 0c1 1 2 2.5 2 4.5a6 6 0 1 1-12 0c0-4 3-5.5 3-9 0-1.2.5-2.2 1-3z" />
                            </svg>
                            Founder
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={`mem-status${isPaymentFailed ? ' is-failed' : ''}`}><div className="mem-status-dot" />{isPaymentFailed ? 'Payment failed' : isCancelled ? 'Active · not renewing' : 'Active'}</div>
                  </div>
                  <div className="mem-body">
                    <div className="mem-row"><span className="mem-row-k">Amount</span><span className="mem-row-v good">{myPrice}</span></div>
                    <div className="mem-row">
                      <span className="mem-row-k">Billing</span>
                      <span className="mem-row-v">
                        {isPaymentFailed
                          ? `Premium ends ${endsLabel}`
                          : isCancelled
                          ? `Cancelled · access until ${expiresAt ? new Date(expiresAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }) : 'period end'}`
                          : mine?.interval === 'yearly' ? 'Yearly · auto-renews' : 'Monthly · auto-renews'}
                      </span>
                    </div>
                    <div className="mem-row">
                      <span className="mem-row-k">Member since</span>
                      <span className="mem-row-v">
                        {startedAt ? new Date(startedAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}
                      </span>
                    </div>
                    {user?.isPremium && (
                      <>
                        <div className="mem-row"><span className="mem-row-k">Premium quiz levels</span><span className="mem-row-v good">Unlocked</span></div>
                        <div className="mem-row"><span className="mem-row-k">Ads</span><span className="mem-row-v good">Off</span></div>
                      </>
                    )}
                    {user?.milliePremium && (
                      <div className="mem-row"><span className="mem-row-k">Millie</span><span className="mem-row-v good">Unlocked</span></div>
                    )}
                  </div>
                  <div className="mem-foot">
                    {isCancelled ? (
                      <>
                        <p className="sub-footnote" style={{ marginBottom: 8 }}>
                          We&apos;re sad to see you go 💛 You can resubscribe any time to keep enjoying Premium.
                        </p>
                        <button
                          className="report-cta report-cta-pro"
                          disabled={subscribing}
                          onClick={() => startUpgrade(retryCode)}
                          style={subscribeDone ? { background: 'var(--rust10)', color: 'var(--rust)' } : undefined}
                        >
                          {subscribeLabel === 'Subscribe →' ? 'Resubscribe →' : subscribeLabel}
                        </button>
                      </>
                    ) : (
                      <button className="btn-cancel" onClick={cancelSub} disabled={cancelling}>
                        {cancelling ? 'Cancelling…' : 'Cancel subscription'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {myProduct !== 'both' && !isCancelled && (
                <PlanPicker
                  founder={founderOn || Boolean(user?.isFounder)}
                  signedIn
                  current={myProduct}
                  busy={subscribing}
                  busyLabel={subscribeLabel}
                  busyCode={busyCode}
                  onChoose={startUpgrade}
                />
              )}
            </div>
          )}
        </div>
      )}

      <div className={`sub-toast${toast ? ' show' : ''}`}>{toast}</div>
    </>
  )
}
