'use client'
import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase-client'
import { Plus, X, Camera, Loader2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import type { Categoria, Cuenta, Transaccion } from '@/types'

interface Props {
  onSaved?: (tx: Transaccion) => void
  defaultTipo?: 'ingreso' | 'egreso'
}

const emptyForm = {
  concepto: '', monto: '', catId: '', cuentaId: '',
  fecha: new Date().toISOString().split('T')[0], notas: '',
}

export default function QuickAdd({ onSaved, defaultTipo = 'egreso' }: Props) {
  const [open, setOpen] = useState(false)
  const [tipo, setTipo] = useState<'ingreso' | 'egreso'>(defaultTipo)
  const [form, setForm] = useState(emptyForm)
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [loading, setLoading] = useState(false)
  const [scanning, setScanning] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()
  const { showToast } = useToast()

  useEffect(() => {
    if (!open) return
    supabase.from('categorias').select('*').eq('tipo', tipo).order('nombre').then(({ data }) => setCategorias(data || []))
    supabase.from('cuentas').select('*').eq('activa', true).order('nombre').then(({ data }) => {
      setCuentas(data || [])
      setForm(f => f.cuentaId ? f : { ...f, cuentaId: data && data.length > 0 ? data[0].id : '' })
    })
  }, [open, tipo, supabase])

  function resetAndClose() {
    setForm(emptyForm)
    setOpen(false)
  }

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    setScanning(true)
    try {
      const { base64, mediaType } = await prepareImageForOcr(file)
      const res = await fetch('/api/ocr-factura', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mediaType }),
      })

      let data: any = null
      try {
        data = await res.json()
      } catch {
        // La respuesta no es JSON (p.ej. error 413 "Payload too large" de Vercel,
        // o un timeout de la función). Mostramos un mensaje útil en vez de
        // fallar en silencio con "Unexpected end of JSON input".
        showToast('error', res.status === 413
          ? 'La foto es muy grande, intenta de nuevo (se reduce automáticamente)'
          : `No se pudo leer la factura (error ${res.status})`)
        return
      }

      if (!res.ok || data?.error) {
        showToast('error', data?.error || 'No se pudo leer la factura')
        return
      }
      setTipo('egreso')
      setForm(f => ({
        ...f,
        concepto: data.concepto || f.concepto,
        monto: data.monto ? String(data.monto) : f.monto,
        fecha: data.fecha || f.fecha,
      }))
      if (data.categoria_sugerida) {
        const { data: cats } = await supabase.from('categorias').select('*').eq('tipo', 'egreso')
        const match = cats?.find(c => c.nombre.toLowerCase() === data.categoria_sugerida.toLowerCase())
        if (match) setForm(f => ({ ...f, catId: match.id }))
      }
      showToast('success', 'Factura leída — revisa los datos antes de guardar')
    } catch (err) {
      console.error('Error al procesar la imagen:', err)
      showToast('error', 'Error al procesar la imagen')
    } finally {
      setScanning(false)
    }
  }

  // Las fotos de cámara de un celular suelen pesar 3-10 MB. Convertidas a
  // base64 (que crece ~33%) eso puede superar el límite de tamaño de body
  // que acepta la función serverless en Vercel (4.5 MB por defecto), y la
  // petición fallaba con 413 antes de llegar siquiera al código del OCR —
  // por eso "se quedaba pegado" o mostraba un error genérico. Gemini tampoco
  // necesita resolución completa para leer una factura, así que la
  // redimensionamos a un máximo de 1600px de lado y la comprimimos a JPEG.
  function prepareImageForOcr(file: File): Promise<{ base64: string; mediaType: string }> {
    return new Promise((resolve, reject) => {
      const img = new Image()
      const objectUrl = URL.createObjectURL(file)

      img.onload = () => {
        URL.revokeObjectURL(objectUrl)

        const MAX_SIDE = 1600
        let { width, height } = img
        if (width > MAX_SIDE || height > MAX_SIDE) {
          if (width > height) {
            height = Math.round((height * MAX_SIDE) / width)
            width = MAX_SIDE
          } else {
            width = Math.round((width * MAX_SIDE) / height)
            height = MAX_SIDE
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('No se pudo preparar la imagen'))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)

        // JPEG calidad 0.7 es suficiente para que el modelo lea texto impreso
        // y mantiene el archivo bien por debajo del límite de 4.5 MB.
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7)
        resolve({ base64: dataUrl.split(',')[1], mediaType: 'image/jpeg' })
      }

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        reject(new Error('No se pudo leer el archivo de imagen'))
      }

      img.src = objectUrl
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.concepto.trim() || !form.monto) {
      showToast('error', 'Completa concepto y monto')
      return
    }
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      showToast('error', 'Sesión expirada, vuelve a iniciar sesión')
      return
    }
    const { data, error } = await supabase.from('transacciones').insert({
      user_id: user.id, tipo, concepto: form.concepto.trim(), monto: parseFloat(form.monto),
      categoria_id: form.catId || null, cuenta_id: form.cuentaId || null,
      fecha: form.fecha, notas: form.notas || null
    }).select('*, categoria:categorias(*), cuenta:cuentas(nombre)').single()

    setLoading(false)
    if (error) {
      showToast('error', 'No se pudo guardar: ' + error.message)
      return
    }
    showToast('success', tipo === 'ingreso' ? 'Ingreso registrado' : 'Egreso registrado')
    if (onSaved && data) onSaved(data as Transaccion)
    resetAndClose()
  }

  return (
    <>
      <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoSelected} />

      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 z-30 w-14 h-14 bg-blue-600 text-white rounded-2xl shadow-lg flex items-center justify-center hover:bg-blue-700 active:scale-95 transition-all"
        aria-label="Agregar movimiento"
      >
        <Plus size={24} />
      </button>

      {open && (
        <div className="modal-overlay" onClick={resetAndClose}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Nuevo movimiento</h2>
              <button onClick={resetAndClose} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700">
                <X size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={scanning}
              className="flex items-center justify-center gap-2 w-full py-3 mb-4 rounded-xl border-2 border-dashed border-blue-300 dark:border-blue-800 text-blue-600 dark:text-blue-400 text-sm font-medium hover:bg-blue-50 dark:hover:bg-blue-950 transition-colors disabled:opacity-60"
            >
              {scanning ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}
              {scanning ? 'Leyendo factura...' : 'Tomar foto de la factura'}
            </button>

            <div className="flex gap-2 mb-5">
              {(['egreso', 'ingreso'] as const).map(t => (
                <button key={t} type="button" onClick={() => { setTipo(t); setForm(f => ({ ...f, catId: '' })) }}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${tipo === t ? (t === 'ingreso' ? 'bg-green-600 text-white' : 'bg-red-600 text-white') : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'}`}>
                  {t === 'ingreso' ? 'Ingreso' : 'Egreso'}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="flex flex-col gap-4">
              <div>
                <label className="label">Concepto *</label>
                <input className="input" placeholder="¿En qué?" value={form.concepto} onChange={e => setForm(f => ({ ...f, concepto: e.target.value }))} required />
              </div>
              <div>
                <label className="label">Monto *</label>
                <input className="input text-xl font-semibold" type="number" placeholder="0" value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Categoría</label>
                  <select className="input" value={form.catId} onChange={e => setForm(f => ({ ...f, catId: e.target.value }))}>
                    <option value="">Sin categoría</option>
                    {categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Cuenta</label>
                  <select className="input" value={form.cuentaId} onChange={e => setForm(f => ({ ...f, cuentaId: e.target.value }))}>
                    <option value="">Sin cuenta</option>
                    {cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Fecha</label>
                <input className="input" type="date" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} />
              </div>
              <div>
                <label className="label">Notas</label>
                <textarea className="input resize-none" rows={2} placeholder="Opcional..." value={form.notas} onChange={e => setForm(f => ({ ...f, notas: e.target.value }))} />
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Guardando...' : 'Guardar'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
