using Chess.StockfishPlayer.Web.Models;
using System.Diagnostics;
using System.Globalization;

namespace Chess.StockfishPlayer.Web.Helpers
{
    public sealed class LeelaChessHelper : IDisposable
    {
        private readonly SemaphoreSlim searchLock = new(1, 1);
        private readonly string enginePath;
        private readonly string weightsPath;
        private Process? process;
        private bool disposed;

        public LeelaChessHelper()
        {
            var engineDirectory = Path.Combine(AppContext.BaseDirectory, "LeelaChessEngine");
            enginePath = Path.Combine(engineDirectory, "lc0.exe");
            weightsPath = Path.Combine(engineDirectory, "192x15-2022_0418_1738_54_779.pb");

            if (!File.Exists(enginePath))
                throw new FileNotFoundException("The bundled Leela Chess Zero engine could not be found.", enginePath);
            if (!File.Exists(weightsPath))
                throw new FileNotFoundException("The bundled Leela Chess Zero network could not be found.", weightsPath);
        }

        public async Task<EngineAnalysisResponse> AnalyzeAsync(string fenString, int moveTimeMs)
        {
            ArgumentException.ThrowIfNullOrWhiteSpace(fenString);
            if (moveTimeMs is not (250 or 500 or 1000 or 2000 or 4000))
                throw new ArgumentOutOfRangeException(nameof(moveTimeMs));
            await searchLock.WaitAsync();
            try
            {
                await EnsureStartedAsync();
                var engine = process!;
                await engine.StandardInput.WriteLineAsync("position fen " + fenString);
                await engine.StandardInput.WriteLineAsync($"go movetime {moveTimeMs}");
                await engine.StandardInput.FlushAsync();

                string? bestMove = null;
                string? evaluationType = null;
                int? evaluationValue = null;
                using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(30));
                while (true)
                {
                    var line = await engine.StandardOutput.ReadLineAsync(timeout.Token);
                    if (line is null)
                        throw new InvalidOperationException("Leela Chess Zero exited before returning a search result.");

                    if (line.StartsWith("info ", StringComparison.Ordinal))
                        ParseEvaluation(line, out evaluationType, out evaluationValue);
                    else if (line.StartsWith("bestmove ", StringComparison.Ordinal))
                    {
                        var uciMove = line.Split(' ', StringSplitOptions.RemoveEmptyEntries).ElementAtOrDefault(1);
                        if (!string.IsNullOrWhiteSpace(uciMove) && uciMove.Length >= 4 && uciMove != "(none)")
                            bestMove = $"{uciMove[..2]}-{uciMove.Substring(2, 2)}{(uciMove.Length > 4 ? uciMove[4] : string.Empty)}";
                        break;
                    }
                }

                if (fenString.Split(' ')[1] == "b" && evaluationValue.HasValue)
                    evaluationValue = -evaluationValue.Value;

                return new EngineAnalysisResponse
                {
                    BestMove = bestMove,
                    EvaluationType = evaluationType,
                    EvaluationValue = evaluationValue
                };
            }
            catch
            {
                StopProcess();
                throw;
            }
            finally
            {
                searchLock.Release();
            }
        }

        private async Task EnsureStartedAsync()
        {
            if (process is { HasExited: false })
                return;

            StopProcess();
            var startInfo = new ProcessStartInfo
            {
                FileName = enginePath,
                WorkingDirectory = Path.GetDirectoryName(enginePath)!,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardInput = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            startInfo.ArgumentList.Add("--weights=" + weightsPath);
            startInfo.ArgumentList.Add("--backend=blas");
            startInfo.ArgumentList.Add("--threads=1");

            process = Process.Start(startInfo) ?? throw new InvalidOperationException("Unable to start Leela Chess Zero.");
            _ = process.StandardError.ReadToEndAsync();
            await process.StandardInput.WriteLineAsync("uci");
            await process.StandardInput.FlushAsync();
            await ReadUntilAsync("uciok");
            await process.StandardInput.WriteLineAsync("setoption name ScoreType value centipawn");
            await process.StandardInput.WriteLineAsync("isready");
            await process.StandardInput.FlushAsync();
            await ReadUntilAsync("readyok");
        }

        private async Task ReadUntilAsync(string expectedLine)
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(60));
            while (true)
            {
                var line = await process!.StandardOutput.ReadLineAsync(timeout.Token);
                if (line is null)
                    throw new InvalidOperationException("Leela Chess Zero exited during UCI initialization.");
                if (string.Equals(line, expectedLine, StringComparison.Ordinal))
                    return;
            }
        }

        private static void ParseEvaluation(string line, out string? evaluationType, out int? evaluationValue)
        {
            evaluationType = null;
            evaluationValue = null;
            var parts = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            for (var index = 0; index + 2 < parts.Length; index++)
            {
                if (parts[index] != "score")
                    continue;

                evaluationType = parts[index + 1] == "mate" ? "mate" : "cp";
                if (int.TryParse(parts[index + 2], NumberStyles.Integer, CultureInfo.InvariantCulture, out var value))
                    evaluationValue = value;
                return;
            }
        }

        private void StopProcess()
        {
            if (process is null)
                return;

            try
            {
                if (!process.HasExited)
                    process.Kill(true);
            }
            catch (InvalidOperationException)
            {
            }
            finally
            {
                process.Dispose();
                process = null;
            }
        }

        public void Dispose()
        {
            if (disposed)
                return;
            disposed = true;
            StopProcess();
            searchLock.Dispose();
        }
    }
}
