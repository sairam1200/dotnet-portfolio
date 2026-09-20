param(
    [string]$BaseUrl = "http://127.0.0.1:5173",
    [string]$Session = "portfolio-performance"
)

$code = @"
async (page) => {
  const routes = ['/', '/Summary', '/Experience', '/Projects', '/Education', '/Certifications', '/Contact', '/Privacy', '/Error'];
  await page.setViewportSize({ width: 1440, height: 1000 });
  const results = [];
  for (const route of routes) {
    const url = '$BaseUrl' + route;
    await page.goto(url, { waitUntil: 'load' });
    const samples = [];
    for (let i = 0; i < 5; i++) {
      await page.goto(url, { waitUntil: 'load' });
      samples.push(await page.evaluate(() => +performance.getEntriesByType('navigation')[0].loadEventEnd.toFixed(2)));
    }
    samples.sort((a, b) => a - b);
    results.push({ route, p50: samples[2], max: samples[4], samples, pass: samples[4] < 50 });
  }
  return { gate: results.every(result => result.pass), results };
}
"@
$code = ($code -replace "\r?\n", " ").Trim()

$cli = @("--yes", "--package", "@playwright/cli", "playwright-cli", "-s=$Session")

& npx @cli open $BaseUrl
if ($LASTEXITCODE -ne 0) {
    throw "Playwright browser startup failed with exit code $LASTEXITCODE"
}

try {
    & npx @cli run-code $code
    if ($LASTEXITCODE -ne 0) {
        throw "Playwright performance measurement failed with exit code $LASTEXITCODE"
    }
}
finally {
    & npx @cli close | Out-Null
}
