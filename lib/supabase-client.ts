'use client'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'

// NO usamos singleton — cada llamada verifica las variables en runtime.
// El singleton causaba que si el build corría sin variables (placeholder),
// el cliente quedaba "pegado" con la URL falsa para siempre.
export const createClient = () => {
  return createClientComponentClient()
}
