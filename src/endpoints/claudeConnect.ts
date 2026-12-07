import type { Endpoint } from 'payload'
import crypto from 'crypto'

import { hasRole } from '../access/roles'
import { getServerSideURL } from '../utilities/getURL'
import { isStoreEnabled } from '../store/enabled'
import siteFeatures from '../features'
import { featureConnectOps } from '../utilities/features'

/** Every operation the MCP plugin allows, so the connection can do whatever the user's role allows. */
const collectionOps = {
  pages: { find: true, create: true, update: true, delete: true },
  posts: { find: true, create: true, update: true, delete: true },
  categories: { find: true, create: true, update: true, delete: true },
  tags: { find: true, create: true, update: true, delete: true },
  comments: { find: true, update: true, delete: true },
  media: { find: true, update: true },
  redirects: { find: true, create: true, update: true, delete: true },
  forms: { find: true, create: true, update: true, delete: true },
  formSubmissions: { find: true },
}
/** Store collections, added when the Store switch is on. */
const storeOps = {
  products: { find: true, create: true, update: true, delete: true },
  variants: { find: true, create: true, update: true, delete: true },
  productCategories: { find: true, create: true, update: true, delete: true },
  brands: { find: true, create: true, update: true, delete: true },
  productTags: { find: true, create: true, update: true, delete: true },
  coupons: { find: true, create: true, update: true, delete: true },
  orders: { find: true, update: true },
  productReviews: { find: true, update: true, delete: true },
  subscriptions: { find: true, update: true },
  membershipPlans: { find: true, create: true, update: true, delete: true },
  memberships: { find: true, create: true, update: true, delete: true },
}
const globalOps = {
  siteSettings: { find: true, update: true },
  header: { find: true, update: true },
  footer: { find: true, update: true },
}

/**
 * POST /api/claude-connect
 * Creates a Claude connection for the logged-in user and returns its address once.
 * The connection acts as that user, so Claude can only do what their role allows.
 */
export const claudeConnectEndpoint: Endpoint = {
  path: '/claude-connect',
  method: 'post',
  handler: async (req) => {
    const user = req.user
    if (!user || !hasRole(user, 'admin', 'editor', 'author')) {
      return Response.json({ error: 'Log in first.' }, { status: 401 })
    }

    const key = `up_${crypto.randomBytes(24).toString('base64url')}`
    const created = new Date().toISOString().slice(0, 10)

    await req.payload.create({
      collection: 'payload-mcp-api-keys',
      overrideAccess: true,
      req,
      data: {
        user: user.id,
        label: `AI client (${created})`,
        description: 'Created from Dashboard > Build with AI',
        enableAPIKey: true,
        apiKey: key,
        ...collectionOps,
        ...((await isStoreEnabled(req.payload)) ? storeOps : {}),
        ...globalOps,
        // The site's own features (src/features/index.ts, ai)
        ...featureConnectOps(siteFeatures),
        // Our own writePost / writePage / addImage tools
        'payload-mcp-tool': { writePost: true, writePage: true, addImage: true },
      } as never,
    })

    const site = getServerSideURL()
    const url = `${site}/api/mcp?key=${key}`
    return Response.json({
      url,
      claudeCode: `claude mcp add --transport http ultimapress "${url}"`,
      https: site.startsWith('https://'),
    })
  },
}
