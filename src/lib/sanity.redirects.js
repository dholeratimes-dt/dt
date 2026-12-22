import { client } from '@/sanity/lib/publicClient'
import { redirectQuery } from './redirectQuery.mjs'

export async function getRedirects() {
  return client.fetch(
    redirectQuery,
    { site: process.env.SITE_NAME || 'dholera-times', contentSite: 'dholera-times' },
    { next: { revalidate: 3600, tags: ['redirect'] } }
  )
}
