import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await page.fill("#username", username);
  await page.fill("#password", "e2e-password");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/\/dashboard/);
}

const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("TRE4 flow: Test menu, 7 tests, 150 questions, submit, next test unlocked", async ({ page, isMobile }, info) => {
  await login(page, `e2e-${info.project.name}`);
  if (isMobile) {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.locator("#mobile-nav").getByRole("link", { name: /TRE4 Full Length Test/ }).click();
  } else {
    await page.getByRole("button", { name: "Test", exact: true }).click();
    await page.getByRole("menu", { name: "Tests" }).getByRole("menuitem", { name: /TRE4 Full Length Test/ }).click();
  }
  await expect(page).toHaveURL(/\/tre4$/);
  await expect(page.getByRole("heading", { name: "TRE4 Full Length Tests" })).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("list.png") });

  // Test 2 is locked at first, even by URL
  await page.goto("/tre4/2");
  await expect(page).toHaveURL(/\/tre4$/);

  await page.getByRole("link", { name: "Start test" }).first().click();
  await expect(page.getByRole("heading", { name: /Question 1 of 150/ })).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(5);
  await page.getByRole("radio").first().click();
  await page.getByRole("button", { name: "Save & Next" }).click();
  await expect(page.getByRole("heading", { name: /Question 2 of 150/ })).toBeVisible();
  await page.getByRole("tab", { name: /Computer Science/ }).click();
  await expect(page.getByRole("heading", { name: /Question 71 of 150/ })).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("question.png") });

  await page.getByRole("button", { name: "Submit" }).first().click();
  await page.getByRole("button", { name: "Submit test" }).click();
  await expect(page).toHaveURL(/\/tre4\/1\/result$/);
  await expect(page.getByRole("link", { name: "Back to TRE4 Full Length Tests" }).first()).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);

  await page.goto("/tre4/2");
  await expect(page).toHaveURL(/\/tre4\/2$/);
});
