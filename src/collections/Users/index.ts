import { ValidationError, type CollectionConfig } from 'payload'

import { authenticated } from '../../access/authenticated'
import { useSecureCookies } from '../../utilities/secureCookies'
import { isAdmin, isAdminFieldLevel, isAdminOrSelf } from '../../access/roles'
import { TERMS_ACCEPT_CONTEXT, TERMS_VERSION } from '../../utilities/terms'
import { noLoginAfterReset, requireTwoFactor } from '../../security/twoFactor'

export const Users: CollectionConfig = {
  slug: 'users',
  access: {
    admin: authenticated,
    // The very first user (created on the setup screen) is always allowed and becomes admin.
    create: async ({ req }) => {
      if (req.user) return isAdmin({ req })
      const { totalDocs } = await req.payload.count({ collection: 'users', overrideAccess: true })
      return totalDocs === 0
    },
    delete: isAdmin,
    read: authenticated,
    update: isAdminOrSelf,
  },
  admin: {
    defaultColumns: ['name', 'email', 'role'],
    useAsTitle: 'name',
    group: 'Settings',
  },
  auth: {
    // Five wrong passwords lock the account for 15 minutes.
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    // The login cookie is sent over HTTPS only once the site has its domain (src/utilities/secureCookies.ts).
    cookies: { sameSite: 'Lax', secure: useSecureCookies() },
  },
  fields: [
    {
      name: 'name',
      type: 'text',
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'author',
      saveToJWT: true,
      options: [
        { label: 'Administrator', value: 'admin' },
        { label: 'Editor', value: 'editor' },
        { label: 'Author', value: 'author' },
      ],
      access: {
        update: isAdminFieldLevel,
      },
      admin: {
        position: 'sidebar',
        description:
          'Administrator: everything. Editor: all content. Author: their own posts and media.',
        // Not on the setup screen (nobody is logged in there): the first account is always the administrator.
        condition: (_data, _siblingData, { user }) => Boolean(user),
      },
    },
    {
      name: 'photo',
      label: 'Profile photo',
      type: 'upload',
      relationTo: 'media',
      // Not on the setup screen: there is no media to choose from yet. Set it later on the account page.
      admin: { condition: (_d, _s, { user }) => Boolean(user) },
    },
    {
      name: 'bio',
      type: 'textarea',
      admin: { condition: (_d, _s, { user }) => Boolean(user) },
    },
    // Two-factor login: changed only through /api/up/2fa/*, never through a normal save.
    {
      name: 'twoFactorEnabled',
      type: 'checkbox',
      defaultValue: false,
      access: { create: () => false, update: () => false },
      admin: { hidden: true },
    },
    {
      name: 'twoFactorSecret',
      type: 'text',
      hidden: true,
      access: { read: () => false, create: () => false, update: () => false },
    },
    {
      name: 'twoFactorPending',
      type: 'text',
      hidden: true,
      access: { read: () => false, create: () => false, update: () => false },
    },
    {
      name: 'twoFactor',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/TwoFactor/Setup.client#TwoFactorSetup' } },
    },
    // Terms and Conditions: ticked on the setup screen, which records when and which version.
    {
      name: 'acceptTerms',
      label: 'I have read and accept the UltimaPress Terms and Conditions and the UltimaPress Licence',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        // Only on the setup screen, where nobody is logged in yet.
        condition: (_data, _siblingData, { user }) => !user,
        components: { Description: '@/components/admin/Terms/AcceptDescription#AcceptDescription' },
      },
      validate: (value: boolean | null | undefined, { req }: { req?: { user?: unknown } }) =>
        req?.user || value === true ? true : 'Please accept the Terms and Conditions to continue.',
    },
    {
      name: 'termsAcceptedAt',
      label: 'Terms accepted',
      type: 'date',
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' }, condition: (_d, _s, { user }) => Boolean(user) },
    },
    {
      name: 'termsVersion',
      label: 'Terms version accepted',
      type: 'text',
      admin: { position: 'sidebar', readOnly: true, condition: (_d, _s, { user }) => Boolean(user) },
    },
  ],
  hooks: {
    beforeLogin: [requireTwoFactor],
    afterOperation: [noLoginAfterReset],
    beforeChange: [
      // The first account ever created is the site administrator.
      async ({ data, operation, req, originalDoc, context }) => {
        let firstAccount = false
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({
            collection: 'users',
            overrideAccess: true,
          })
          firstAccount = totalDocs === 0
          if (firstAccount) data.role = 'admin'
        }
        // Terms acceptance is only recorded by the setup screen (the first account ticking the box).
        // A normal save keeps what was there.
        if (!context?.[TERMS_ACCEPT_CONTEXT]) {
          if (firstAccount) {
            if (data.acceptTerms !== true) {
              throw new ValidationError({
                collection: 'users',
                errors: [{ message: 'Please accept the Terms and Conditions to continue.', path: 'acceptTerms' }],
              })
            }
            data.termsAcceptedAt = new Date().toISOString()
            data.termsVersion = TERMS_VERSION
          } else {
            data.acceptTerms = originalDoc?.acceptTerms ?? false
            data.termsAcceptedAt = originalDoc?.termsAcceptedAt ?? null
            data.termsVersion = originalDoc?.termsVersion ?? null
          }
        }
        return data
      },
    ],
  },
  timestamps: true,
}
