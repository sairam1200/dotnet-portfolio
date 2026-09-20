async page => {
  const viewports = [
    { name: "desktop", width: 1440, height: 1000 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ];
  const results = [];
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  for (const mode of ["forge", "pencil"]) {
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      const response = await page.goto(`http://127.0.0.1:5173/?mode=${mode}`, {
        waitUntil: "networkidle",
      });
      const expertise = page.locator(".expertise-section");
      await expertise.scrollIntoViewIfNeeded();
      await page.waitForTimeout(mode === "forge" ? 900 : 100);

      const first = await page.locator(".expertise-rings").evaluate((element) =>
        getComputedStyle(element).transform,
      );
      await page.waitForTimeout(650);
      const second = await page.locator(".expertise-rings").evaluate((element) =>
        getComputedStyle(element).transform,
      );
      const animation = await page.locator(".expertise-rings").evaluate((element) => ({
        name: getComputedStyle(element).animationName,
        state: getComputedStyle(element).animationPlayState,
      }));

      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        for (const element of document.querySelectorAll(".skip-link, #scrollToTop, #chatToggle, #chatBox")) {
          element.dataset.captureVisibility = element.style.visibility;
          element.style.visibility = "hidden";
        }
      });

      await expertise.screenshot({
        path: `output/playwright/expertise-${mode}-${viewport.name}.png`,
      });
      await page.evaluate(() => {
        for (const element of document.querySelectorAll(".skip-link, #scrollToTop, #chatToggle, #chatBox")) {
          element.style.visibility = element.dataset.captureVisibility ?? "";
          delete element.dataset.captureVisibility;
        }
      });
      await page.locator(".hero").screenshot({
        path: `output/playwright/hero-${mode}-${viewport.name}.png`,
      });

      results.push({
        mode,
        viewport: viewport.name,
        status: response?.status(),
        animation,
        transformChanged: first !== second,
        overflow: await page.evaluate(() =>
          document.documentElement.scrollWidth > document.documentElement.clientWidth,
        ),
      });
    }
  }

  return { results, errors };
}
