# 💰 KeepCash

![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%C2%B7%20RLS-3ecf8e?logo=supabase&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-OCR-4285f4?logo=googlegemini&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-6-119eff?logo=capacitor&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

Asistente financiero personal con **Next.js 14 + Supabase**. Multi-usuario, mobile-first, modo oscuro, espacios compartidos para parejas/familias, presupuestos mensuales y apps nativas para **Android e iOS**.

---

## Funcionalidades

- ✅ Autenticación (login / registro)
- ✅ Dashboard con balance mensual, patrimonio neto y gráficas
- ✅ Ingresos y egresos con categorías
- ✅ Historial de movimientos por mes y tipo
- ✅ Foto de factura → lectura automática con Gemini AI (OCR)
- ✅ Deudas (tarjetas, Addi, Sistecredito, etc.) con calculadora de cuotas, cuota de manejo y abono a capital
- ✅ Metas de ahorro con seguimiento de progreso
- ✅ Cuentas (ahorros, corriente, CDT, efectivo, inversión) con saldos automáticos
- ✅ Presupuestos mensuales por categoría (fijos y variables, con renovación automática)
- ✅ Espacios compartidos para parejas o familias (compartir datos selectivamente)
- ✅ Rol "dependiente" — el admin gestiona las finanzas de un hijo o familiar
- ✅ Modo oscuro / claro / automático (sincronizado entre dispositivos)
- ✅ Widget de pantalla de inicio Android (APK con Capacitor)
- ✅ App nativa iOS (Capacitor) — compilación validada vía CI, pendiente de firma con cuenta Apple Developer
- ✅ CI/CD con GitHub Actions (lint, build, APK, build iOS, análisis de seguridad)
- ✅ RLS completo en Supabase (cada usuario ve solo sus datos)

---

## 🚀 Deploy rápido (4 pasos)

### 1. Supabase — base de datos

1. Crea un proyecto en [supabase.com](https://supabase.com)
2. Ve a **SQL Editor** y pega **todo** el contenido de `supabase/01_setup_completo.sql`
3. Dale **Run** — crea tablas, triggers, funciones, índices y RLS en una sola pasada
4. (Opcional, recomendado) En una consulta nueva, pega y corre `supabase/02_diagnostico.sql`
   para confirmar que todo quedó creado correctamente — útil también si algo falla
   más adelante y quieres saber qué falta

### 2. Variables de entorno

```bash
cp .env.example .env.local
```

Llena los valores con los datos de **Supabase → Settings → API**:

| Variable | Dónde encontrarla |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key (`sb_publishable_...`) |
| `GEMINI_API_KEY` | [aistudio.google.com](https://aistudio.google.com/app/apikey) (opcional — para OCR de facturas) |

### 3. Deploy en Vercel

```bash
# Opción A — desde GitHub (recomendado)
# 1. Sube el repo a GitHub
# 2. Importa en vercel.com → New Project
# 3. Agrega las env vars en el paso de configuración
# 4. Deploy ✅

# Opción B — CLI
npm i -g vercel
vercel
```

### 4. Configura la URL de callback en Supabase

En **Supabase → Authentication → URL Configuration**:
- **Site URL**: `https://tu-app.vercel.app`
- **Redirect URLs**: `https://tu-app.vercel.app/**`

---

## Desarrollo local

```bash
npm install
npm run dev
# Abre http://localhost:3000
```

---

## Estructura del proyecto

```
keepcash/
├── app/
│   ├── auth/page.tsx              ← Login y registro
│   ├── dashboard/
│   │   ├── layout.tsx             ← Layout con nav + auth guard
│   │   ├── page.tsx               ← Dashboard principal
│   │   ├── ingresos/page.tsx
│   │   ├── egresos/page.tsx
│   │   ├── movimientos/page.tsx   ← Historial con filtros de mes/tipo
│   │   ├── deudas/page.tsx
│   │   ├── ahorros/page.tsx
│   │   ├── cuentas/page.tsx
│   │   ├── presupuestos/page.tsx
│   │   └── espacios/
│   │       ├── page.tsx
│   │       └── [id]/
│   │           ├── page.tsx
│   │           └── dependiente/[userId]/page.tsx
│   ├── api/
│   │   └── ocr-factura/route.ts   ← OCR con Gemini AI
│   ├── globals.css
│   └── layout.tsx
├── components/
│   ├── charts/
│   │   ├── ResumenCharts.tsx       ← Historial 6 meses + gastos por categoría
│   │   └── IngresosPorFuenteChart.tsx
│   ├── forms/
│   │   ├── QuickAdd.tsx            ← Botón + flotante con OCR
│   │   ├── DeudaForm.tsx
│   │   ├── MetaForm.tsx
│   │   ├── CuentaForm.tsx
│   │   ├── AporteBtn.tsx
│   │   └── PagarDeudaBtn.tsx       ← Cuota y abono a capital
│   ├── layout/
│   │   ├── MobileNav.tsx           ← Nav inferior fija
│   │   └── TopBar.tsx              ← Topbar con tema y perfil
│   └── ui/
│       ├── DashboardClient.tsx
│       ├── DeudasList.tsx
│       ├── MetasList.tsx
│       ├── CuentasList.tsx
│       ├── PresupuestosClient.tsx
│       ├── EspaciosClient.tsx
│       ├── EspacioDetalleClient.tsx
│       ├── MovimientosClient.tsx
│       ├── IngresosClient.tsx
│       ├── EgresosClient.tsx
│       ├── TransaccionItem.tsx
│       ├── DependienteClient.tsx
│       ├── CompartirToggle.tsx     ← Compartir ítem con un espacio
│       ├── ConfirmDialog.tsx
│       ├── Toast.tsx               ← Sistema de notificaciones
│       └── ThemeProvider.tsx
├── lib/
│   ├── supabase-client.ts
│   ├── supabase-server.ts
│   ├── utils.ts                    ← fmt(), calcCuota(), getRangeMes()...
│   └── useAndroidWidget.ts
├── types/index.ts
├── supabase/
│   ├── 01_setup_completo.sql       ← Correr primero: crea toda la DB
│   └── 02_diagnostico.sql          ← Correr después: verifica que todo quedó OK
├── android/                         ← Proyecto nativo Android (Capacitor)
├── ios/                             ← Proyecto nativo iOS (Capacitor)
├── .github/
│   ├── workflows/                   ← CI, build Android, build iOS, CodeQL
│   └── dependabot.yml
└── capacitor.config.ts             ← Config compartida Android + iOS
```

---

## Apps nativas (Android / iOS)

Ambas plataformas usan **Capacitor**: la app nativa es una cáscara que carga tu deploy de Vercel desde `capacitor.config.ts` → `server.url` (no se empaqueta el HTML/JS dentro del binario, así que actualizar la web en Vercel actualiza la app sin recompilar).

| | Android | iOS |
|---|---|---|
| Carpeta | `android/` | `ios/` |
| Guía de firma y publicación | [`GUIA_APK.md`](./GUIA_APK.md) | [`GUIA_IOS.md`](./GUIA_IOS.md) |
| Build automático (CI) | ✅ APK debug sin firmar | ✅ Build de simulador sin firmar |
| Requiere para publicar | Keystore propio (gratis) | Cuenta Apple Developer (US$99/año) |

Antes de compilar, actualiza la URL de tu Vercel en `capacitor.config.ts`:

```ts
server: {
  url: 'https://TU-APP.vercel.app',
}
```

Ver [`CI_CD.md`](./CI_CD.md) para el detalle de los workflows automáticos de GitHub Actions.

---

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 14 (App Router, Server Components) |
| Base de datos | Supabase (PostgreSQL + Auth + RLS + Storage) |
| Estilos | Tailwind CSS (dark mode clase) |
| Gráficas | Recharts |
| Íconos | Lucide React |
| OCR facturas | Google Gemini 2.0 Flash |
| Deploy | Vercel |
| App nativa | Capacitor 6 (Android + iOS) |
| CI/CD | GitHub Actions (lint, build, APK, build iOS, CodeQL, Dependabot) |
