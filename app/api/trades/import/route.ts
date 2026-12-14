import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getUserPlan } from '@/lib/lemonsqueezy/get-user-plan'
import { importLimitReachedMessage } from '@/lib/plans/import-limits'
import { consumeImportQuota, getImportQuota, releaseImportQuota } from '@/lib/plans/import-quota'

const MAX_TRADES_PER_IMPORT = 50

// Función para convertir diferentes formatos de fecha a YYYY-MM-DD
function parseDate(dateStr: string): string {
  // Si ya está en formato YYYY-MM-DD, retornarlo
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split('-')
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  }

  // Formato DD/MM/YYYY o D/M/YYYY
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateStr)) {
    const [day, month, year] = dateStr.split('/')
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  }

  // Formato DD-MM-YYYY o D-M-YYYY
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(dateStr)) {
    const [day, month, year] = dateStr.split('-')
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  }

  // Si no coincide con ningún formato, intentar parsear como fecha
  const date = new Date(dateStr)
  if (!isNaN(date.getTime())) {
    return date.toISOString().split('T')[0]
  }

  // Si todo falla, retornar el original
  return dateStr
}

export async function POST(request: NextRequest) {
  try {
    console.log('[Import API] Iniciando importación...')
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      console.log('[Import API] Error de autenticación')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // T3.3a: Free y Starter importan hasta N trades por mes (lib/plans/import-limits.ts);
    // Professional y ZenMode sin límite. Se valida aquí, no solo en la UI.
    const plan = await getUserPlan(supabase, user.id)
    const quota = await getImportQuota(user.id, plan.planKey)
    if (quota.limit !== null && quota.remaining === 0) {
      return NextResponse.json(
        { error: importLimitReachedMessage(quota.limit, plan.planKey), code: 'IMPORT_LIMIT_REACHED', quota },
        { status: 403 }
      )
    }

    const { account_id, trades } = await request.json()
    console.log(`[Import API] Recibidos ${trades?.length} trades para cuenta ${account_id}`)

    if (!account_id || !Array.isArray(trades)) {
      console.log('[Import API] Datos inválidos')
      return NextResponse.json({ error: 'Invalid data' }, { status: 400 })
    }

    if (trades.length === 0) {
      return NextResponse.json({ error: 'No trades to import' }, { status: 400 })
    }

    if (trades.length > MAX_TRADES_PER_IMPORT) {
      return NextResponse.json({ 
        error: `Maximum ${MAX_TRADES_PER_IMPORT} trades per import` 
      }, { status: 400 })
    }

    // Verificar que la cuenta pertenece al usuario
    console.log('[Import API] Verificando cuenta...')
    const { data: account, error: accountError } = await supabase
      .from('accounts')
      .select('id')
      .eq('id', account_id)
      .eq('user_id', user.id)
      .single()

    if (accountError || !account) {
      console.log('[Import API] Cuenta no encontrada:', accountError)
      return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    }

    // Obtener o crear instrumentos
    console.log('[Import API] Procesando instrumentos...')
    const symbols = [...new Set(trades.map((t: Record<string, unknown>) => t.instrument_symbol as string))]
    // Los símbolos se guardan en una tabla compartida: solo formatos de contrato razonables
    const invalidSymbol = symbols.find((s) => typeof s !== 'string' || !/^[A-Za-z0-9._ -]{1,20}$/.test(s))
    if (invalidSymbol !== undefined) {
      return NextResponse.json({ error: `Invalid instrument symbol: ${String(invalidSymbol).slice(0, 30)}` }, { status: 400 })
    }
    console.log('[Import API] Símbolos únicos:', symbols)
    
    const { data: existingInstruments } = await supabase
      .from('instrument_specs')
      .select('id, symbol, name, tick_size, tick_value, category')
      .in('symbol', symbols)

    console.log('[Import API] Instrumentos existentes:', existingInstruments?.length || 0)

    const existingSymbols = new Set(existingInstruments?.map(i => i.symbol) || [])
    const instrumentsMap = new Map(existingInstruments?.map(i => [i.symbol, i.id]) || [])

    // Crear instrumentos faltantes (con valores por defecto)
    const newInstruments = symbols
      .filter(symbol => !existingSymbols.has(symbol))
      .map(symbol => ({ 
        symbol, 
        name: symbol,
        tick_size: 0.25,
        tick_value: 0.50,
        category: 'custom'
      }))

    if (newInstruments.length > 0) {
      console.log('[Import API] Creando instrumentos nuevos:', newInstruments.length)
      // instrument_specs es compartida y de solo lectura para los usuarios (migración 027):
      // los símbolos nuevos del CSV se crean con service role, después de validar auth y plan.
      const { data: createdInstruments, error: createError } = await supabaseAdmin
        .from('instrument_specs')
        .insert(newInstruments)
        .select()

      if (createError) {
        console.log('[Import API] Error creando instrumentos:', createError)
        return NextResponse.json({ error: createError.message }, { status: 500 })
      }

      console.log('[Import API] Instrumentos creados:', createdInstruments?.length || 0)
      createdInstruments?.forEach(inst => {
        instrumentsMap.set(inst.symbol, inst.id)
      })
    }

    // Preparar trades para insertar
    console.log('[Import API] Preparando trades para insertar...')
    const tradesToInsert = trades.map((trade: Record<string, unknown>) => {
      // Convertir formato de fecha
      const tradeDate = parseDate(String(trade.trade_date ?? ''))
      
      // Procesar emociones: convertir string separado por comas a array
      let emotions = null
      if (trade.emotions && typeof trade.emotions === 'string') {
        emotions = trade.emotions.split(',').map((e: string) => e.trim()).filter(Boolean)
      } else if (Array.isArray(trade.emotions)) {
        emotions = trade.emotions
      }

      const contracts = typeof trade.contracts === 'number' ? trade.contracts : parseInt(String(trade.contracts ?? ''))
      const result = typeof trade.result === 'number' ? trade.result : parseFloat(String(trade.result ?? ''))
      
      // Validar que result y contracts sean números válidos
      if (isNaN(contracts) || isNaN(result)) {
        return null
      }
      
      return {
        user_id: user.id,
        account_id,
        instrument_id: instrumentsMap.get(trade.instrument_symbol as string),
        trade_date: tradeDate,
        side: trade.side as string,
        contracts,
        result,
        exit_reason: trade.exit_reason || null,
        followed_plan: trade.followed_plan === true || (typeof trade.followed_plan === 'string' && ['si', 'sí', 'yes', 'y', 'true'].includes(trade.followed_plan.trim().toLowerCase())),
        emotions,
        notes: trade.notes || null,
      }
    }).filter(trade => trade !== null)

    if (tradesToInsert.length === 0) {
      console.log('[Import API] No hay trades válidos para importar')
      return NextResponse.json({ error: 'No valid trades to import. Make sure the result and contracts columns are not empty.' }, { status: 400 })
    }

    // Reservar cupo (atómico) antes de insertar: si el archivo se pasa del tope,
    // se importan los primeros hasta completar el cupo y el resto se informa.
    let toInsert = tradesToInsert
    let reserved = 0
    if (quota.limit !== null) {
      reserved = await consumeImportQuota(user.id, quota.month, tradesToInsert.length, quota.limit)
      if (reserved === 0) {
        return NextResponse.json(
          { error: importLimitReachedMessage(quota.limit, plan.planKey), code: 'IMPORT_LIMIT_REACHED' },
          { status: 403 }
        )
      }
      toInsert = tradesToInsert.slice(0, reserved)
    }
    const skipped = tradesToInsert.length - toInsert.length

    // Insertar trades
    console.log('[Import API] Insertando', toInsert.length, 'trades...')
    const { data: insertedTrades, error: insertError } = await supabase
      .from('trades')
      .insert(toInsert)
      .select()

    if (insertError) {
      console.log('[Import API] Error insertando trades:', insertError)
      if (quota.limit !== null) await releaseImportQuota(user.id, quota.month, reserved)
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    console.log('[Import API] Trades insertados exitosamente:', insertedTrades.length)
    const remaining = quota.limit !== null ? Math.max(quota.limit - quota.used - reserved, 0) : null
    return NextResponse.json({
      success: true,
      imported: insertedTrades.length,
      trades: insertedTrades,
      skipped,
      limit: quota.limit,
      remaining,
      ...(skipped > 0 && quota.limit !== null
        ? { limitMessage: importLimitReachedMessage(quota.limit, plan.planKey), code: 'IMPORT_LIMIT_REACHED' }
        : {}),
    })
  } catch (error) {
    console.error('Error importing trades:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
