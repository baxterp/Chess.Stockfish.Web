using System;
using System.IO;

namespace Stockfish.NET.Tests
{
    public class Utils
    {
        public static string GetStockfishDir()
        {
            string path = null;
            if (System.Runtime.InteropServices.RuntimeInformation.IsOSPlatform(System.Runtime.InteropServices.OSPlatform.Windows))
            {
                path = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Stockfish", "win", "stockfish_12_win_x64", "stockfish_20090216_x64.exe");
            }
            else
            {
                var bundledPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Stockfish", "linux", "stockfish_12_linux_x64", "stockfish_20090216_x64");
                path = File.Exists(bundledPath) ? bundledPath : "/usr/games/stockfish";
            }
            return path;
        }
    }
}