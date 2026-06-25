import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase-server'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

    let body: any
    try {
      body = await req.json()
    } catch {
      return NextResponse.json({ error: 'La imagen enviada no es válida o es demasiado grande' }, { status: 400 })
    }

    const { imageBase64, mediaType } = body
    if (!imageBase64) return NextResponse.json({ error: 'Falta la imagen' }, { status: 400 })

    // Límite de seguridad explícito (~4MB en base64). El cliente ya comprime
    // la imagen antes de enviarla, pero esto evita que una imagen sin
    // comprimir (p.ej. de una versión vieja de la app) tumbe la función con
    // un error de runtime poco claro.
    const approxBytes = (imageBase64.length * 3) / 4
    if (approxBytes > 4 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'La imagen es demasiado grande. Intenta tomar la foto de nuevo.' },
        { status: 413 }
      )
    }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return NextResponse.json(
        { error: 'El reconocimiento de facturas no está configurado. Falta GEMINI_API_KEY en las variables de entorno.' },
        { status: 500 }
      )
    }

    let response: Response
    try {
      response = await fetch(
        // NOTA (fix): gemini-2.0-flash fue descontinuado por Google el 1 de junio
        // de 2026 (las llamadas devuelven error/404). Se migra a gemini-2.5-flash,
        // el reemplazo directo recomendado por Google para esta familia de modelos.
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                {
                  inline_data: {
                    mime_type: mediaType || 'image/jpeg',
                    data: imageBase64,
                  }
                },
                {
                  text: `Analiza esta factura o recibo de compra y extrae la información en JSON puro, sin texto adicional, sin markdown, sin backticks. Formato exacto:
{
  "concepto": "nombre del comercio o descripción breve",
  "monto": numero_total_pagado_sin_simbolos,
  "fecha": "YYYY-MM-DD o null si no es legible",
  "categoria_sugerida": "una de: Alimentación, Transporte, Salud, Entretenimiento, Servicios públicos, Arriendo pagado, Ropa, Educación, Restaurantes, Suscripciones, Otros gastos",
  "confianza": "alta, media, o baja"
}
Si no puedes leer la imagen o no es una factura/recibo, responde con {"error": "descripción breve del problema"}.`
                }
              ]
            }],
            generationConfig: { temperature: 0.1, maxOutputTokens: 500 }
          })
        }
      )
    } catch (networkErr) {
      console.error('Error de red llamando a Gemini API:', networkErr)
      return NextResponse.json({ error: 'No se pudo conectar con el servicio de reconocimiento. Intenta de nuevo.' }, { status: 502 })
    }

    if (!response.ok) {
      const err = await response.text()
      console.error('Error Gemini API:', response.status, err)
      const status = response.status === 429 ? 429 : 500
      return NextResponse.json(
        { error: status === 429 ? 'Demasiadas solicitudes, espera un momento e intenta de nuevo' : 'No se pudo procesar la imagen' },
        { status }
      )
    }

    const geminiData = await response.json()
    const text = geminiData.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) return NextResponse.json({ error: 'Respuesta inesperada del modelo' }, { status: 500 })

    let parsed
    try {
      parsed = JSON.parse(text.replace(/```json|```/g, '').trim())
    } catch {
      return NextResponse.json({ error: 'No se pudo interpretar la factura' }, { status: 500 })
    }

    if (parsed.error) return NextResponse.json({ error: parsed.error }, { status: 422 })
    return NextResponse.json(parsed)

  } catch (err: any) {
    console.error('Error en /api/ocr-factura:', err)
    return NextResponse.json({ error: 'Error procesando la solicitud' }, { status: 500 })
  }
}
