import { HeaderClient } from './Component.client'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { getSiteSettings, mediaURL } from '@/utilities/getSiteSettings'
import React from 'react'

import { DesignedChrome } from '@/components/DesignedChrome'
import { CartLink } from '@/components/Store/CartLink'

export async function Header() {
  const headerData = await getCachedGlobal('header', 1)()
  const settings = await getSiteSettings()

  // The shop's basket only while Site Settings > Features > Store is on.
  const showCart = Boolean(settings.enableStore)

  if (headerData?.designed && headerData.designHtml) {
    return (
      <>
        <DesignedChrome as="header" html={headerData.designHtml} css={headerData.designCss} />
        {/* A designed header has no place for it: the basket floats in the corner. */}
        {showCart && <CartLink floating />}
      </>
    )
  }

  return (
    <HeaderClient
      data={headerData}
      logoSrc={mediaURL(settings.logo)}
      siteTitle={settings.siteTitle}
      showSearch={settings.enableSearch !== false}
      showCart={showCart}
    />
  )
}
