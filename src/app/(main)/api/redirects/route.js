// app/api/redirects/route.js
import { getRedirects } from '@/lib/sanity.redirects'
import { NextResponse } from 'next/server'
import { isContentUnavailable } from '@/lib/sanityAvailability.mjs'

export const revalidate = 60 // ISR every 60s

export async function GET() {
  try {
    return NextResponse.json(await getRedirects())
  } catch (error) {
    if (!isContentUnavailable(error)) throw error
    return NextResponse.json([], {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '900' },
    })
  }
}
