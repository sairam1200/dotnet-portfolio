async page => {
  const sourceUrl =
    "http://127.0.0.1:8765/c16923ed2fe3a9927a47de29fc50948e.webp";

  await page.setContent(`<!doctype html>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      * { box-sizing: border-box; }
      html, body { margin: 0; background: #020611; }
      img { display: block; width: 100%; height: auto; }
    </style>
    <img src="${sourceUrl}" alt="Portfolio reference">`);

  await page.locator("img").waitFor({ state: "visible" });

  const captures = [];
  const viewports = [
    { name: "desktop", width: 1440, height: 1000 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    const metrics = await page.locator("img").evaluate((image) => ({
      viewport: { width: innerWidth, height: innerHeight },
      natural: { width: image.naturalWidth, height: image.naturalHeight },
      rendered: {
        width: image.getBoundingClientRect().width,
        height: image.getBoundingClientRect().height,
      },
      document: {
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      },
    }));

    await page.screenshot({
      path: `output/playwright/source-${viewport.name}.png`,
      fullPage: true,
    });
    captures.push({ name: viewport.name, ...metrics });
  }

  return captures;
}
