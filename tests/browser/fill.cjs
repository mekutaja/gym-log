module.exports = async (p) => {
  await p.waitForTimeout(450);
  await p.locator('.own-days .fx-cta').click();
  await p.locator('.day-bar').waitFor();
  const n = await p.locator('.day-bar [role=tab]').count();
  for (let i = 0; i < n; i++) {
    await p.locator('.day-bar [role=tab]').nth(i).click();
    await p.getByText('Fill it for me').click();
  }
  await p.locator('.day-bar [role=tab]').first().click();
  await p.evaluate(() => {
    document.querySelectorAll('.toast.undo').forEach((e) => e.remove());
    location.hash = '#/';
  });
  await p.waitForTimeout(150);
};
