/**
 * Your site's own features.
 *
 * Build each feature in its own folder here (src/features/bookings/, src/features/events/...)
 * and list its parts below. UltimaPress reads this list, so features never need changes to
 * UltimaPress's own files, and updates never change anything in src/features/.
 *
 * Example:
 *   import { Events } from './events/Events'
 *   import { EventList } from './events/EventList/config'
 *
 *   export default defineFeatures({
 *     collections: [Events],
 *     blocks: [EventList],
 *     ai: { collections: { events: { description: 'Upcoming events, with date, place and price.' } } },
 *     sitemap: [{ collection: 'events', prefix: '/events/' }],
 *   })
 *
 * After a change here, generate types and a migration (see CLAUDE.md).
 */
import { defineFeatures } from '@/utilities/features'

export default defineFeatures({
  collections: [],
  globals: [],
  blocks: [],
  endpoints: [],
  plugins: [],
  ai: { collections: {}, globals: {} },
  sitemap: [],
})
