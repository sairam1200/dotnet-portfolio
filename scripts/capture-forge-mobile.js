async page => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const response = await page.goto("http://127.0.0.1:5173/?mode=forge", {
    waitUntil: "networkidle",
  });
  const reveals = page.locator("[data-reveal]");
  for (let index = 0; index < await reveals.count(); index += 1) {
    const item = reveals.nth(index);
    await item.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(90);
  }
  const principles = page.locator(".principles-track");
  for (const quote of await principles.locator("blockquote").all()) {
    await quote.evaluate((element) => {
      element.parentElement.scrollLeft = element.offsetLeft;
      element.scrollIntoView({ block: "center", inline: "center" });
    });
    await page.waitForTimeout(220);
  }
  await principles.evaluate((element) => { element.scrollLeft = 0; });
  await page.locator(".closing-cta").evaluate((element) =>
    scrollTo(0, element.offsetTop + 120),
  );
  await page.waitForTimeout(900);
  await page.waitForTimeout(700);

  const hidden = await page.locator("[data-reveal]:not(.is-visible)").evaluateAll((items) =>
    items.filter((item) => item.getBoundingClientRect().width > 0).length,
  );
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({
    path: "output/playwright/final-forge-mobile.png",
    fullPage: true,
  });

  return {
    status: response?.status(),
    hidden,
    errors,
    overflow:
      (await page.evaluate(() => document.documentElement.scrollWidth)) >
      (await page.evaluate(() => document.documentElement.clientWidth)),
  };
}
