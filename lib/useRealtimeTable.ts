/**
 * useRealtimeTable — hook genérico de Supabase Realtime
 *
 * Suscribe a INSERT / UPDATE / DELETE de cualquier tabla para el usuario
 * autenticado y mantiene el estado local sincronizado al instante.
 *
 * Uso:
 *   const [rows, setRows] = useRealtimeTable<Transaccion>('transacciones', initial, {
 *     filter: `user_id=eq.${userId}`,
 *     select: '*, categoria:categorias(*), cuenta:cuentas(nombre)',
 *     orderBy: { column: 'fecha', ascending: false },
 *   })
 */
'use client'
import { useEffect, useState, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase-client'

interface Options<T> {
  /** Filtro Postgres-style para el canal Realtime, ej: "user_id=eq.abc123" */
  filter?: string
  /** Columnas a devolver en el re-fetch tras cada evento (ej: '*, categoria:categorias(*)') */
  select?: string
  /** Ordenamiento del estado local tras cada mutación */
  orderBy?: { column: keyof T; ascending?: boolean }
  /** Si se omite, los eventos del canal no hacen refetch y solo mutan el estado local */
  refetchOnChange?: boolean
}

export function useRealtimeTable<T extends { id: string }>(
  table: string,
  initial: T[],
  options: Options<T> = {}
): [T[], React.Dispatch<React.SetStateAction<T[]>>] {
  const [rows, setRows] = useState<T[]>(initial)
  const supabase = createClient()
  const optRef = useRef(options)
  optRef.current = options

  const sort = useCallback((arr: T[]) => {
    const { orderBy } = optRef.current
    if (!orderBy) return arr
    const col = orderBy.column as string
    const asc = orderBy.ascending !== false
    return [...arr].sort((a: any, b: any) => {
      if (a[col] < b[col]) return asc ? -1 : 1
      if (a[col] > b[col]) return asc ? 1 : -1
      return 0
    })
  }, [])

  useEffect(() => {
    const channelName = `rt-${table}-${Math.random().toString(36).slice(2)}`
    const config: any = { event: '*', schema: 'public', table }
    if (options.filter) config.filter = options.filter

    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', config, async (payload) => {
        const { eventType, new: newRow, old: oldRow } = payload

        if (eventType === 'INSERT') {
          // Si hay select, re-fetch para obtener las relaciones (categoria, cuenta, etc.)
          if (optRef.current.select) {
            const { data } = await supabase
              .from(table)
              .select(optRef.current.select)
              .eq('id', (newRow as any).id)
              .single()
            if (data) {
              const row = data as unknown as T
              setRows(prev => sort([row, ...prev.filter(r => r.id !== (row as any).id)]))
            }
          } else {
            const row = newRow as unknown as T
            setRows(prev => sort([row, ...prev.filter(r => r.id !== (row as any).id)]))
          }
        }

        if (eventType === 'UPDATE') {
          if (optRef.current.select) {
            const { data } = await supabase
              .from(table)
              .select(optRef.current.select)
              .eq('id', (newRow as any).id)
              .single()
            if (data) {
              const row = data as unknown as T
              setRows(prev => sort(prev.map(r => r.id === (row as any).id ? row : r)))
            }
          } else {
            const row = newRow as unknown as T
            setRows(prev => sort(prev.map(r => r.id === (row as any).id ? row : r)))
          }
        }

        if (eventType === 'DELETE') {
          setRows(prev => prev.filter(r => r.id !== (oldRow as any).id))
        }
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table])

  return [rows, setRows]
}
