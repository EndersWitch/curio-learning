// What we sell. Plan codes come from the Paystack dashboard and must match
// PLANS in api/_billing.py (which decides what each payment unlocks).
// A `null` code means that plan has not been created in Paystack yet, so the
// button is switched off instead of opening a checkout that cannot work.

export type Product = 'curio' | 'millie' | 'both'
export type Interval = 'monthly' | 'yearly'

export interface PlanPrice {
  /** Paystack plan code, or null if not created yet */
  code: string | null
  /** Rand */
  price: number
}

export interface ProductInfo {
  id: Product
  name: string
  tagline: string
  features: string[]
  founder: Record<Interval, PlanPrice>
  standard: Record<Interval, PlanPrice>
}

/** Millie is not on sale yet. Set NEXT_PUBLIC_MILLIE_LIVE=true on Vercel (and redeploy) at launch. */
export const MILLIE_LIVE = process.env.NEXT_PUBLIC_MILLIE_LIVE === 'true'
export const MILLIE_LAUNCH_LABEL = '1 January'

export function comingSoon(id: Product): boolean {
  return !MILLIE_LIVE && id !== 'curio'
}

export const PRODUCTS: ProductInfo[] = [
  {
    id: 'curio',
    name: 'Curio',
    tagline: 'For learners, Grades 4 to 12',
    features: [
      'Every quiz level, including Premium',
      'Bloom, the AI tutor',
      'Whizz practice-test maker',
      'No ads',
    ],
    founder: {
      monthly: { code: 'PLN_rgv78ij4cj0ky3d', price: 49 },
      yearly: { code: 'PLN_izkadjaauguz9i7', price: 490 },
    },
    standard: {
      monthly: { code: 'PLN_083uleepp190eig', price: 109 },
      yearly: { code: null, price: 1090 },
    },
  },
  {
    id: 'millie',
    name: 'Millie',
    tagline: 'For the whole family fridge',
    features: [
      'Reads school letters, photos and PDFs into dates and payments',
      'WhatsApp: forward a message, Millie pins it',
      'Ask Millie anything about the week',
      'Shared with your partner and your helper',
    ],
    founder: {
      monthly: { code: 'PLN_rwq3lwhinp9gr0v', price: 49 },
      yearly: { code: 'PLN_5lpctcmaysiuerh', price: 490 },
    },
    standard: {
      monthly: { code: null, price: 79 },
      yearly: { code: null, price: 790 },
    },
  },
  {
    id: 'both',
    name: 'Curio + Millie',
    tagline: 'Homework and home admin, sorted',
    features: [
      'Everything in Curio',
      'Everything in Millie',
      'One subscription, one payment',
    ],
    founder: {
      monthly: { code: 'PLN_3tdesnmevm9vmxs', price: 89 },
      yearly: { code: 'PLN_a7qt0kceeu7xwkj', price: 890 },
    },
    standard: {
      monthly: { code: null, price: 159 },
      yearly: { code: null, price: 1590 },
    },
  },
]

export interface PlanLabel {
  product: Product
  name: string
  interval: Interval
  price: number
}

/** Look a plan up by its Paystack code, for the "Your plan" card. */
export function planByCode(code: string | null | undefined): PlanLabel | null {
  if (!code) return null
  for (const p of PRODUCTS) {
    for (const tier of [p.founder, p.standard]) {
      for (const interval of ['monthly', 'yearly'] as Interval[]) {
        if (tier[interval].code === code) {
          return { product: p.id, name: p.name, interval, price: tier[interval].price }
        }
      }
    }
  }
  return null
}

export function productInfo(id: Product): ProductInfo {
  return PRODUCTS.find((p) => p.id === id)!
}
