using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;

namespace ShareTabLauncher
{
    internal static class Program
    {
        private const int JobObjectExtendedLimitInformation = 9;
        private const uint JobObjectLimitKillOnJobClose = 0x2000;

        private delegate bool ConsoleCtrlDelegate(int ctrlType);

        [StructLayout(LayoutKind.Sequential)]
        private struct JOBOBJECT_BASIC_LIMIT_INFORMATION
        {
            public long PerProcessUserTimeLimit;
            public long PerJobUserTimeLimit;
            public uint LimitFlags;
            public UIntPtr MinimumWorkingSetSize;
            public UIntPtr MaximumWorkingSetSize;
            public uint ActiveProcessLimit;
            public IntPtr Affinity;
            public uint PriorityClass;
            public uint SchedulingClass;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct IO_COUNTERS
        {
            public ulong ReadOperationCount;
            public ulong WriteOperationCount;
            public ulong OtherOperationCount;
            public ulong ReadTransferCount;
            public ulong WriteTransferCount;
            public ulong OtherTransferCount;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION
        {
            public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation;
            public IO_COUNTERS IoInfo;
            public UIntPtr ProcessMemoryLimit;
            public UIntPtr JobMemoryLimit;
            public UIntPtr PeakProcessMemoryUsed;
            public UIntPtr PeakJobMemoryUsed;
        }

        [DllImport("Kernel32")]
        private static extern bool SetConsoleCtrlHandler(ConsoleCtrlDelegate handler, bool add);

        [DllImport("Kernel32", CharSet = CharSet.Unicode)]
        private static extern IntPtr CreateJobObject(IntPtr lpJobAttributes, string lpName);

        [DllImport("Kernel32")]
        private static extern bool SetInformationJobObject(
            IntPtr hJob,
            int infoClass,
            IntPtr lpJobObjectInfo,
            uint cbJobObjectInfoLength);

        [DllImport("Kernel32")]
        private static extern bool AssignProcessToJobObject(IntPtr hJob, IntPtr hProcess);

        [DllImport("Kernel32")]
        private static extern bool CloseHandle(IntPtr hObject);

        private static Process _serverProcess;
        private static IntPtr _jobHandle = IntPtr.Zero;
        private static ConsoleCtrlDelegate _ctrlHandler;

        private static int Main(string[] args)
        {
            Console.Title = "ShareTab — Personal Subscription & Bill Splitter Tracker";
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
                else if (string.Equals(arg, "--postgres", StringComparison.OrdinalIgnoreCase))
                    storageMode = "postgres";
                else if (string.Equals(arg, "--no-browser", StringComparison.OrdinalIgnoreCase))
                    noBrowser = true;
            }
            string storageLabel = string.IsNullOrWhiteSpace(storageMode) ? "auto (.env)" : storageMode;

            string baseUrl = "http://localhost:" + port;
            string healthUrl = baseUrl + "/api/health";

            if (!Directory.Exists(backendDir) || !Directory.Exists(frontendDir))
            {
                Fail("Keep ShareTab.exe inside the subscription-bill-splitter folder next to backend/ and frontend/.");
                return 1;
            }

            if (IsHealthy(healthUrl))
            {
                Console.WriteLine("ShareTab is already running at " + baseUrl);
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
            if (!string.IsNullOrWhiteSpace(storageMode))
                psi.EnvironmentVariables["STORAGE_MODE"] = storageMode;

            try
            {
                Console.WriteLine("Starting ShareTab (storage=" + storageLabel + ")...");
                _serverProcess = Process.Start(psi);
                AttachKillOnCloseJob(_serverProcess);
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
            Console.WriteLine("  ShareTab — Subscription & Bill Splitter Tracker RUNNING");
            Console.WriteLine("  URL     : " + baseUrl);
            Console.WriteLine("  Storage : " + storageLabel + " (pass --memory or --sqlite to swap)");
            Console.WriteLine("  Stop    : Close this window or press Ctrl+C");
            Console.WriteLine("============================================================");
            Console.WriteLine();

            if (!noBrowser) OpenBrowser(baseUrl);

            _serverProcess.WaitForExit();
            StopServer();
            return _serverProcess.ExitCode;
        }

        private static void AttachKillOnCloseJob(Process child)
        {
            if (child == null) return;
            IntPtr job = CreateJobObject(IntPtr.Zero, null);
            if (job == IntPtr.Zero) return;

            var info = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
            info.BasicLimitInformation.LimitFlags = JobObjectLimitKillOnJobClose;
            int length = Marshal.SizeOf(typeof(JOBOBJECT_EXTENDED_LIMIT_INFORMATION));
            IntPtr ptr = Marshal.AllocHGlobal(length);
            try
            {
                Marshal.StructureToPtr(info, ptr, false);
                if (SetInformationJobObject(job, JobObjectExtendedLimitInformation, ptr, (uint)length)
                    && AssignProcessToJobObject(job, child.Handle))
                {
                    _jobHandle = job;
                }
                else
                {
                    CloseHandle(job);
                }
            }
            finally
            {
                Marshal.FreeHGlobal(ptr);
            }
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

            if (_jobHandle != IntPtr.Zero)
            {
                CloseHandle(_jobHandle);
                _jobHandle = IntPtr.Zero;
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
