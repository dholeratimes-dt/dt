import { client } from '@/sanity/lib/client'
import { redirectQuery } from './redirectQuery.mjs'

export async function getRedirects() {
  return client.fetch(
    redirectQuery,
    { site: process.env.SITE_NAME || 'dholera-times', contentSite: 'dholera-times' },
    { useCdn: false, perspective: 'published', next: { revalidate: 60, tags: ['redirect'] } }
  )
}
