# CLAUDE.md — Zentrade

Guía para Claude (Claude Code, Claude web y la app) al trabajar en este repositorio.

## 📌 Lee primero (contexto vivo)
1. **`CHANGELOG.md`**: qué se hizo, cuándo y por qué (lo más reciente arriba).
2. **`ROADMAP.md`**: estado actual, plan de 90 días, pendientes priorizados y preguntas abiertas.
3. `docs/seo/` (auditorías SEO y GEO) y `docs/marketing/` (calendario de contenido).

### Regla de documentación (obligatoria)
Al terminar una sesión que cambie código, estrategia o contenido:
- Agrega una entrada al principio de **`CHANGELOG.md`** (fecha, qué se hizo, archivos clave, decisiones y pendientes).
- Actualiza **`ROADMAP.md`**: marca lo completado, agrega pendientes nuevos y actualiza la fecha.
- Si cambian las reglas de trabajo o el estado general, actualiza este archivo.

---

## Producto (estado a 2026-11-22)
- SaaS **en producción**: https://www.zen-trader.com. Trading journal para traders de futuros que quieren **pasar evaluaciones de prop firms** (lista pública desde 2026-12-14: **Apex, Topstep, Lucid, Tradeify, MyFundedFutures y FTMO**; Uprofit y Tradoverse ya no se mencionan en marketing).
- **Mercado: EE.UU.** (desde 2026-05-28). **Desde 2026-12-14 el producto es 100 % en inglés**: se eliminaron `/es/*`, los posts en español (301 a su par en inglés) y el hreflang.
- Cobro con **PayPal Subscriptions** (`lib/paypal/`). Hay clientes de pago reales.
- Planes: Free · Starter $9 · Professional $29 · ZenMode $59. La fuente de verdad de features es `components/shared/plan-features.tsx`; el gating está en `lib/lemonsqueezy/get-user-plan.ts` (`getUserPlan`, el nombre es histórico) y en `lib/hooks/usePlan.ts`.
- Features principales: cuentas, trades, calendario, dashboard, trading plan, importación CSV (NinjaTrader, Rithmic, Tradovate), ZenCoach (IA), revenge trading, reporte semanal con IA, Radar de mercado, **Copiloto de Disciplina en vivo** (`/dashboard/live-session`), **reseñas reales** (`/dashboard/review` y el admin), afiliados, email marketing desde el admin y blog (`data/blog/posts/*.json`).
- IA: Gemini 2.5 Flash (`lib/ai/`).

## Reglas obligatorias
- Stack: Next.js 15 (App Router) + TypeScript, Tailwind + shadcn/ui, Recharts, Supabase (Auth + Postgres + RLS), Zod.
- **Nunca uses TypeScript `any`**: usa tipos, interfaces o genéricos.
- **No uses Server Actions para lógica de backend**: usa API Routes en `app/api/...`.
- En páginas, obtén los datos en el servidor (Server Components) y apóyate en RLS.
- Valida el input de las API routes con **Zod**.
- **Seguridad**: RLS estricta; cada usuario solo ve sus datos. Las rutas de admin usan `ADMIN_EMAILS` + `supabaseAdmin`.
- Las rutas `route.ts` solo exportan handlers HTTP y config de Next. Los helpers van en `lib/`.
- **🇺🇸 ENGLISH-FIRST (regla tatuada, 2026-11-22)**: toda la pauta va a EE.UU. Un usuario gringo **nunca** debe ver una palabra en español: UI, errores de la API, toasts, emails, CSVs, PDFs, metadata y JSON-LD. El inglés es el idioma por defecto y la versión que se escribe primero, con copy nativo (no traducido) y pensado para **convertir**.
- **Solo inglés (decisión del fundador, 2026-12-14)**: no se escribe texto nuevo en español en ningún lado (UI, blog, emails, metadata, prompts de IA que ve el usuario). No se crean rutas `/es/*`, hreflang ni selector de idioma. `lib/i18n` queda solo con el bloque `en` (`Locale = 'en'`); `useI18n().t` sigue funcionando, pero no existen `tr()`, `<T>` ni diccionarios `{ es, en }`: escribe el texto en inglés directo. Las keys históricas en español de la BD (p. ej. emociones `disciplinado`, `eufórico`) se mantienen y se traducen con `lib/constants/trade-labels.ts`.
- **Conversión sin mentiras**: todo cambio de UI o copy se piensa para convertir (CTA claro, fricción mínima, beneficio concreto), pero **nunca prometas algo que el código no hace**. Verifica cada feature, integración, precio o plazo antes de escribirlo; lo que no existe va como *Coming soon*. (FTC: publicidad engañosa = multas y chargebacks.)
- **Cobro y reembolsos**: los planes de pago se cobran **desde el día 1**. Desde 2026-12-14, toda cuenta nueva recibe **7 días de ZenMode sin tarjeta** (`lib/trial/`, status `on_trial`) y luego baja a Free; en el copy se dice "7 days of ZenMode" / "Your ZenMode trial", nunca "free trial" de un plan de pago. El cliente puede **solicitar un reembolso por escrito** a support@zen-trader.com **dentro de los 7 días** siguientes a su primer pago y el fundador decide caso por caso. Nunca escribas "free trial", "money-back guarantee" ni "no questions asked". La frase aprobada: *"Not happy? Email us within 7 days of your first payment to request a refund."*
- Desktop-first, pero usable en móvil.
- Migraciones SQL en `supabase/NNN_nombre.sql` (numeración consecutiva; la última es `034_trial_source.sql`). Antes de un merge, confirma con una consulta que la migración está aplicada en producción.
- **Import CSV con tope (2026-12-14)**: Free y Starter importan hasta 30 trades por mes (`lib/plans/import-limits.ts`, única fuente); se hace cumplir en `/api/trades/import` con `consume_import_quota`. Professional y ZenMode sin límite.
- **Afiliados (2026-12-16)**: link `?ref=<slug>`, 30 % por 12 meses, 30 días de ZenMode para el referido y ZenMode gratis para el afiliado activo. Reglas en `lib/affiliates/rules.ts`. No hay descuentos de precio.
- **Acceso a planes**: para saber si una suscripción da acceso usa `ACCESS_STATUSES` + `isLiveSubscription` (`lib/trial/trial-status.ts`). `cancelled` conserva el plan hasta `current_period_end`; para cortarlo ya, usa `expired`. La misma regla está en `enforce_account_limit` (SQL).
- **Auto-sync (2026-12-16, en construcción)**: reglas en `lib/sync/rules.ts` (Free y Starter 14 días y 1 cuenta; Professional 3; ZenMode sin límite). Las ejecuciones crudas (`broker_executions`) no se borran ni se editan. Un trade con `source <> 'manual'` es de solo lectura en sus datos de mercado. El Add-On está en `integrations/ninjatrader/` (lee su `README.md`; no uses `Execution.Position`). `/dashboard/integrations` solo lo ven los admins mientras `ADDON_DOWNLOAD` (`lib/sync/addon.ts`) sea `null`. No lo anuncies antes de publicarlo ahí; al hacerlo, actualiza también `lib/support/agent-prompt.ts`, que hoy dice que no hay sync automático.
- **Soporte automático**: la base de conocimiento del agente está en `lib/support/agent-prompt.ts`. Si cambian precios, planes o políticas, actualízala: responde sola a clientes.
- **Auth con captcha (2026-12-14)**: registro, login y recuperar contraseña pasan `captchaToken` (Cloudflare Turnstile) a Supabase Auth. Todo formulario nuevo que llame a `signUp`, `signInWithPassword`, `signInWithOtp` o `resetPasswordForEmail` debe usar `<TurnstileWidget>` y `captchaTokenField`, o fallará cuando el captcha de Supabase esté activo.
- **Enlaces de email**: van a `/auth/confirm` (botón + POST). Nunca canjees un token con un GET: los escáneres de correo lo queman.
- **Nada de reseñas, ratings ni testimonios inventados** en el sitio ni en el schema (regla de la FTC de 2024 y política de Google). Solo datos reales (`lib/reviews/`).
- Prop firms: no inventes reglas ni estadísticas. Verifícalas y cita la fuente.
- **Marca**: se escribe **"ZenTrade"** en todo texto visible, metadata, schema y `llms.txt` (no "Zentrade"). El dominio (`zen-trader.com`), slugs, keys y nombres de archivo no cambian.
- **Trabajo con `PROYECTO GENERAL/`**: Claude (chat) hace los análisis y deja documentos de tareas ahí; Claude Code implementa en orden, un PR por bloque, y deja un reporte en `PROYECTO GENERAL/REPORTES/`. **Al cerrar cada sesión, actualiza `PROYECTO GENERAL/BITACORA.md`** (qué se hizo, qué falta, qué hace Axel, ideas de mejora): es lo que lee Claude app para el siguiente análisis.

## Preferencias de usuario
- Timezone editable por usuario (default `America/Bogota`).
- Moneda editable por usuario (default `USD`).

## Flujo de trabajo
1. Antes de escribir código de una feature, entrega un **checklist + los archivos a crear o modificar**.
2. Implementa y luego entrega **cómo probarlo localmente + casos de prueba manual**.
3. Valida con `npx tsc --noEmit` y `npm run build`.
   - Nota: en Windows, `@vercel/og` falla al prerenderizar porque la ruta del proyecto tiene espacios. Deja esas rutas dinámicas.
4. No implementes features que no estén en el `ROADMAP.md` sin acordarlo antes.
5. Actualiza `CHANGELOG.md` y `ROADMAP.md` (ver la regla de documentación arriba).

## Tema visual (solo dark mode)
- Desde 2026-12-16 ZenTrade es **solo dark mode** (decisión del fundador). No hay interruptor ni preferencia guardada: no agregues estilos ni opciones de light mode.
- Usa las clases `zen-*` (`bg-zen-surface`, `text-zen-anti-flash`, `zen-caribbean-green`, etc.).
- Las reglas `.light-mode` de `app/globals.css` quedaron sin uso; nada aplica esa clase.
