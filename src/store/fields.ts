import type { Field, NumberField, Tab } from 'payload'
import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'

import { seoExtraFields } from '@/fields/seoExtras'
import { CURRENCIES } from './engine/money'

/** The SEO tab, the same as pages and posts have. */
export const seoTab = (): Tab => ({
  name: 'meta',
  label: 'SEO',
  fields: [
    OverviewField({ titlePath: 'meta.title', descriptionPath: 'meta.description', imagePath: 'meta.image' }),
    MetaTitleField({ hasGenerateFn: true }),
    MetaImageField({ relationTo: 'media' }),
    MetaDescriptionField({}),
    PreviewField({ hasGenerateFn: true, titlePath: 'meta.title', descriptionPath: 'meta.description' }),
    ...seoExtraFields(),
  ],
})

/** A price typed in the store's base currency, e.g. 19.99. */
export const priceField = (name: string, label: string, overrides: Partial<NumberField> = {}): NumberField =>
  ({
    name,
    label,
    type: 'number',
    min: 0,
    ...overrides,
    admin: { step: 0.01, ...(overrides.admin || {}) },
  }) as NumberField

const ISO = (
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ')

let names: Intl.DisplayNames | null = null
try {
  names = new Intl.DisplayNames(['en'], { type: 'region' })
} catch {
  names = null
}

export const countryName = (code: string) => names?.of(code) || code

/** Every country, sorted by name, as select options. */
export const COUNTRY_OPTIONS = ISO.map((value) => ({ label: countryName(value), value })).sort((a, b) =>
  a.label.localeCompare(b.label),
)

export const COUNTRY_CODES = new Set(ISO)

export const CURRENCY_OPTIONS = CURRENCIES.map((c) => ({ label: `${c.code}: ${c.label}`, value: c.code }))

/** A multi-line text box that is stored as a list (one value per line). */
export const linesToList = (text?: string | null) =>
  (text || '')
    .split(/[\n,]/)
    .map((l) => l.trim())
    .filter(Boolean)

/** Fields only staff can read (hidden from customers reading their own documents). */
export const internal = (field: Field): Field =>
  ({
    ...field,
    access: {
      ...((field as { access?: object }).access || {}),
      read: ({ req: { user } }: { req: { user?: { collection?: string; role?: string } | null } }) =>
        Boolean(user && user.collection === 'users' && (user.role === 'admin' || user.role === 'editor')),
      // Written by staff (or the store's own code), never by customers through the API.
      create: ({ req: { user } }: { req: { user?: { collection?: string; role?: string } | null } }) =>
        Boolean(user && user.collection === 'users' && (user.role === 'admin' || user.role === 'editor')),
      update: ({ req: { user } }: { req: { user?: { collection?: string; role?: string } | null } }) =>
        Boolean(user && user.collection === 'users' && (user.role === 'admin' || user.role === 'editor')),
    },
  }) as Field
