import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { updateTradeSchema } from '@/lib/validations/trade.schema';
import { splitSyncedUpdate } from '@/lib/sync/rules';
import { ZodError } from 'zod';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const supabase = await createClient();

    // Verificar autenticación
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const params = await context.params;
    const tradeId = params.id;

    // Obtener el trade con JOIN al instrumento
    const { data: trade, error } = await supabase
      .from('trades')
      .select(`
        *,
        instrument:instrument_specs(symbol, name, tick_size, tick_value)
      `)
      .eq('id', tradeId)
      .eq('user_id', user.id)
      .single();

    if (error || !trade) {
      return NextResponse.json(
        { error: 'Trade not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ trade });
  } catch (error) {
    console.error('Unexpected error in GET /api/trades/[id]:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const supabase = await createClient();

    // Verificar autenticación
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const params = await context.params;
    const tradeId = params.id;

    // Parsear y validar el body
    let body = await request.json();

    // Trades sincronizados: los datos de la plataforma no se editan; notas, emociones y capturas sí
    const { data: current, error: readError } = await supabase
      .from('trades')
      .select('source, instrument_id, trade_date, contracts, side, result, entry_time, exit_time')
      .eq('id', tradeId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (readError) {
      console.error('Error reading trade:', readError.message);
      return NextResponse.json({ error: 'Could not update the trade' }, { status: 500 });
    }
    if (!current) {
      return NextResponse.json({ error: 'Trade not found' }, { status: 404 });
    }
    if (current.source !== 'manual') {
      const { changed, editable } = splitSyncedUpdate(current, body);
      if (changed.length > 0) {
        return NextResponse.json(
          {
            error: "This trade was imported from your platform, so its size, result, date and times can't be edited.",
            code: 'SYNCED_TRADE_READ_ONLY',
            fields: changed,
          },
          { status: 403 }
        );
      }
      body = editable;
    }
    const validatedData = updateTradeSchema.parse(body);

    // Actualizar el trade (el trigger recalculará PNL si cambió algo relevante)
    const { data: trade, error: updateError } = await supabase
      .from('trades')
      .update(validatedData)
      .eq('id', tradeId)
      .eq('user_id', user.id)
      .select(`
        *,
        instrument:instrument_specs(symbol, name, tick_size, tick_value)
      `)
      .single();

    if (updateError || !trade) {
      console.error('Error updating trade:', JSON.stringify(updateError));
      return NextResponse.json(
        { error: 'Could not update the trade', detail: updateError?.message ?? null },
        { status: 500 }
      );
    }

    return NextResponse.json({ trade });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: 'Invalid data', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Unexpected error in PATCH /api/trades/[id]:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const supabase = await createClient();

    // Verificar autenticación
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const params = await context.params;
    const tradeId = params.id;

    // Eliminar el trade. Si vino de la plataforma, sus ejecuciones se conservan marcadas como usadas:
    // el trade no reaparece en la siguiente sincronización.
    const { error: deleteError } = await supabase
      .from('trades')
      .delete()
      .eq('id', tradeId)
      .eq('user_id', user.id);

    if (deleteError) {
      console.error('Error deleting trade:', deleteError);
      return NextResponse.json(
        { error: 'Could not delete the trade' },
        { status: 500 }
      );
    }

    return NextResponse.json({ message: 'Trade deleted' });
  } catch (error) {
    console.error('Unexpected error in DELETE /api/trades/[id]:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
