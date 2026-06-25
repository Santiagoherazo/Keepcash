import { createServerComponentClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'

export const createServerClient = () => {
  // Durante el build las variables pueden no estar disponibles.
  // El cliente con placeholder falla graciosamente en runtime,
  // sin romper el build de Next.js.
  return createServerComponentClient({ cookies })
}
