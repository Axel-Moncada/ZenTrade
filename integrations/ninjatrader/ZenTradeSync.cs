// ZenTrade Sync for NinjaTrader 8. Sends your futures executions to your ZenTrade journal.
// It only reads executions and positions: it never places, changes or cancels orders.
// Guía de compilación (interna): integrations/ninjatrader/README.md
#region Using declarations
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;
using NinjaTrader.Cbi;
using NinjaTrader.Gui;
using NinjaTrader.Gui.Tools;
using NinjaTrader.NinjaScript.AddOns.ZenTradeSyncInternal;
#endregion

namespace NinjaTrader.NinjaScript.AddOns
{
    public class ZenTradeSync : AddOnBase
    {
        private NTMenuItem newMenu;
        private NTMenuItem menuItem;
        private SyncEngine engine;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "ZenTradeSync";
                Description = "Sends your futures executions to your ZenTrade journal.";
            }
            else if (State == State.Terminated && engine != null)
            {
                // NinjaTrader también termina las copias que crea para sus listas: esas no tienen engine
                engine.Stop();
                engine = null;
            }
        }

        protected override void OnWindowCreated(Window window)
        {
            ControlCenter controlCenter = window as ControlCenter;
            if (controlCenter == null)
                return;

            if (engine == null)
            {
                engine = new SyncEngine(new SyncClient(Path.Combine(NinjaTrader.Core.Globals.UserDataDir, "ZenTrade")));
                engine.Start();
            }

            newMenu = controlCenter.FindFirst("ControlCenterMenuItemNew") as NTMenuItem;
            if (newMenu == null || menuItem != null)
                return;
            menuItem = new NTMenuItem
            {
                Header = "ZenTrade Sync",
                Style = Application.Current.TryFindResource("MainMenuItem") as Style
            };
            menuItem.Click += OnMenuClick;
            newMenu.Items.Add(menuItem);
        }

        protected override void OnWindowDestroyed(Window window)
        {
            if (menuItem == null || !(window is ControlCenter))
                return;
            menuItem.Click -= OnMenuClick;
            if (newMenu != null && newMenu.Items.Contains(menuItem))
                newMenu.Items.Remove(menuItem);
            menuItem = null;
        }

        private void OnMenuClick(object sender, RoutedEventArgs e)
        {
            SyncEngine current = engine;
            if (current != null)
                NinjaTrader.Core.Globals.RandomDispatcher.BeginInvoke(new Action(() => new SyncWindow(current).Show()));
        }
    }
}

namespace NinjaTrader.NinjaScript.AddOns.ZenTradeSyncInternal
{
    /// <summary>Una ejecución tal como la espera POST /api/sync/executions (lib/sync/payload.ts).</summary>
    public class SyncExecution
    {
        public string executionId { get; set; }
        public string orderId { get; set; }
        public string account { get; set; }
        public string connection { get; set; }
        public bool isSim { get; set; }
        public string instrument { get; set; }
        public string side { get; set; }
        public int quantity { get; set; }
        public double price { get; set; }
        public double commission { get; set; }
        public double pointValue { get; set; }
        public double tickSize { get; set; }
        public int? positionAfter { get; set; }
        public string executedAt { get; set; }

        public string Key()
        {
            return account + "|" + executionId;
        }
    }

    public class SyncState
    {
        public SyncState()
        {
            queue = new List<SyncExecution>();
            seen = new List<string>();
        }

        public List<SyncExecution> queue { get; set; }
        /// <summary>Ya encoladas o enviadas. Es solo un ahorro: el servidor también descarta las repetidas.</summary>
        public List<string> seen { get; set; }
        public string lastSentUtc { get; set; }
    }

    public class PingResult
    {
        public bool Ok;
        public string Message;
    }

    /// <summary>Cola en disco, envío, token y log. No depende de NinjaTrader.</summary>
    public class SyncClient
    {
        public const string ClientVersion = "1.0.0";
        private const int MaxBatch = 100;
        private const int MaxSeen = 5000;
        private const int MaxBackoffSeconds = 300;
        private const long MaxLogBytes = 1024 * 1024;

        public static string BaseUrl = "https://www.zen-trader.com";
        private static readonly HttpClient Http = CreateHttp();

        private readonly object gate = new object();
        private readonly object logGate = new object();
        private readonly string folder;
        private readonly Random random = new Random();
        private SyncState state = new SyncState();
        private HashSet<string> seen = new HashSet<string>();
        private string token;
        private int failures;
        private int batchLimit = MaxBatch;
        private DateTime nextAttemptUtc = DateTime.MinValue;
        private SyncExecution lastSent;
        private DateTime? recheckAtUtc;
        private string problem;

        /// <summary>Solo errores, para la ventana Output de NinjaTrader.</summary>
        public Action<string> OnError;

        public SyncClient(string folder)
        {
            this.folder = folder;
            Directory.CreateDirectory(folder);
            LoadState();
            token = LoadToken();
        }

        private static HttpClient CreateHttp()
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            // Sin redirecciones: el token solo viaja a BaseUrl
            return new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
            {
                Timeout = TimeSpan.FromSeconds(20)
            };
        }

        private string StatePath { get { return Path.Combine(folder, "queue.json"); } }
        private string SettingsPath { get { return Path.Combine(folder, "settings.json"); } }
        private string LogPath { get { return Path.Combine(folder, "sync.log"); } }

        public bool HasToken { get { lock (gate) return token != null; } }
        public int Queued { get { lock (gate) return state.queue.Count; } }
        public string LastSentUtc { get { lock (gate) return state.lastSentUtc; } }
        public string Problem { get { lock (gate) return problem; } }

        private static JavaScriptSerializer Json()
        {
            return new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
        }

        // ── Cola ────────────────────────────────────────────────────────────

        public bool IsSeen(string key)
        {
            lock (gate) return seen.Contains(key);
        }

        public int Enqueue(IEnumerable<SyncExecution> executions)
        {
            lock (gate)
            {
                int added = 0;
                foreach (SyncExecution e in executions)
                {
                    if (!seen.Add(e.Key()))
                        continue;
                    state.seen.Add(e.Key());
                    state.queue.Add(e);
                    added++;
                }
                if (added == 0)
                    return 0;
                if (state.seen.Count > MaxSeen)
                {
                    state.seen.RemoveRange(0, state.seen.Count - MaxSeen);
                    seen = new HashSet<string>(state.seen);
                }
                SaveState();
                return added;
            }
        }

        private void LoadState()
        {
            if (!File.Exists(StatePath))
                return;
            try
            {
                SyncState loaded = Json().Deserialize<SyncState>(File.ReadAllText(StatePath, Encoding.UTF8));
                if (loaded == null || loaded.queue == null || loaded.seen == null)
                    throw new InvalidDataException("empty file");
                state = loaded;
                seen = new HashSet<string>(loaded.seen);
            }
            catch (Exception ex)
            {
                // Se aparta y se empieza de cero: las ejecuciones de la sesión se vuelven a leer de NinjaTrader
                Log("queue.json could not be read and was set aside: " + ex.Message, true);
                try
                {
                    File.Copy(StatePath, StatePath + ".bad", true);
                    File.Delete(StatePath);
                }
                catch (Exception) { }
            }
        }

        private void SaveState()
        {
            try
            {
                WriteAtomic(StatePath, Json().Serialize(state));
            }
            catch (Exception ex)
            {
                Log("queue.json could not be saved: " + ex.Message, true);
            }
        }

        private static void WriteAtomic(string path, string content)
        {
            string temp = path + ".tmp";
            File.WriteAllText(temp, content, new UTF8Encoding(false));
            if (File.Exists(path))
                File.Replace(temp, path, null);
            else
                File.Move(temp, path);
        }

        // ── Envío ───────────────────────────────────────────────────────────

        /// <summary>Envía un lote si toca. Se llama desde el hilo del Add-On, nunca desde la interfaz.</summary>
        public void Pump()
        {
            List<SyncExecution> batch;
            string bearer;
            bool recheck = false;
            lock (gate)
            {
                if (token == null || DateTime.UtcNow < nextAttemptUtc)
                    return;
                bearer = token;
                batch = state.queue.Take(batchLimit).ToList();
                if (batch.Count == 0)
                {
                    if (recheckAtUtc == null || DateTime.UtcNow < recheckAtUtc.Value || lastSent == null)
                        return;
                    // El servidor esperaba una ejecución que faltaba: repetir la última hace que lo revise otra vez
                    recheck = true;
                    batch.Add(lastSent);
                }
                recheckAtUtc = null;
            }

            int status;
            string body;
            try
            {
                string json = Json().Serialize(new Dictionary<string, object>
                {
                    { "source", "ninjatrader" },
                    { "clientVersion", ClientVersion },
                    { "executions", batch }
                });
                using (HttpRequestMessage request = NewRequest(HttpMethod.Post, "/api/sync/executions", bearer))
                {
                    request.Content = new StringContent(json, Encoding.UTF8, "application/json");
                    using (HttpResponseMessage response = Http.SendAsync(request).GetAwaiter().GetResult())
                    {
                        status = (int)response.StatusCode;
                        body = response.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                    }
                }
            }
            catch (Exception ex)
            {
                Backoff("No connection to ZenTrade. Executions are queued and will be sent automatically.", Root(ex));
                return;
            }

            lock (gate)
            {
                if (bearer != token)
                    return; // el usuario cambió el token durante el envío: se reintenta con el nuevo
            }
            if (status == 200)
                OnSent(batch, body, recheck);
            else if (status == 401)
                Backoff("ZenTrade rejected the sync token. Create a new one in ZenTrade and paste it here.", "HTTP 401", MaxBackoffSeconds);
            else if (status == 422 || status == 413)
                OnRejected(batch, body, status, recheck);
            else
                Backoff("ZenTrade is not available right now. Executions are queued and will be sent automatically.", "HTTP " + status);
        }

        private static HttpRequestMessage NewRequest(HttpMethod method, string path, string bearer)
        {
            HttpRequestMessage request = new HttpRequestMessage(method, BaseUrl + path);
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
            request.Headers.UserAgent.ParseAdd("ZenTradeSync/" + ClientVersion);
            return request;
        }

        private void OnSent(List<SyncExecution> batch, string body, bool recheck)
        {
            Dictionary<string, object> result = Parse(body);
            lock (gate)
            {
                Remove(batch);
                lastSent = batch[batch.Count - 1];
                failures = 0;
                batchLimit = MaxBatch;
                nextAttemptUtc = DateTime.MinValue;
                problem = null;
                object seconds;
                if (!recheck && result.TryGetValue("recheckInSeconds", out seconds) && seconds != null)
                    recheckAtUtc = DateTime.UtcNow.AddSeconds(Convert.ToDouble(seconds, CultureInfo.InvariantCulture));
                if (!recheck)
                {
                    state.lastSentUtc = DateTime.UtcNow.ToString("o", CultureInfo.InvariantCulture);
                    SaveState();
                }
            }
            Log((recheck ? "Rechecked " : "Sent ") + batch.Count + " execution(s). " + body, false);
        }

        /// <summary>Aparta las ejecuciones que el servidor no acepta para que no frenen a las demás.</summary>
        private void OnRejected(List<SyncExecution> batch, string body, int status, bool recheck)
        {
            if (recheck)
                return;
            List<SyncExecution> bad = new List<SyncExecution>();
            object details;
            if (status == 422 && Parse(body).TryGetValue("details", out details) && details is IEnumerable)
            {
                foreach (object item in (IEnumerable)details)
                {
                    Dictionary<string, object> detail = item as Dictionary<string, object>;
                    object path;
                    if (detail == null || !detail.TryGetValue("path", out path) || !(path is IList))
                        continue;
                    IList parts = (IList)path;
                    if (parts.Count >= 2 && "executions".Equals(parts[0]) && parts[1] is int)
                    {
                        int index = (int)parts[1];
                        if (index >= 0 && index < batch.Count && !bad.Contains(batch[index]))
                            bad.Add(batch[index]);
                    }
                }
            }
            if (bad.Count == 0 && batch.Count == 1)
                bad.Add(batch[0]);

            lock (gate)
            {
                if (bad.Count == 0)
                {
                    batchLimit = Math.Max(1, batch.Count / 2); // no dice cuál: se parte el lote hasta encontrarla
                    return;
                }
                Remove(bad);
                SaveState();
            }
            foreach (SyncExecution e in bad)
                Log("ZenTrade did not accept this execution (HTTP " + status + "): " + Json().Serialize(e), true);
            Log("Server answer: " + Trim(body), false);
        }

        private void Remove(List<SyncExecution> sent)
        {
            HashSet<string> keys = new HashSet<string>(sent.Select(e => e.Key()));
            state.queue.RemoveAll(e => keys.Contains(e.Key()));
        }

        private void Backoff(string message, string detail, int minSeconds = 0)
        {
            bool first;
            double wait;
            lock (gate)
            {
                failures++;
                first = problem != message;
                problem = message;
                wait = Math.Min(MaxBackoffSeconds, Math.Pow(2, Math.Min(failures, 9)));
                wait = Math.Max(minSeconds, wait * (0.8 + 0.2 * random.NextDouble()));
                nextAttemptUtc = DateTime.UtcNow.AddSeconds(wait);
            }
            Log(message + " (" + detail + "; next try in " + (int)Math.Ceiling(wait) + " s)", first);
        }

        private static Dictionary<string, object> Parse(string body)
        {
            try
            {
                return Json().DeserializeObject(body) as Dictionary<string, object> ?? new Dictionary<string, object>();
            }
            catch (Exception)
            {
                return new Dictionary<string, object>();
            }
        }

        private static string Root(Exception ex)
        {
            if (ex is OperationCanceledException)
                return "timeout";
            while (ex.InnerException != null)
                ex = ex.InnerException;
            return ex.Message;
        }

        private static string Trim(string text)
        {
            return text.Length > 1000 ? text.Substring(0, 1000) : text;
        }

        // ── Token ───────────────────────────────────────────────────────────

        /// <summary>Prueba un token y, si funciona, lo guarda. Vacío = prueba el que ya está guardado.</summary>
        public PingResult Connect(string typed)
        {
            string candidate = (typed ?? "").Trim();
            if (candidate.Length == 0)
            {
                lock (gate) candidate = token;
                if (candidate == null)
                    return new PingResult { Message = "Paste your sync token first." };
            }
            if (!candidate.StartsWith("zt_live_", StringComparison.Ordinal) || candidate.Any(c => c <= ' ' || c > '~'))
                return new PingResult { Message = "That doesn't look like a ZenTrade sync token. It starts with zt_live_" };

            int status;
            string body;
            try
            {
                using (HttpRequestMessage request = NewRequest(HttpMethod.Get, "/api/sync/ping", candidate))
                using (HttpResponseMessage response = Http.SendAsync(request).GetAwaiter().GetResult())
                {
                    status = (int)response.StatusCode;
                    body = response.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                }
            }
            catch (Exception ex)
            {
                Log("Connection test failed: " + Root(ex), false);
                return new PingResult { Message = "Could not reach ZenTrade. Check your internet connection and try again." };
            }
            if (status == 401)
                return new PingResult { Message = "ZenTrade did not accept this token. Create a new one and try again." };
            if (status != 200)
                return new PingResult { Message = "ZenTrade is not available right now (" + status + "). Try again in a minute." };

            try
            {
                SaveToken(candidate);
            }
            catch (Exception ex)
            {
                Log("The token could not be saved: " + Root(ex), true);
                return new PingResult { Message = "The token works, but it could not be saved on this computer. See sync.log." };
            }
            object email;
            Parse(body).TryGetValue("email", out email);
            Log("Connected to ZenTrade.", false);
            return new PingResult { Ok = true, Message = "Connected as " + email };
        }

        private void SaveToken(string value)
        {
            string encrypted = Convert.ToBase64String(Dpapi("Protect", Encoding.UTF8.GetBytes(value)));
            WriteAtomic(SettingsPath, Json().Serialize(new Dictionary<string, object> { { "token", encrypted } }));
            lock (gate)
            {
                if (token != value)
                {
                    // Puede ser otra cuenta de ZenTrade: se vuelve a enviar la sesión (el servidor no duplica)
                    token = value;
                    seen.Clear();
                    state.seen.Clear();
                    foreach (SyncExecution e in state.queue)
                    {
                        seen.Add(e.Key());
                        state.seen.Add(e.Key());
                    }
                    lastSent = null;
                    SaveState();
                }
                failures = 0;
                problem = null;
                nextAttemptUtc = DateTime.MinValue;
            }
        }

        private string LoadToken()
        {
            if (!File.Exists(SettingsPath))
                return null;
            try
            {
                object encrypted;
                if (!Parse(File.ReadAllText(SettingsPath, Encoding.UTF8)).TryGetValue("token", out encrypted))
                    return null;
                return Encoding.UTF8.GetString(Dpapi("Unprotect", Convert.FromBase64String((string)encrypted)));
            }
            catch (Exception ex)
            {
                // Copiado desde otro equipo u otro usuario de Windows: DPAPI no lo puede abrir
                Log("The saved token could not be read. Paste it again in New > ZenTrade Sync. " + Root(ex), true);
                return null;
            }
        }

        /// <summary>
        /// DPAPI del usuario de Windows. Por reflexión porque System.Security.dll no está entre las
        /// referencias con las que NinjaTrader compila.
        /// </summary>
        private static byte[] Dpapi(string method, byte[] data)
        {
            Assembly security = Assembly.Load("System.Security, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a");
            Type type = security.GetType("System.Security.Cryptography.ProtectedData", true);
            Type scope = security.GetType("System.Security.Cryptography.DataProtectionScope", true);
            return (byte[])type.GetMethod(method).Invoke(null, new object[] { data, null, Enum.Parse(scope, "CurrentUser") });
        }

        // ── Log ─────────────────────────────────────────────────────────────

        public void Log(string message, bool isError)
        {
            try
            {
                lock (logGate)
                {
                    FileInfo file = new FileInfo(LogPath);
                    if (file.Exists && file.Length > MaxLogBytes)
                    {
                        File.Copy(LogPath, Path.Combine(folder, "sync.old.log"), true);
                        File.Delete(LogPath);
                    }
                    File.AppendAllText(LogPath, DateTime.UtcNow.ToString("yyyy-MM-dd HH:mm:ss'Z'", CultureInfo.InvariantCulture)
                        + (isError ? " ERROR " : " ") + message + Environment.NewLine, Encoding.UTF8);
                }
            }
            catch (Exception) { } // un log que no se puede escribir no debe frenar el envío
            Action<string> handler = OnError;
            if (isError && handler != null)
            {
                try { handler("ZenTrade Sync: " + message); }
                catch (Exception) { }
            }
        }
    }

    /// <summary>Datos mínimos de una ejecución para reconstruir la posición.</summary>
    public class PositionWalk
    {
        /// <summary>
        /// Pone en cada ejecución la posición que quedó después de ella, hacia atrás desde la posición
        /// actual. No se usa Execution.Position: tras una reconexión NinjaTrader recupera las ejecuciones
        /// en desorden y ese campo queda corrido (comprobado con un historial real).
        /// `ordered` = ejecuciones de un contrato, de la más antigua a la más nueva.
        /// </summary>
        public static void Apply(IList<SyncExecution> ordered, int currentPosition)
        {
            int position = currentPosition;
            for (int i = ordered.Count - 1; i >= 0; i--)
            {
                ordered[i].positionAfter = position;
                position -= Signed(ordered[i]);
            }
        }

        public static int Signed(SyncExecution e)
        {
            return e.side == "buy" ? e.quantity : -e.quantity;
        }
    }

    /// <summary>Escucha las cuentas de NinjaTrader y pasa las ejecuciones nuevas a la cola.</summary>
    public class SyncEngine
    {
        private class Pending
        {
            public DateTime FirstUtc;
            public DateTime ReadyUtc;
            public int Retries;
        }

        private static readonly TimeSpan Settle = TimeSpan.FromMilliseconds(1200);
        private static readonly TimeSpan SettleAfterConnect = TimeSpan.FromSeconds(5);
        private static readonly TimeSpan MaxSettle = TimeSpan.FromSeconds(8);
        private const int MaxRetries = 5;

        private readonly object gate = new object();
        private readonly HashSet<Account> accounts = new HashSet<Account>();
        private readonly Dictionary<Account, Pending> pending = new Dictionary<Account, Pending>();
        /// <summary>Última posición enviada por cuenta y contrato. Solo la usa el hilo del Add-On.</summary>
        private readonly Dictionary<string, int> lastPosition = new Dictionary<string, int>();
        private readonly ManualResetEvent stopSignal = new ManualResetEvent(false);
        private Thread worker;

        public SyncClient Client { get; private set; }

        public SyncEngine(SyncClient client)
        {
            Client = client;
            client.OnError = message => NinjaTrader.Code.Output.Process(message, PrintTo.OutputTab1);
        }

        public void Start()
        {
            Account.AccountStatusUpdate += OnAccountStatus;
            List<Account> known;
            lock (Account.All)
                known = Account.All.ToList();
            foreach (Account account in known)
                Watch(account);
            worker = new Thread(Run) { IsBackground = true, Name = "ZenTradeSync" };
            worker.Start();
            Client.Log("Started. Version " + SyncClient.ClientVersion, false);
        }

        public void Stop()
        {
            Account.AccountStatusUpdate -= OnAccountStatus;
            stopSignal.Set();
            List<Account> watched;
            lock (gate)
            {
                watched = accounts.ToList();
                accounts.Clear();
                pending.Clear();
            }
            foreach (Account account in watched)
                account.ExecutionUpdate -= OnExecution;
            // Sin Join: no se detiene la interfaz; la cola ya está en disco
        }

        /// <summary>Vuelve a leer la sesión de todas las cuentas (al conectar un token).</summary>
        public void Backfill()
        {
            lock (gate)
            {
                foreach (Account account in accounts)
                    Mark(account, TimeSpan.Zero);
            }
        }

        private void Watch(Account account)
        {
            if (account == null || IsExcluded(account))
                return;
            bool added;
            lock (gate)
            {
                if (stopSignal.WaitOne(0))
                    return;
                added = accounts.Add(account);
                Mark(account, SettleAfterConnect);
            }
            if (added)
                account.ExecutionUpdate += OnExecution; // fuera del candado: NinjaTrader tiene los suyos
        }

        private static bool IsExcluded(Account account)
        {
            string name = account.Name ?? "";
            if (account.Provider == Provider.Playback || name.StartsWith("Playback", StringComparison.OrdinalIgnoreCase)
                || name.Equals("Backtest", StringComparison.OrdinalIgnoreCase))
                return true;
            Connection connection = account.Connection;
            return connection != null && connection.Options != null && connection.Options.Provider == Provider.Playback;
        }

        // Los eventos llegan en hilos de NinjaTrader: solo se anota la cuenta y se vuelve enseguida

        private void OnAccountStatus(object sender, AccountStatusEventArgs e)
        {
            try
            {
                if (e.Status == ConnectionStatus.Connected)
                    Watch(e.Account);
            }
            catch (Exception ex)
            {
                Client.Log("Account status: " + ex.Message, true);
            }
        }

        private void OnExecution(object sender, ExecutionEventArgs e)
        {
            try
            {
                Account account = sender as Account;
                if (account == null && e.Execution != null)
                    account = e.Execution.Account;
                if (account == null)
                    return;
                lock (gate)
                {
                    if (accounts.Contains(account))
                        Mark(account, Settle);
                }
            }
            catch (Exception ex)
            {
                Client.Log("Execution event: " + ex.Message, true);
            }
        }

        /// <summary>Espera a que terminen de llegar las ejecuciones seguidas y a que la posición se actualice.</summary>
        private void Mark(Account account, TimeSpan delay)
        {
            DateTime now = DateTime.UtcNow;
            Pending item;
            if (!pending.TryGetValue(account, out item))
                pending[account] = item = new Pending { FirstUtc = now };
            else if (item.FirstUtc + MaxSettle < now)
                item.FirstUtc = now; // estuvo esperando la conexión: la espera empieza de nuevo
            DateTime ready = now + delay;
            if (ready < item.ReadyUtc)
                ready = item.ReadyUtc; // un evento no acorta la espera de una reconexión
            DateTime latest = item.FirstUtc + MaxSettle;
            item.ReadyUtc = ready < latest ? ready : latest;
        }

        private void Run()
        {
            while (!stopSignal.WaitOne(500))
            {
                try
                {
                    if (Client.HasToken)
                    {
                        ReadReadyAccounts();
                        Client.Pump();
                    }
                }
                catch (Exception ex)
                {
                    Client.Log("Unexpected error: " + ex, true);
                    stopSignal.WaitOne(5000);
                }
            }
        }

        private void ReadReadyAccounts()
        {
            List<KeyValuePair<Account, Pending>> ready;
            lock (gate)
            {
                ready = pending.Where(p => p.Value.ReadyUtc <= DateTime.UtcNow && CanRead(p.Key)).ToList();
                foreach (KeyValuePair<Account, Pending> p in ready)
                    pending.Remove(p.Key);
            }
            foreach (KeyValuePair<Account, Pending> p in ready)
            {
                if (ReadAccount(p.Key, p.Value.Retries >= MaxRetries))
                    continue;
                lock (gate)
                {
                    if (!accounts.Contains(p.Key))
                        continue;
                    Mark(p.Key, TimeSpan.FromSeconds(1));
                    pending[p.Key].Retries = p.Value.Retries + 1;
                }
            }
        }

        /// <summary>Sin conexión la posición no es confiable: la cuenta queda pendiente hasta que vuelva.</summary>
        private static bool CanRead(Account account)
        {
            return account.Provider == Provider.Simulator || account.ConnectionStatus == ConnectionStatus.Connected;
        }

        /// <summary>false = la posición todavía no refleja las ejecuciones nuevas; hay que volver a leer.</summary>
        private bool ReadAccount(Account account, bool force)
        {
            Dictionary<string, int> before = ReadPositions(account);
            List<Execution> executions;
            lock (account.Executions)
                executions = account.Executions.ToList();
            Dictionary<string, int> positions = ReadPositions(account);
            if (!force && !Same(before, positions))
                return false;

            List<SyncExecution> fresh = new List<SyncExecution>();
            Dictionary<string, int> newPositions = new Dictionary<string, int>();
            IEnumerable<IGrouping<string, SyncExecution>> contracts = executions
                .Where(IsSyncable)
                .GroupBy(e => e.ExecutionId).Select(g => g.Last())
                .Select(e => ToSync(account, e))
                .OrderBy(e => e.executedAt, StringComparer.Ordinal) // ISO en UTC: el orden del texto es el de la hora
                .GroupBy(e => e.instrument);

            foreach (IGrouping<string, SyncExecution> contract in contracts)
            {
                List<SyncExecution> ordered = contract.ToList();
                List<SyncExecution> unseen = ordered.Where(e => !Client.IsSeen(e.Key())).ToList();
                if (unseen.Count == 0)
                    continue;
                int current;
                positions.TryGetValue(contract.Key, out current);
                string key = account.Name + "|" + contract.Key;
                int last;
                if (!force && lastPosition.TryGetValue(key, out last) && last + unseen.Sum(e => PositionWalk.Signed(e)) != current)
                    return false;
                PositionWalk.Apply(ordered, current);
                fresh.AddRange(unseen);
                newPositions[key] = current;
            }

            Client.Enqueue(fresh.OrderBy(e => e.executedAt, StringComparer.Ordinal));
            foreach (KeyValuePair<string, int> p in newPositions)
                lastPosition[p.Key] = p.Value;
            return true;
        }

        private static Dictionary<string, int> ReadPositions(Account account)
        {
            Dictionary<string, int> result = new Dictionary<string, int>();
            lock (account.Positions)
            {
                foreach (Position p in account.Positions)
                {
                    if (p.Instrument != null && p.MarketPosition != MarketPosition.Flat)
                        result[p.Instrument.FullName] = p.MarketPosition == MarketPosition.Long ? p.Quantity : -p.Quantity;
                }
            }
            return result;
        }

        private static bool Same(Dictionary<string, int> a, Dictionary<string, int> b)
        {
            int value;
            return a.Count == b.Count && a.All(p => b.TryGetValue(p.Key, out value) && value == p.Value);
        }

        /// <summary>Solo futuros. IsSod = posición que el broker arrastra del día anterior, no una operación.</summary>
        private static bool IsSyncable(Execution e)
        {
            return e != null && !e.IsSod && e.Quantity > 0 && !string.IsNullOrEmpty(e.ExecutionId)
                && (e.MarketPosition == MarketPosition.Long || e.MarketPosition == MarketPosition.Short)
                && e.Instrument != null && e.Instrument.MasterInstrument != null
                && e.Instrument.MasterInstrument.InstrumentType == InstrumentType.Future;
        }

        private static SyncExecution ToSync(Account account, Execution e)
        {
            Connection connection = account.Connection;
            double cost = e.Commission + e.Fee;
            return new SyncExecution
            {
                executionId = e.ExecutionId,
                orderId = e.OrderId,
                account = account.Name,
                connection = connection != null && connection.Options != null ? connection.Options.Name : null,
                isSim = account.Provider == Provider.Simulator,
                instrument = e.Instrument.FullName,
                side = e.MarketPosition == MarketPosition.Long ? "buy" : "sell",
                quantity = e.Quantity,
                price = e.Price,
                commission = double.IsNaN(cost) || double.IsInfinity(cost) ? 0 : cost,
                pointValue = e.Instrument.MasterInstrument.PointValue,
                tickSize = e.Instrument.MasterInstrument.TickSize,
                executedAt = ToUtc(e.Time).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture)
            };
        }

        /// <summary>NinjaTrader entrega las horas en la zona configurada en Tools > Options, no en la de Windows.</summary>
        private static DateTime ToUtc(DateTime time)
        {
            if (time.Kind == DateTimeKind.Utc)
                return time;
            TimeZoneInfo zone = NinjaTrader.Core.Globals.GeneralOptions.TimeZoneInfo;
            DateTime local = DateTime.SpecifyKind(time, DateTimeKind.Unspecified);
            return zone.IsInvalidTime(local) ? local - zone.BaseUtcOffset : TimeZoneInfo.ConvertTimeToUtc(local, zone);
        }
    }

    /// <summary>New > ZenTrade Sync</summary>
    public class SyncWindow : NTWindow
    {
        private const string TokenUrl = "https://www.zen-trader.com/dashboard/integrations";
        private static readonly Brush Muted = Frozen(0x9F, 0xB8, 0xB0);
        private static readonly Brush Good = Frozen(0x00, 0xDF, 0x81);
        private static readonly Brush Bad = Frozen(0xFF, 0x8A, 0x80);
        private static readonly Brush Plain = Frozen(0xF1, 0xF7, 0xF6);

        private readonly SyncEngine engine;
        private readonly PasswordBox tokenBox = new PasswordBox { Height = 28, Padding = new Thickness(6, 4, 6, 4) };
        private readonly Button testButton = new Button { Content = "Test connection", Height = 30, MinWidth = 130 };
        private readonly TextBlock result = Text(Muted);
        private readonly TextBlock lastSent = Text(Plain);
        private readonly TextBlock queued = Text(Plain);
        private readonly TextBlock problem = Text(Bad);
        private readonly DispatcherTimer timer;

        public SyncWindow(SyncEngine engine)
        {
            this.engine = engine;
            Caption = "ZenTrade Sync";
            Width = 460;
            Height = 400;

            TextBlock intro = Text(Plain);
            intro.Text = "Your futures executions are sent to your ZenTrade journal automatically. ZenTrade Sync never places or changes orders.";
            TextBlock label = Text(Plain);
            label.Text = "Sync token";
            label.FontWeight = FontWeights.SemiBold;
            result.Text = engine.Client.HasToken
                ? "A token is saved on this computer. Leave the field empty to test it, or paste a new one to replace it."
                : "Create a token in ZenTrade and paste it here.";

            Button getToken = new Button { Content = "Get your token", Height = 30, MinWidth = 120, Margin = new Thickness(8, 0, 0, 0) };
            getToken.Click += OnGetToken;
            testButton.Click += OnTest;
            StackPanel buttons = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 8, 0, 4) };
            buttons.Children.Add(testButton);
            buttons.Children.Add(getToken);

            TextBlock version = Text(Muted);
            version.Text = "Version " + SyncClient.ClientVersion;

            StackPanel panel = new StackPanel { Margin = new Thickness(20) };
            foreach (UIElement child in new UIElement[] { intro, label, tokenBox, buttons, result, lastSent, queued, problem, version })
                panel.Children.Add(child);
            Content = new Border
            {
                Background = Frozen(0x03, 0x22, 0x21),
                Child = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Content = panel }
            };

            timer = new DispatcherTimer(DispatcherPriority.Background, Dispatcher) { Interval = TimeSpan.FromSeconds(1) };
            timer.Tick += OnTick;
            Closed += OnClosed;
            Refresh();
            timer.Start();
        }

        private static Brush Frozen(byte r, byte g, byte b)
        {
            SolidColorBrush brush = new SolidColorBrush(Color.FromRgb(r, g, b));
            brush.Freeze(); // cada ventana de NinjaTrader puede vivir en otro hilo
            return brush;
        }

        private static TextBlock Text(Brush brush)
        {
            return new TextBlock { Foreground = brush, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 4, 0, 6) };
        }

        private void OnClosed(object sender, EventArgs e)
        {
            timer.Stop();
            timer.Tick -= OnTick;
        }

        private void OnTick(object sender, EventArgs e)
        {
            Refresh();
        }

        private void Refresh()
        {
            SyncClient client = engine.Client;
            DateTime sent;
            lastSent.Text = "Last execution sent: " +
                (DateTime.TryParse(client.LastSentUtc, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out sent)
                    ? sent.ToLocalTime().ToString("MMM d, h:mm:ss tt", CultureInfo.GetCultureInfo("en-US"))
                    : "none yet");
            queued.Text = "Queued: " + client.Queued;
            problem.Text = client.Problem ?? "";
        }

        private void OnGetToken(object sender, RoutedEventArgs e)
        {
            try
            {
                Process.Start(new ProcessStartInfo(TokenUrl) { UseShellExecute = true });
            }
            catch (Exception)
            {
                Show(TokenUrl, Muted);
            }
        }

        private void OnTest(object sender, RoutedEventArgs e)
        {
            string typed = tokenBox.Password;
            testButton.IsEnabled = false;
            Show("Connecting…", Muted);
            Task.Run(() =>
            {
                PingResult ping;
                try
                {
                    ping = engine.Client.Connect(typed);
                    if (ping.Ok)
                        engine.Backfill();
                }
                catch (Exception ex)
                {
                    engine.Client.Log("Connection test: " + ex, true);
                    ping = new PingResult { Message = "Something went wrong. See sync.log." };
                }
                Dispatcher.BeginInvoke(new Action(() =>
                {
                    testButton.IsEnabled = true;
                    if (ping.Ok)
                        tokenBox.Clear();
                    Show(ping.Message, ping.Ok ? Good : Bad);
                }));
            });
        }

        private void Show(string message, Brush brush)
        {
            result.Text = message;
            result.Foreground = brush;
        }
    }
}
