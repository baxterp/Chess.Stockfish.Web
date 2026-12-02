using Chess.StockfishPlayer.Web.Models;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;
using Chess.StockfishPlayer.Web.Helpers;
using Chess.StockfishPlayer.Web.Services;


namespace Chess.StockfishPlayer.Web.Controllers
{
    
    public class HomeController : Controller
    {
        private readonly IServiceProvider serviceProvider;
        private readonly OpenAiCommentaryService commentaryService;
        public HomeController(IServiceProvider serviceProvider, OpenAiCommentaryService commentaryService)
        {
            this.serviceProvider = serviceProvider;
            this.commentaryService = commentaryService;
        }

        [Route("")]
        public async Task<IActionResult> Index()
        {
            return await Task.Run(() => View());
        }

        [HttpPost]
        [Route("StartGame")]
        public IActionResult StartGame([FromBody] EngineMoveRequest? request)
        {
            if (request is null || !IsSupportedEngine(request.Engine))
                return BadRequest("A supported chess engine is required.");

            if (request.Engine == "stockfish" && !request.FullStrength && !StockfishHelper.IsSupportedElo(request.Elo))
                return BadRequest("Elo must be between 1320 and 3190.");
            if (request.Engine == "leela" && !IsSupportedLeelaMoveTime(request.LeelaMoveTimeMs))
                return BadRequest("Leela search time must be one of the supported presets.");

            return Json(200);
        }

        [HttpPost]
        [Route("MakeMoveWithFEN")]
        public async Task<IActionResult> MakeMoveWithFEN([FromBody] EngineMoveRequest? request)
        {
            if (request is null || string.IsNullOrWhiteSpace(request.FenString))
                return BadRequest("A FEN position is required.");

            if (!IsSupportedEngine(request.Engine))
                return BadRequest("A supported chess engine is required.");

            if (request.Engine == "stockfish" && !request.FullStrength && !StockfishHelper.IsSupportedElo(request.Elo))
                return BadRequest("Elo must be between 1320 and 3190.");
            if (request.Engine == "leela" && !IsSupportedLeelaMoveTime(request.LeelaMoveTimeMs))
                return BadRequest("Leela search time must be one of the supported presets.");

            var result = await AnalyzeAsync(request);
            return Json(result);
        }

        [HttpPost]
        [Route("GenerateCommentary")]
        public async Task<IActionResult> GenerateCommentary([FromBody] CommentaryRequest? request, CancellationToken cancellationToken)
        {
            if (request is null || string.IsNullOrWhiteSpace(request.Move) || request.Move.Length > 40 ||
                request.Evaluation?.Length > 40 || request.GameState?.Length > 80)
                return BadRequest("Commentary input is invalid or too long.");

            var commentary = await commentaryService.GenerateAsync(request, cancellationToken);
            return Json(new CommentaryResponse { Commentary = commentary });
        }

        [HttpPost]
        [Route("EvaluatePosition")]
        public async Task<IActionResult> EvaluatePosition([FromBody] EngineMoveRequest? request)
        {
            if (request is null || string.IsNullOrWhiteSpace(request.FenString))
                return BadRequest("A FEN position is required.");

            if (!IsSupportedEngine(request.Engine))
                return BadRequest("A supported chess engine is required.");

            if (request.Engine == "stockfish" && !request.FullStrength && !StockfishHelper.IsSupportedElo(request.Elo))
                return BadRequest("Elo must be between 1320 and 3190.");
            if (request.Engine == "leela" && !IsSupportedLeelaMoveTime(request.LeelaMoveTimeMs))
                return BadRequest("Leela search time must be one of the supported presets.");

            var result = await AnalyzeAsync(request);
            return Json(result);
        }

        [HttpPost]
        [Route("ShowBestMove")]
        public async Task<IActionResult> ShowBestMove([FromBody] EngineMoveRequest? request)
        {
            if (request is null || string.IsNullOrWhiteSpace(request.FenString))
                return BadRequest("A FEN position is required.");

            if (!IsSupportedEngine(request.Engine))
                return BadRequest("A supported chess engine is required.");

            if (request.Engine == "stockfish" && !request.FullStrength && !StockfishHelper.IsSupportedElo(request.Elo))
                return BadRequest("Elo must be between 1320 and 3190.");
            if (request.Engine == "leela" && !IsSupportedLeelaMoveTime(request.LeelaMoveTimeMs))
                return BadRequest("Leela search time must be one of the supported presets.");

            var result = await AnalyzeAsync(request);
            return Json(result);
        }

        private static bool IsSupportedEngine(string engine)
        {
            return engine is "stockfish" or "leela";
        }

        private static bool IsSupportedLeelaMoveTime(int moveTimeMs)
        {
            return moveTimeMs is 250 or 500 or 1000 or 2000 or 4000;
        }

        private Task<EngineAnalysisResponse> AnalyzeAsync(EngineMoveRequest request)
        {
            return request.Engine == "leela"
                ? serviceProvider.GetRequiredService<LeelaChessHelper>().AnalyzeAsync(request.FenString!, request.LeelaMoveTimeMs)
                : serviceProvider.GetRequiredService<StockfishHelper>().MakeMoveWithFEN(request.FenString!, request.Elo, request.FullStrength);
        }


        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public IActionResult Error()
        {
            return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
        }
    }
}
