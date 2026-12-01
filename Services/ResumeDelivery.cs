using System.ComponentModel;
using System.Net.Http.Headers;
using System.Net.Mail;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using ModelContextProtocol.Server;

namespace MyPortforlioWebsite.Services;

public sealed class ResumeDelivery(IConfiguration config, IWebHostEnvironment env, IHttpClientFactory clients, IMemoryCache cache)
{
    public const string EmailPrompt = "What email address should I send my résumé to?";
    private const string Sender = "sairamch10@gmail.com";
    private static readonly object LimitLock = new();

    [McpServerTool(Name = "request_resume_email", ReadOnly = false)]
    [Description("Ask the requester for their own email address. After they explicitly request delivery and supply it, send Sai Ram's résumé PDF to that one address. Omit email to get the prompt.")]
    public async Task<string> RequestResumeEmail(string? email = null, CancellationToken cancellationToken = default)
        => string.IsNullOrWhiteSpace(email) ? EmailPrompt : (await Deliver(email, cancellationToken)).Message;

    public async Task<(int Status, string Message)> Deliver(string email, CancellationToken ct)
    {
        email = email.Trim();
        if (email.Length > 254 || !email.All(c => char.IsAscii(c) && !char.IsControl(c)) ||
            !MailAddress.TryCreate(email, out var address) || address.Address != email || !address.Host.Contains('.'))
            return (400, "Enter one valid email address.");
        var clientId = config["GMAIL_CLIENT_ID"];
        var secret = config["GMAIL_CLIENT_SECRET"];
        var refresh = config["GMAIL_REFRESH_TOKEN"];
        if (new[] { clientId, secret, refresh }.Any(string.IsNullOrWhiteSpace))
            return (503, "Email delivery is unavailable. You can download the résumé here.");
        var path = Path.Combine(env.WebRootPath, "files", "Sairam-Chikkala-Resume.pdf");
        if (!File.Exists(path)) return (503, "The résumé attachment is unavailable.");
        lock (LimitLock)
        {
            var key = "recipient:" + email.ToLowerInvariant();
            if (cache.TryGetValue(key, out _) || cache.Get<int>("delivery-count") >= 10)
                return (429, "Please wait a minute before requesting another résumé.");
            cache.Set(key, true, TimeSpan.FromMinutes(1));
            cache.Set("delivery-count", cache.Get<int>("delivery-count") + 1, TimeSpan.FromMinutes(1));
        }
        try
        {
            var pdf = await File.ReadAllBytesAsync(path, ct);
            if (!pdf.AsSpan().StartsWith("%PDF-"u8)) return (503, "The résumé attachment is unavailable.");
            var client = clients.CreateClient("google");
            using var form = new FormUrlEncodedContent(new Dictionary<string,string> {
                ["client_id"] = clientId!, ["client_secret"] = secret!, ["refresh_token"] = refresh!, ["grant_type"] = "refresh_token"
            });
            using var auth = await client.PostAsync("https://oauth2.googleapis.com/token", form, ct);
            auth.EnsureSuccessStatusCode();
            using var token = JsonDocument.Parse(await auth.Content.ReadAsStringAsync(ct));
            var boundary = Guid.NewGuid().ToString("N");
            var mime = string.Join("\r\n", new[] {
                $"From: Sairam Chikkala <{Sender}>", $"To: {address.Address}", "Subject: Sairam Chikkala - requested resume",
                $"Date: {DateTimeOffset.UtcNow:r}", $"Message-ID: <{Guid.NewGuid():N}@gmail.com>",
                "MIME-Version: 1.0", $"Content-Type: multipart/mixed; boundary=\"{boundary}\"", "", $"--{boundary}",
                "Content-Type: text/plain; charset=utf-8", "", "Hello,", "", "Attached is the resume you requested from my portfolio.",
                "", "Sairam Chikkala", "", $"--{boundary}", "Content-Type: application/pdf; name=\"Sairam_Chikkala.pdf\"",
                "Content-Disposition: attachment; filename=\"Sairam_Chikkala.pdf\"", "Content-Transfer-Encoding: base64", "",
                Convert.ToBase64String(pdf, Base64FormattingOptions.InsertLineBreaks), $"--{boundary}--", ""
            });
            var raw = Convert.ToBase64String(Encoding.UTF8.GetBytes(mime)).TrimEnd('=').Replace('+','-').Replace('/','_');
            using var call = new HttpRequestMessage(HttpMethod.Post, $"https://gmail.googleapis.com/gmail/v1/users/{Sender}/messages/send");
            call.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token.RootElement.GetProperty("access_token").GetString());
            call.Content = JsonContent.Create(new { raw });
            using var sent = await client.SendAsync(call, ct);
            sent.EnsureSuccessStatusCode();
            return (200, $"Gmail accepted the résumé email to {email} with Sairam_Chikkala.pdf attached.");
        }
        catch (Exception e) when (!ct.IsCancellationRequested && e is HttpRequestException or TaskCanceledException or IOException or JsonException)
        {
            return (503, "Email delivery could not be confirmed. You can download the résumé here.");
        }
    }
}
