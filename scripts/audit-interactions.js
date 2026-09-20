async page => {
  page.setDefaultTimeout(2500);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://127.0.0.1:5173/?mode=forge", { waitUntil: "load" });

  await page.locator(".navbar-toggler").click({ force: true });
  const menuOpen = await page.locator(".navbar-links").evaluate((element) =>
    element.classList.contains("is-open"),
  );
  await page.locator(".nav-close").click({ force: true });
  const menuClosed = await page.locator(".navbar-links").evaluate((element) =>
    !element.classList.contains("is-open"),
  );

  await page.locator("#chatToggle").click({ force: true });
  const chatOpen = await page.locator("#chatBox").evaluate((element) => !element.hidden);
  await page.locator("#chatClose").click({ force: true });
  const chatClosed = await page.locator("#chatBox").evaluate((element) => element.hidden);

  return { menuOpen, menuClosed, chatOpen, chatClosed };
}
