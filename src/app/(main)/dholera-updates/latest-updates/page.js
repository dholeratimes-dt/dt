import React from 'react'
import New from './New'

export const revalidate = 3600;

export default function page() {
  return (
    <div>
      <New/>
    </div>
  )
}
