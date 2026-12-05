import React from 'react'

import { JsonLd } from '@/components/Seo'
import type { ProductView } from '@/store/catalogue'
import { getServerSideURL } from '@/utilities/getURL'

const abs = (url?: string | null) => (!url ? undefined : /^https?:\/\//i.test(url) ? url : `${getServerSideURL()}${url}`)
const major = (minor: number, currency: string) => {
  const d = ['JPY', 'KRW', 'HUF', 'ISK', 'CLP'].includes(currency) ? 0 : 2
  return (minor / 10 ** d).toFixed(d)
}

const AVAIL = { in_stock: 'https://schema.org/InStock', out_of_stock: 'https://schema.org/OutOfStock', backorder: 'https://schema.org/BackOrder' } as const

/** A product as schema.org Product, with its offer(s), brand, codes and rating. */
export function ProductData({ product, reviews }: { product: ProductView; reviews: { rating: number; title?: string; body?: string; name?: string; date?: string }[] }) {
  const site = getServerSideURL()
  const url = `${site}/product/${product.slug}`
  const gtin = product.barcode && /^\d{8,14}$/.test(product.barcode) ? product.barcode : undefined
  const offers =
    product.variants.length > 1
      ? {
          '@type': 'AggregateOffer',
          priceCurrency: product.currency,
          lowPrice: major(Math.min(...product.variants.map((v) => v.price)), product.currency),
          highPrice: major(Math.max(...product.variants.map((v) => v.price)), product.currency),
          offerCount: product.variants.length,
          availability: AVAIL[product.variants.some((v) => v.stock === 'in_stock') ? 'in_stock' : product.stock],
          url,
        }
      : {
          '@type': 'Offer',
          price: major(product.variants[0]?.price ?? product.price, product.currency),
          priceCurrency: product.currency,
          availability: AVAIL[product.variants[0]?.stock ?? product.stock],
          url,
          itemCondition: 'https://schema.org/NewCondition',
        }
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'Product',
        '@id': `${url}#product`,
        name: product.title,
        url,
        ...(product.shortDescription ? { description: product.shortDescription } : {}),
        ...(product.images.length ? { image: product.images.slice(0, 6).map((i) => abs(i.url)) } : {}),
        ...(product.sku ? { sku: product.sku } : {}),
        ...(gtin ? { gtin } : {}),
        ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand.title } } : {}),
        ...(product.categories[0] ? { category: product.categories[0].title } : {}),
        ...(product.type === 'external' ? {} : { offers }),
        ...(product.ratingCount > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating.toFixed(1), reviewCount: product.ratingCount } } : {}),
        ...(reviews.length
          ? {
              review: reviews.slice(0, 5).map((r) => ({
                '@type': 'Review',
                reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 },
                author: { '@type': 'Person', name: r.name || 'Customer' },
                ...(r.title ? { name: r.title } : {}),
                ...(r.body ? { reviewBody: r.body } : {}),
                ...(r.date ? { datePublished: r.date.slice(0, 10) } : {}),
              })),
            }
          : {}),
      }}
    />
  )
}

/** A shop, category or brand page as a CollectionPage. */
export function ShopData({ name, path }: { name: string; path: string }) {
  const site = getServerSideURL()
  return <JsonLd data={{ '@context': 'https://schema.org', '@type': 'CollectionPage', name, url: `${site}${path}`, isPartOf: { '@id': `${site}/#website` } }} />
}
