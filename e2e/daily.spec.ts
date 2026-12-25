import { expect, test } from "@playwright/test";

test("Daily Question flow: start today's set, answer, submit, see the result", async ({ page }, info) => {
  await page.goto("/daily/test");
  await page.fill("#username", `e2e-${info.project.name}`);
  await page.fill("#password", "e2e-password");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/\/daily\/test$/);
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByText(/Question 1 of 25/).first()).toBeVisible();
  await page.getByRole("radio").first().click();
  await page.getByRole("button", { name: /Save & Next/ }).click();
  await expect(page.getByText(/Question 2 of 25/).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath("question.png") });

  await page.getByRole("button", { name: "Submit" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Submit/ }).click();
  await expect(page).toHaveURL(/\/daily\/result\?/);
  await expect(page.getByText("Data Structures & Algorithms").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
