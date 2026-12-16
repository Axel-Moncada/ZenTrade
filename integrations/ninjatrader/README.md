# ZenTrade Sync para NinjaTrader 8

`ZenTradeSync.cs` es el Add-On completo, en un solo archivo. Lee ejecuciones y posiciones y las envía a `POST /api/sync/executions`. No crea, cambia ni cancela órdenes.

## Cómo funciona
1. Escucha `ExecutionUpdate` en todas las cuentas, menos Playback y Backtest. Solo futuros.
2. Cuando pasan 1,2 s sin ejecuciones nuevas, lee `account.Executions` y la posición real de la cuenta, y calcula hacia atrás la posición después de cada ejecución.
3. Guarda lo nuevo en `queue.json` y lo envía en lotes de 100. Sin internet o con un error del servidor, reintenta con esperas crecientes (máximo 5 min).
4. Al abrir NinjaTrader, al reconectar una cuenta y al guardar un token, vuelve a leer la sesión. El servidor descarta las repetidas.

**No uses `Execution.Position`.** Tras una reconexión, NinjaTrader recupera las ejecuciones en desorden y ese campo queda corrido, incluso en las siguientes en vivo.

**Comisiones:** se envía `Commission + Fee`. NinjaTrader las deja en 0 si la cuenta no tiene una plantilla de comisiones; en ese caso el resultado es bruto, igual que en NinjaTrader.

Archivos del usuario, en `Documents\NinjaTrader 8\ZenTrade\`: `queue.json`, `settings.json` (token cifrado con DPAPI) y `sync.log` (rota a 1 MB).

## Comprobar sin abrir NinjaTrader
```
powershell -ExecutionPolicy Bypass -File integrations\ninjatrader\test\check.ps1
```
Compila contra las DLL instaladas y prueba la cola, los reintentos, los rechazos y el token contra un servidor local.

## Instalar para probar
Hazlo **sin posiciones abiertas**: al compilar, NinjaTrader recarga los scripts.
1. Copia `ZenTradeSync.cs` a `Documents\NinjaTrader 8\bin\Custom\AddOns\`.
2. En NinjaTrader: **New → NinjaScript Editor**, y pulsa **F5**. No debe salir ningún error.
3. En el Control Center: **New → ZenTrade Sync**. Pega el token y pulsa **Test connection**.

## Publicar una versión
1. Sube `ClientVersion` en `ZenTradeSync.cs` y corre `check.ps1`.
2. Con el archivo ya compilado en NinjaTrader: **Tools → Export → NinjaScript Add-On**, marca **Export compiled assembly**, agrega `ZenTradeSync` y exporta.
3. Guarda el zip como `public/downloads/zentrade-sync-nt8-vX.Y.Z.zip`.
4. Calcula el checksum: `Get-FileHash -Algorithm SHA256 <zip>`, y llena `ADDON_DOWNLOAD` en `lib/sync/addon.ts`. Eso abre la página a todos los usuarios.
5. Antes de probar ese zip en el mismo equipo, borra el `.cs` de `AddOns\` y vuelve a compilar. Si quedan los dos, las clases se repiten.

## Prueba de aceptación (Sim101 y una evaluación)
- [ ] Una ejecución llega a `broker_executions` en menos de 5 s.
- [ ] La hora guardada es correcta (`executed_at` en UTC).
- [ ] Sin internet queda en cola ("Queued") y se envía al volver.
- [ ] Reiniciar NinjaTrader no duplica nada.
- [ ] 50 ejecuciones seguidas no congelan la interfaz.
- [ ] El P&L coincide con **Trade Performance**.
- [ ] Al desconectar la cuenta con una posición abierta y reconectar, el trade queda bien.
