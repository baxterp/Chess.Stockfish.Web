using Chess.StockfishPlayer.Web.Models;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;
using Chess.StockfishPlayer.Web.Helpers;
using Chess.StockfishPlayer.Web.Services;


namespace Chess.StockfishPlayer.Web.Controllers
{
    
    public class HomeController : Controller
    {
        private readonly StockfishHelper stockfishHelper;
        private readonly OpenAiCommentaryService commentaryService;
        public HomeController(StockfishHelper stockfishHelper, OpenAiCommentaryService commentaryService)
        {
            this.stockfishHelper = stockfishHelper;
            this.commentaryService = commentaryService;
        }

        [Route("")]
        public async Task<IActionResult> Index()
        {
            return await Task.Run(() => View());
        }

        [HttpPost]
        [Route("StartGame")]
        public IActionResult StartGame([FromBody] string? elo)
        {
            var isFullStrength = string.Equals(elo, "full", StringComparison.OrdinalIgnoreCase);
            if (!isFullStrength && (!int.TryParse(elo, out var eloRating) || !StockfishHelper.IsSupportedElo(eloRating)))
                return BadRequest("Elo must be between 1320 and 3190.");

            return Json(200);
        }

        [HttpPost]
        [Route("MakeMoveWithFEN")]
        public async Task<IActionResult> MakeMoveWithFEN([FromBody] EngineMoveRequest? request)
        {
            if (request is null || string.IsNullOrWhiteSpace(request.FenString))
                return BadRequest("A FEN position is required.");

            if (!request.FullStrength && !StockfishHelper.IsSupportedElo(request.Elo))
                return BadRequest("Elo must be between 1320 and 3190.");

            var result = await stockfishHelper.MakeMoveWithFEN(request.FenString, request.Elo, request.FullStrength);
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

            if (!request.FullStrength && !StockfishHelper.IsSupportedElo(request.Elo))
                return BadRequest("Elo must be between 1320 and 3190.");

            var result = await stockfishHelper.MakeMoveWithFEN(request.FenString, request.Elo, request.FullStrength);
            return Json(result);
        }

        [HttpPost]
        [Route("ShowBestMove")]
        public async Task<IActionResult> ShowBestMove([FromBody] EngineMoveRequest? request)
        {
            if (request is null || string.IsNullOrWhiteSpace(request.FenString))
                return BadRequest("A FEN position is required.");

            if (!request.FullStrength && !StockfishHelper.IsSupportedElo(request.Elo))
                return BadRequest("Elo must be between 1320 and 3190.");

            var result = await stockfishHelper.MakeMoveWithFEN(request.FenString, request.Elo, request.FullStrength);
            return Json(result);
        }


        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public IActionResult Error()
        {
            return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
        }
    }
}
