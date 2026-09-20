async page => {
  const routes = [
    "/", "/Summary", "/Experience", "/Projects", "/Education",
    "/Certifications", "/Contact", "/Privacy", "/Error",
  ];
  const modes = ["forge", "pencil"];
  const viewports = [
    { name: "desktop", width: 1440, height: 1000 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ];
  const failures = [];
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  for (const mode of modes) {
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      for (const route of routes) {
        const response = await page.goto(
          `http://127.0.0.1:5173${route}?mode=${mode}`,
          { waitUntil: "load" },
        );
        const state = await page.evaluate(() => ({
          heading: Boolean(document.querySelector("h1")),
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          brokenImages: [...document.images].filter((image) => !image.complete || image.naturalWidth === 0).length,
          chatbot: Boolean(document.querySelector("#chatToggle, .chat-toggle")),
        }));
        if (response?.status() !== 200 || !state.heading || state.overflow ||
            state.brokenImages > 0 || !state.chatbot) {
          failures.push({ route, mode, viewport: viewport.name, status: response?.status(), ...state });
        }
      }
    }
  }

  return {
    combinations: routes.length * modes.length * viewports.length,
    failures,
    consoleErrors,
  };
}
