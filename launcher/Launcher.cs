using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;

namespace SubSplitLauncher
{
    internal static class Program
    {
        private delegate bool ConsoleCtrlDelegate(int ctrlType);

        [DllImport("Kernel32")]
        private static extern bool SetConsoleCtrlHandler(ConsoleCtrlDelegate handler, bool add);

        private static Process _serverProcess;
        private static ConsoleCtrlDelegate _ctrlHandler;

        private static int Main(string[] args)
        {
            Console.Title = "Personal Subscription & Bill Splitter Tracker";
            string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            string backendDir = Path.Combine(baseDir, "backend");
            string frontendDir = Path.Combine(baseDir, "frontend");
            string backendEntry = Path.Combine(backendDir, "dist", "main.js");
            string frontendIndex = Path.Combine(frontendDir, "dist", "index.html");

            bool noBrowser = false;
            string storageMode = Environment.GetEnvironmentVariable("STORAGE_MODE");
            string port = Environment.GetEnvironmentVariable("PORT");
            if (string.IsNullOrWhiteSpace(port)) port = "3001";

            foreach (string arg in args)
            {
                if (string.Equals(arg, "--memory", StringComparison.OrdinalIgnoreCase))
                    storageMode = "memory";
                else if (string.Equals(arg, "--sqlite", StringComparison.OrdinalIgnoreCase))
                    storageMode = "sqlite";
                else if (string.Equals(arg, "--no-browser", StringComparison.OrdinalIgnoreCase))
                    noBrowser = true;
            }
            if (string.IsNullOrWhiteSpace(storageMode)) storageMode = "sqlite";

            string baseUrl = "http://localhost:" + port;
            string healthUrl = baseUrl + "/api/health";

            if (!Directory.Exists(backendDir) || !Directory.Exists(frontendDir))
            {
                Fail("Keep Launch-SubSplit-Tracker.exe inside the subscription-bill-splitter folder next to backend/ and frontend/.");
                return 1;
            }

            if (IsHealthy(healthUrl))
            {
                Console.WriteLine("SubSplit Tracker is already running at " + baseUrl);
                if (!noBrowser) OpenBrowser(baseUrl);
                return 0;
            }

            if (!File.Exists(backendEntry))
            {
                Console.WriteLine("Building backend...");
                if (!RunCommand("cmd.exe", "/c npm run build", backendDir))
                {
                    Fail("Backend build failed. Run 'npm install' in backend/ and try again.");
                    return 1;
                }
            }

            if (!File.Exists(frontendIndex))
            {
                Console.WriteLine("Building frontend...");
                if (!RunCommand("cmd.exe", "/c npm run build", frontendDir))
                {
                    Fail("Frontend build failed. Run 'npm install' in frontend/ and try again.");
                    return 1;
                }
            }

            _ctrlHandler = ctrlType =>
            {
                StopServer();
                return false;
            };
            SetConsoleCtrlHandler(_ctrlHandler, true);
            AppDomain.CurrentDomain.ProcessExit += (s, e) => StopServer();

            var psi = new ProcessStartInfo("node", "\"dist\\main.js\"")
            {
                WorkingDirectory = backendDir,
                UseShellExecute = false,
                CreateNoWindow = false
            };
            psi.EnvironmentVariables["PORT"] = port;
            psi.EnvironmentVariables["STORAGE_MODE"] = storageMode;

            try
            {
                Console.WriteLine("Starting SubSplit Tracker (storage=" + storageMode + ")...");
                _serverProcess = Process.Start(psi);
            }
            catch (Exception ex)
            {
                Fail("Could not launch Node.js. Make sure Node.js 22.5+ is installed and on PATH.\nDetails: " + ex.Message);
                return 1;
            }

            bool ready = false;
            for (int i = 0; i < 60; i++)
            {
                if (_serverProcess.HasExited) break;
                if (IsHealthy(healthUrl))
                {
                    ready = true;
                    break;
                }
                Thread.Sleep(250);
            }

            if (!ready)
            {
                StopServer();
                Fail("Server did not respond on " + healthUrl + " within 15 seconds.");
                return 1;
            }

            Console.WriteLine();
            Console.WriteLine("============================================================");
            Console.WriteLine("  Personal Subscription & Bill Splitter Tracker is RUNNING");
            Console.WriteLine("  URL     : " + baseUrl);
            Console.WriteLine("  Storage : " + storageMode + " (pass --memory to demo swap)");
            Console.WriteLine("  Stop    : Close this window or press Ctrl+C");
            Console.WriteLine("============================================================");
            Console.WriteLine();

            if (!noBrowser) OpenBrowser(baseUrl);

            _serverProcess.WaitForExit();
            return _serverProcess.ExitCode;
        }

        private static bool IsHealthy(string healthUrl)
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(healthUrl);
                req.Timeout = 1000;
                req.Method = "GET";
                using (var resp = (HttpWebResponse)req.GetResponse())
                {
                    return resp.StatusCode == HttpStatusCode.OK;
                }
            }
            catch
            {
                return false;
            }
        }

        private static void OpenBrowser(string url)
        {
            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            }
            catch
            {
                Console.WriteLine("Open your browser manually to: " + url);
            }
        }

        private static bool RunCommand(string fileName, string arguments, string workingDir)
        {
            try
            {
                var p = Process.Start(new ProcessStartInfo(fileName, arguments)
                {
                    WorkingDirectory = workingDir,
                    UseShellExecute = false
                });
                if (p == null) return false;
                p.WaitForExit();
                return p.ExitCode == 0;
            }
            catch
            {
                return false;
            }
        }

        private static void StopServer()
        {
            try
            {
                if (_serverProcess != null && !_serverProcess.HasExited)
                {
                    _serverProcess.Kill();
                    _serverProcess.WaitForExit(3000);
                }
            }
            catch
            {
                // Best-effort cleanup on exit
            }
        }

        private static void Fail(string message)
        {
            Console.Error.WriteLine();
            Console.Error.WriteLine("ERROR: " + message);
            if (!Console.IsInputRedirected)
            {
                Console.WriteLine("Press any key to exit...");
                Console.ReadKey(true);
            }
        }
    }
}
