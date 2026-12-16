// Prueba la cola y el envío del Add-On contra un servidor local, sin abrir NinjaTrader (ver check.ps1).
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using NinjaTrader.NinjaScript.AddOns.ZenTradeSyncInternal;

public static class Harness
{
    private static readonly List<string> Requests = new List<string>();
    private static Func<string, KeyValuePair<int, string>> answer;
    private static int failed;

    public static int Main()
    {
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
        {
            string path = Path.Combine(@"C:\Program Files\NinjaTrader 8\bin", new AssemblyName(e.Name).Name + ".dll");
            return File.Exists(path) ? Assembly.LoadFrom(path) : null;
        };
        return Run();
    }

    private static int Run()
    {
        HttpListener listener = new HttpListener();
        listener.Prefixes.Add("http://localhost:47831/");
        listener.Start();
        new Thread(() => Serve(listener)) { IsBackground = true }.Start();
        SyncClient.BaseUrl = "http://localhost:47831";
        string folder = Path.Combine(Path.GetTempPath(), "zentrade-sync-" + Guid.NewGuid().ToString("N"));
        const string Token = "zt_live_test";
        try
        {
            SyncClient c = new SyncClient(folder);
            answer = b => Reply(200, "{\"ok\":true,\"email\":\"a@x.com\"}");
            Check("rejects text that is not a token", !c.Connect("hello").Ok);
            answer = b => Reply(401, "{}");
            Check("401 does not save the token", !c.Connect(Token).Ok && !c.HasToken);
            answer = b => Reply(200, "{\"ok\":true,\"email\":\"a@x.com\"}");
            Check("connects", c.Connect(Token).Message == "Connected as a@x.com");
            Check("token is encrypted on disk", !File.ReadAllText(Path.Combine(folder, "settings.json")).Contains(Token));

            // Cortes de red y 5xx: queda en cola, también tras reiniciar
            answer = b => Reply(500, "{}");
            c.Enqueue(Enumerable.Range(0, 250).Select(Exec));
            c.Pump();
            Check("a 500 keeps the queue", c.Queued == 250 && c.Problem != null);
            int before = Requests.Count;
            c.Pump();
            Check("waits before retrying", Requests.Count == before);
            c = new SyncClient(folder);
            Check("the queue and token survive a restart", c.Queued == 250 && c.HasToken);
            Check("does not queue the same execution twice", c.Enqueue(new[] { Exec(3) }) == 0);
            answer = b => Reply(200, "{\"accepted\":100,\"recheckInSeconds\":null}");
            for (int i = 0; i < 3; i++) c.Pump();
            Check("sends in batches of 100", c.Queued == 0 && c.Problem == null && Count(Requests.Last()) == 50);

            // 422: se aparta solo la mala
            answer = b => b.Contains("\"bad\"") ? Reply(422, "{\"details\":[{\"path\":[\"executions\",1,\"price\"],\"message\":\"x\"}]}") : Reply(200, "{}");
            SyncExecution bad = Exec(1001);
            bad.executionId = "bad";
            c.Enqueue(new[] { Exec(1000), bad, Exec(1002) });
            c.Pump();
            Check("a rejected execution does not block the rest", c.Queued == 2);
            c.Pump();
            Check("the rest is sent", c.Queued == 0 && Count(Requests.Last()) == 2);

            // 422 sin decir cuál: se parte el lote
            answer = b => b.Contains("\"bad2\"") ? Reply(422, "{}") : Reply(200, "{}");
            SyncExecution bad2 = Exec(2001);
            bad2.executionId = "bad2";
            c.Enqueue(Enumerable.Range(2010, 7).Select(Exec).Concat(new[] { bad2 }));
            for (int i = 0; i < 20 && c.Queued > 0; i++) c.Pump();
            Check("finds the bad one by splitting the batch", c.Queued == 0);

            answer = b => Reply(200, "{\"recheckInSeconds\":1}");
            c.Enqueue(new[] { Exec(3000) });
            c.Pump();
            before = Requests.Count;
            c.Pump();
            Thread.Sleep(1200);
            c.Pump();
            c.Pump();
            Check("repeats the last one once when asked to", Requests.Count == before + 1 && Requests.Last().Contains("e3000"));

            answer = b => Reply(401, "{}");
            c.Enqueue(new[] { Exec(4000) });
            c.Pump();
            Check("a revoked token keeps the queue", c.Queued == 1 && c.Problem.Contains("token"));
            Check("the log never has the token", !File.ReadAllText(Path.Combine(folder, "sync.log")).Contains(Token));

            File.WriteAllText(Path.Combine(folder, "queue.json"), "{broken");
            c = new SyncClient(folder);
            Check("survives a damaged queue file", c.Queued == 0 && File.Exists(Path.Combine(folder, "queue.json.bad")));

            List<SyncExecution> walk = new List<SyncExecution> { Exec(1), Exec(2), Exec(3) };
            walk[2].side = "sell";
            walk[2].quantity = 3;
            PositionWalk.Apply(walk, -1);
            Check("rebuilds positions backwards", walk.Select(e => e.positionAfter.Value).SequenceEqual(new[] { 1, 2, -1 }));

            // El último cuerpo, para validarlo con el esquema real del servidor
            File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "payload.json"), Requests.First(r => r.Length > 0));
        }
        finally
        {
            listener.Stop();
            if (Directory.Exists(folder)) Directory.Delete(folder, true);
        }
        Console.WriteLine(failed == 0 ? "ALL OK" : failed + " FAILED");
        return failed;
    }

    private static void Serve(HttpListener listener)
    {
        while (true)
        {
            HttpListenerContext context;
            try { context = listener.GetContext(); }
            catch (Exception) { return; }
            string body = new StreamReader(context.Request.InputStream, Encoding.UTF8).ReadToEnd();
            Requests.Add(body);
            KeyValuePair<int, string> reply = answer(body);
            byte[] bytes = Encoding.UTF8.GetBytes(reply.Value);
            context.Response.StatusCode = reply.Key;
            context.Response.OutputStream.Write(bytes, 0, bytes.Length);
            context.Response.Close();
        }
    }

    private static int Count(string body)
    {
        Dictionary<string, object> parsed = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(body);
        return ((System.Collections.ICollection)parsed["executions"]).Count;
    }

    private static KeyValuePair<int, string> Reply(int status, string body)
    {
        return new KeyValuePair<int, string>(status, body);
    }

    private static SyncExecution Exec(int i)
    {
        return new SyncExecution
        {
            executionId = "e" + i, orderId = "o" + i, account = "Sim101", connection = "Sim", isSim = true,
            instrument = "MNQ 03-27", side = "buy", quantity = 1, price = 21000.25, commission = 0.62,
            pointValue = 2, tickSize = 0.25, positionAfter = 1, executedAt = "2026-12-16T15:00:00.123Z"
        };
    }

    private static void Check(string name, bool ok)
    {
        Console.WriteLine((ok ? "ok    " : "FAIL  ") + name);
        if (!ok) failed++;
    }
}
