import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import { RenderHero } from '@/heros/RenderHero'
import { PostHero } from '@/heros/PostHero'
import RichText from '@/components/RichText'
import { Comments } from '@/components/Comments'
import { canSeeMembersContent, isMembersOnly, MembersGate } from '@/components/Members'
import { currentShopCustomer } from '@/store/front'
import { generateMeta } from '@/utilities/generateMeta'
import type { Page, Post } from '@/payload-types'

/**
 * Members-only pages and posts, for the visitor in front of us (never cached).
 * src/proxy.ts sends /<slug> and /posts/<slug> here when the page is members only; the address
 * in the browser stays the same.
 */
export const dynamic = 'force-dynamic'

type Args = { params: Promise<{ collection: string; slug: string }> }

async function load(collection: string, slug: string) {
  if (collection !== 'pages' && collection !== 'posts') return null
  const payload = await getPayload({ config: configPromise })
  const res = await payload.find({
    collection,
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    draft: false,
    depth: 2,
    limit: 1,
    pagination: false,
    // The content field is staff-only through the API; the membership is checked below.
    overrideAccess: true,
  })
  return (res.docs[0] as unknown as Page | Post | undefined) || null
}

export default async function MembersOnly({ params }: Args) {
  const { collection, slug: raw } = await params
  const slug = decodeURIComponent(raw)
  const doc = await load(collection, slug)
  if (!doc || !isMembersOnly(doc)) notFound()
  const path = collection === 'posts' ? `/posts/${slug}` : `/${slug}`
  const member = await canSeeMembersContent(doc as never)
  const loggedIn = member || Boolean(await currentShopCustomer())

  if (collection === 'posts') {
    const post = doc as Post
    return (
      <article className="pt-16 pb-16">
        <PostHero post={post} />
        <div className="flex flex-col items-center gap-4 pt-8">
          <div className="container">
            {member ? (
              <>
                <RichText className="max-w-[48rem] mx-auto" data={post.content} enableGutter={false} />
                <Comments postId={post.id} allowComments={post.allowComments} />
              </>
            ) : (
              <MembersGate doc={post as never} path={path} loggedIn={loggedIn} />
            )}
          </div>
        </div>
      </article>
    )
  }
  const page = doc as Page
  return (
    <article className="pt-16 pb-24">
      <RenderHero {...page.hero} />
      {member ? <RenderBlocks blocks={page.layout} /> : <MembersGate doc={page as never} path={path} loggedIn={loggedIn} />}
    </article>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { collection, slug: raw } = await params
  const slug = decodeURIComponent(raw)
  const doc = await load(collection, slug)
  const meta = await generateMeta({ doc: doc as never, path: collection === 'posts' ? `/posts/${slug}` : `/${slug}` })
  // Members-only content stays out of search engines.
  return { ...meta, robots: { index: false, follow: false } }
}
