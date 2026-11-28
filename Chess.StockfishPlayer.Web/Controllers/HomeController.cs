using Chess.StockfishPlayer.Web.Models;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;
using Chess.StockfishPlayer.Web.Helpers;


namespace Chess.StockfishPlayer.Web.Controllers
{
    
    public class HomeController : Controller
    {
        private readonly StockfishHelper stockfishHelper;
        public HomeController(StockfishHelper stockfishHelper)
        {
            this.stockfishHelper = stockfishHelper;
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
