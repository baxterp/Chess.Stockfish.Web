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
        public async Task<IActionResult> StartGame([FromBody] string? difficulty)
        {
            if (!int.TryParse(difficulty, out var skillLevel) || skillLevel is < 0 or > 20)
                return BadRequest("Difficulty must be a number from 0 to 20.");

            await stockfishHelper.StartGame(skillLevel);
            return Json(200);
        }

        [HttpPost]
        [Route("MakeMoveWithFEN")]
        public async Task<IActionResult> MakeMoveWithFEN([FromBody] string? fenString)
        {
            if (string.IsNullOrWhiteSpace(fenString))
                return BadRequest("A FEN position is required.");

            var result = await stockfishHelper.MakeMoveWithFEN(fenString);

            if (!string.IsNullOrEmpty(result))
                return Json(result);
            else
                return Json(null);
        }

        [HttpPost]
        [Route("ShowBestMove")]
        public async Task<IActionResult> ShowBestMove([FromBody] string? fenString)
        {
            if (string.IsNullOrWhiteSpace(fenString))
                return BadRequest("A FEN position is required.");

            var result = await stockfishHelper.MakeMoveWithFEN(fenString);
            return Json(result);
        }


        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public IActionResult Error()
        {
            return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
        }
    }
}
