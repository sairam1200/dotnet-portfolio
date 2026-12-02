using System.Net;
using System.Text;

namespace MyPortforlioWebsite.Services;

internal static class GeminiTransport
{
    public static async Task<HttpResponseMessage?> GenerateAsync(HttpClient client, string model,
        string key, string json, CancellationToken budget)
    {
        // Only model generation is retried. Email delivery has separate semantics.
        foreach (var target in new[] { model, "gemini-flash-lite-latest" })
        {
            using var attempt = CancellationTokenSource.CreateLinkedTokenSource(budget);
            attempt.CancelAfter(TimeSpan.FromSeconds(16));
            using var call = new HttpRequestMessage(HttpMethod.Post,
                $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(target)}:generateContent");
            call.Headers.Add("x-goog-api-key", key);
            call.Content = new StringContent(json, Encoding.UTF8, "application/json");
            var delay = TimeSpan.FromMilliseconds(Random.Shared.Next(200, 500));
            try
            {
                var response = await client.SendAsync(call, attempt.Token);
                if (response.StatusCode is not (HttpStatusCode.RequestTimeout or HttpStatusCode.TooManyRequests
                    or HttpStatusCode.InternalServerError or HttpStatusCode.BadGateway
                    or HttpStatusCode.ServiceUnavailable or HttpStatusCode.GatewayTimeout))
                    return response;
                var retry = response.Headers.RetryAfter;
                var wait = retry?.Delta ?? retry?.Date - DateTimeOffset.UtcNow;
                response.Dispose();
                if (wait > TimeSpan.FromSeconds(2)) return null;
                if (wait > delay) delay = wait.Value;
            }
            catch (OperationCanceledException) when (!budget.IsCancellationRequested) { }
            catch (HttpRequestException) when (!budget.IsCancellationRequested) { }
            if (target == "gemini-flash-lite-latest" && model != target) break;
            await Task.Delay(delay, budget);
        }
        return null;
    }
}
