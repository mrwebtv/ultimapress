import type { Field, FieldAccess, Where } from 'payload'

/**
 * "Who can see this" on pages and posts: everyone, or members only (Store > Membership plans).
 * A members-only page's content (Pages: Content, Posts: content) is only sent to staff;
 * members see it on the site through /members-only/... (see src/proxy.ts).
 */
export const membersOnlyFields = (): Field[] => [
  {
    name: 'audience',
    label: 'Who can see this',
    type: 'select',
    defaultValue: 'everyone',
    index: true,
    options: [
      { label: 'Everyone', value: 'everyone' },
      { label: 'Members only', value: 'members' },
    ],
    hooks: {
      // The site's proxy keeps the list of members-only addresses for a minute: start again now.
      afterChange: [
        ({ value }) => {
          ;(globalThis as { __upMembersPaths?: unknown }).__upMembersPaths = undefined
          return value
        },
      ],
    },
    admin: {
      position: 'sidebar',
      description: 'Members only: visitors see the title and top section, and a box to log in or join. Needs the Store (Store > Membership plans).',
    },
  },
  {
    name: 'membershipPlans',
    label: 'Membership plans',
    type: 'relationship',
    relationTo: 'membership-plans',
    hasMany: true,
    admin: {
      position: 'sidebar',
      condition: (data) => data?.audience === 'members',
      description: 'Empty = any active membership.',
    },
  },
]

/** The protected content: only staff read it through the API (the site checks membership itself). */
export const membersContentRead: FieldAccess = ({ req, doc }) =>
  !doc || (doc as { audience?: string }).audience !== 'members' || (req.user as { collection?: string } | null)?.collection === 'users'

/** Listings that skip members-only pages and posts (sitemaps, feeds, llms.txt, search). */
export const notMembersOnly: Where = { or: [{ audience: { exists: false } }, { audience: { not_equals: 'members' } }] }
