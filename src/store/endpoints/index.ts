import type { Endpoint } from 'payload'

import { accountEndpoints } from './account'
import { adminEndpoints } from './admin'
import { cartEndpoints } from './cart'
import { catalogueEndpoints } from './catalogue'
import { checkoutEndpoints } from './checkout'
import { subscriptionEndpoints } from './subscriptions'

/** Every store endpoint, under /api/store/... Each returns 404 while the Store switch is off. */
export const storeEndpoints: Endpoint[] = [...catalogueEndpoints, ...cartEndpoints, ...checkoutEndpoints, ...accountEndpoints, ...subscriptionEndpoints, ...adminEndpoints]
