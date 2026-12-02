var builder = WebApplication.CreateBuilder(args);

var localSettings = Path.Combine(builder.Environment.ContentRootPath, ".env");
if (builder.Environment.IsDevelopment() && File.Exists(localSettings))
{
    // Read this one dotfile explicitly. The default content-root provider hides dotfiles.
    using var stream = File.OpenRead(localSettings);
    using var values = (ConfigurationRoot)new ConfigurationBuilder().AddIniStream(stream).Build();
    builder.Configuration.Sources.Insert(0, new Microsoft.Extensions.Configuration.Memory.MemoryConfigurationSource
    {
        InitialData = values.AsEnumerable()
    });
}

builder.Services.AddRazorPages();
builder.Services.AddControllers();
builder.Services.AddSingleton<MyPortforlioWebsite.Services.ResumeSearch>();
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<MyPortforlioWebsite.Services.ResumeDelivery>();
builder.Services.AddMcpServer().WithHttpTransport().WithTools<MyPortforlioWebsite.Services.ResumeSearch>()
    .WithTools<MyPortforlioWebsite.Services.ResumeDelivery>();
builder.Services.AddHttpClient("google", client => client.Timeout = TimeSpan.FromSeconds(25));
builder.Services.AddHttpClient("gemini", client => client.Timeout = TimeSpan.FromSeconds(60));
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("chat", http => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "local", _ => new() { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
});
builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
}

app.MapStaticAssets();
app.UseRateLimiter();
app.MapRazorPages()
   .WithStaticAssets();
app.MapControllers().RequireRateLimiting("chat");
app.MapMcp("/mcp");

app.Run();
