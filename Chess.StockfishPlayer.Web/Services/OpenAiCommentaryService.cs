using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Chess.StockfishPlayer.Web.Models;
using DomainSecrestsStore.Client;

namespace Chess.StockfishPlayer.Web.Services
{
    public sealed class OpenAiCommentaryService
    {
        private const int MaximumCommentaryLength = 500;
        private readonly HttpClient httpClient;
        private readonly IConfiguration configuration;
        private readonly ISecretProvider secretProvider;
        private readonly ILogger<OpenAiCommentaryService> logger;

        public OpenAiCommentaryService(
            HttpClient httpClient,
            IConfiguration configuration,
            ISecretProvider secretProvider,
            ILogger<OpenAiCommentaryService> logger)
        {
            this.httpClient = httpClient;
            this.configuration = configuration;
            this.secretProvider = secretProvider;
            this.logger = logger;
            this.httpClient.BaseAddress = new Uri("https://api.openai.com/v1/");
            this.httpClient.Timeout = TimeSpan.FromSeconds(12);
        }

        public async Task<string?> GenerateAsync(CommentaryRequest request, CancellationToken cancellationToken)
        {
            string? apiKey;
            try
            {
                apiKey = await secretProvider.GetSecretAsync("OPENAI", cancellationToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogWarning(exception, "Failed to read the OPENAI secret from the secrets store.");
                return null;
            }

            if (string.IsNullOrWhiteSpace(apiKey))
                return null;

            var sarcasticCommentary = "Analyze only the current chess position, the latest move, and the supplied evaluation/game state. Give one concise, very sarcastic comment directed at the player's chess decision or on-board strategy. Explain the positional consequence when relevant, then deliver a sharp but playful jab at the player's move—not their personal traits or identity. Do not mention streamers, public figures, or unrelated topics. Do not invent moves, threats, or evaluation details beyond the supplied position data. Never use slurs, profanity, threats, or personal attacks. Return only the commentary, at most 50 words.";
            var seriousCommentary = "Analyze only the current chess position, the latest move, and the supplied evaluation/game state. Give one concise, very serious comment directed at the player's chess decision or on-board strategy. Explain the positional consequence when relevant, then deliver a sharp but thoughtful analysis of the player's move—not their personal traits or identity. Do not mention streamers, public figures, or unrelated topics. Do not invent moves, threats, or evaluation details beyond the supplied position data. Never use slurs, profanity, threats, or personal attacks. Return only the commentary, at most 50 words.";

            var model = configuration["OpenAI:Model"] ?? "gpt-5.2";
            using var message = new HttpRequestMessage(HttpMethod.Post, "responses");
            message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
            message.Content = JsonContent.Create(new
            {
                model,
                instructions = request.AddSarcasm ? sarcasticCommentary : seriousCommentary,
                input = $"Latest move: {Limit(request.Move, 40)}\nPosition evaluation: {Limit(request.Evaluation, 40)}\nGame state: {Limit(request.GameState, 80)}",
                max_output_tokens = 80
            });

            try
            {
                using var response = await httpClient.SendAsync(message, cancellationToken);
                if (!response.IsSuccessStatusCode)
                {
                    logger.LogWarning("OpenAI commentary request returned HTTP {StatusCode}.", (int)response.StatusCode);
                    return null;
                }

                await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
                using var json = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
                var commentary = ExtractOutputText(json.RootElement);
                if (string.IsNullOrWhiteSpace(commentary))
                    return null;

                commentary = commentary.Trim();
                return commentary.Length > MaximumCommentaryLength
                    ? commentary[..MaximumCommentaryLength]
                    : commentary;
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning("OpenAI commentary request timed out.");
                return null;
            }
            catch (HttpRequestException exception)
            {
                logger.LogWarning(exception, "OpenAI commentary request failed.");
                return null;
            }
            catch (JsonException exception)
            {
                logger.LogWarning(exception, "OpenAI commentary response was not valid JSON.");
                return null;
            }
        }

        private static string? ExtractOutputText(JsonElement root)
        {
            if (!root.TryGetProperty("output", out var output) || output.ValueKind != JsonValueKind.Array)
                return null;

            foreach (var item in output.EnumerateArray())
            {
                if (!item.TryGetProperty("content", out var content) || content.ValueKind != JsonValueKind.Array)
                    continue;

                foreach (var part in content.EnumerateArray())
                {
                    if (part.TryGetProperty("type", out var type) && type.GetString() == "output_text" &&
                        part.TryGetProperty("text", out var text) && text.ValueKind == JsonValueKind.String)
                        return text.GetString();
                }
            }

            return null;
        }

        private static string Limit(string? value, int maximumLength)
        {
            if (string.IsNullOrWhiteSpace(value))
                return "Not available";

            var normalized = value.Replace('\r', ' ').Replace('\n', ' ').Trim();
            return normalized.Length > maximumLength ? normalized[..maximumLength] : normalized;
        }
    }
}
