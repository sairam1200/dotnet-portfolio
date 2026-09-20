async page => {
  const baseUrl = "http://127.0.0.1:5173";
  const viewports = [
    { name: "desktop", width: 1440, height: 1000 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ];
  const modes = ["pencil", "forge"];
  const results = [];

  for (const mode of modes) {
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      const consoleErrors = [];
      const onConsole = (message) => {
        if (message.type() === "error") consoleErrors.push(message.text());
      };
      page.on("console", onConsole);

      const response = await page.goto(`${baseUrl}/?mode=${mode}`, {
        waitUntil: "networkidle",
      });
      await page.locator(".hero-title").waitFor({ state: "visible" });
      if (mode === "forge") {
        await page.evaluate(() =>
          document.querySelectorAll("[data-reveal]").forEach((element) =>
            element.classList.add("is-visible"),
          ),
        );
      }
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(mode === "forge" ? 850 : 60);

      const metrics = await page.evaluate(() => ({
        viewport: { width: innerWidth, height: innerHeight },
        document: {
          width: document.documentElement.scrollWidth,
          height: document.documentElement.scrollHeight,
          clientWidth: document.documentElement.clientWidth,
        },
        bodyClasses: document.body.className,
        heroImage: document.querySelector(".hero-portrait img")?.getAttribute("src"),
        heroImageComplete: document.querySelector(".hero-portrait img")?.complete,
        revealHidden: [...document.querySelectorAll("[data-reveal]")]
          .filter((element) => Number.parseFloat(getComputedStyle(element).opacity) <= 0.01)
          .length,
        orbitAnimation: getComputedStyle(document.querySelector(".orbit-link svg")).animationName,
      }));

      await page.screenshot({
        path: `output/playwright/final-${mode}-${viewport.name}.png`,
        fullPage: true,
      });
      page.off("console", onConsole);
      results.push({
        mode,
        viewport: viewport.name,
        status: response?.status(),
        overflow: metrics.document.width > metrics.document.clientWidth,
        consoleErrors,
        ...metrics,
      });
    }
  }

  return results;
}
