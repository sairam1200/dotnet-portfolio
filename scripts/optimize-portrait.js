async page => {
  const sourceUrl = "http://127.0.0.1:8766/wwwroot/images/sairam-cyberpunk.png";
  await page.goto(sourceUrl);

  const downloadPromise = page.waitForEvent("download");
  await page.evaluate(async (url) => {
    const source = new Image();
    source.src = url;
    await source.decode();

    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 1200;
    canvas.getContext("2d", { alpha: false }).drawImage(source, 0, 0, 960, 1200);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.84),
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "sairam-cyberpunk.webp";
    link.click();
  }, sourceUrl);

  const download = await downloadPromise;
  await download.saveAs("wwwroot/images/sairam-cyberpunk.webp");
  return { suggestedFilename: download.suggestedFilename() };
}
