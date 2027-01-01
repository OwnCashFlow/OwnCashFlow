import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

test("the owner sets up the app and adds a member, who sees no owner actions", async ({
  page: owner,
  browser,
}) => {
  await signIn(owner, "owner", firstOwnerPassword());
  await replacePassword(owner, "invented owner password");

  await expect(
    owner.getByRole("heading", { name: "Set up your household" }),
  ).toBeVisible();
  await owner.getByLabel("Your name").fill("Sam");
  await owner.getByLabel("Household name").fill("Test household");
  await owner.getByRole("combobox", { name: "Base currency" }).tap();
  await owner.getByRole("option", { name: "EUR – Euro" }).tap();
  await owner.getByRole("button", { name: "Finish" }).click();
  await confirmLogNotice(owner, /only you can see/);

  // Only the whole app proves that the preselected language of the page reaches the starter categories.
  await openFromMenu(owner, "Categories");
  await expect(owner.getByRole("listitem")).toHaveCount(12);
  await expect(owner.getByRole("listitem").first()).toHaveText("Clothing");

  await openMembers(owner);
  await expect(owner.getByRole("listitem")).toHaveCount(1);
  await owner.getByRole("button", { name: "Add member" }).click();
  await owner.getByLabel("Name", { exact: true }).fill("Alex");
  await owner.getByLabel("Username").fill("alex");
  await owner.getByRole("button", { name: "Add", exact: true }).click();
  const result = owner.getByRole("dialog", { name: "Password for Alex" });
  const memberPassword = await result.getByRole("code").innerText();
  await result.getByRole("button", { name: "Done" }).click();
  await expect(owner.getByRole("listitem")).toHaveCount(2);

  // Shares no cookies with the owner's, like a browser on another phone.
  const memberBrowser = await browser.newContext();
  const member = await memberBrowser.newPage();
  await switchLanguageThereAndBack(member);
  await signIn(member, "alex", memberPassword);
  await replacePassword(member, "invented member password");
  await confirmLogNotice(member, /^Sam, who owns this household/);
  await addTwoInARow(member);

  // Only the whole app proves that both see the same household.
  await owner.goto("/");
  await expect(owner.getByRole("listitem")).toHaveText([
    /Eating out.*Alex.*€39\.53.*CZK\s1,000\.00/,
    /Groceries/,
  ]);
  // Only the real app proves that the address without a month leads to one with it.
  await owner.getByRole("link", { name: "Entries" }).click();
  await expect(owner).toHaveURL(/\/entries\?month=\d{4}-\d{2}$/);
  await expect(owner.getByRole("listitem")).toHaveText([/Eating out/, /Groceries/]);
  await expect(owner.getByText("€82.63", { exact: true })).toBeVisible();
  await expect(owner.getByText("2 entries", { exact: true })).toBeVisible();

  await openFromTable(owner);
  await openFromMenu(owner, "Analysis");
  await filterAndOpenCategory(owner);
  await filterBesideResults(owner);
  await compareYears(owner);
  await openFromMenu(owner, "Entries");
  await editAndDeleteForeignEntry(owner);
  await analysePeriods(owner);
  await addWithEnter(owner);
  await addRefundAndIncome(owner);
  await analyseIncome(owner);

  await openMembers(member);
  await expect(member.getByRole("listitem")).toHaveText([/Sam/, /Alex/]);
  // The owner's page above proves that these roles and names find the actions.
  await expect(member.getByRole("button", { name: "Add member" })).toBeHidden();
  // Nothing but the menu in the header, so that later owner actions are noticed too.
  await expect(member.getByRole("button")).toHaveCount(1);

  // The menu offers the language too, and the choice outlasts loading the page again.
  await member.getByRole("button", { name: "Menu" }).click();
  await member.getByRole("menuitemradio", { name: "Українська" }).click();
  await expect(member.getByRole("button", { name: "Меню" })).toBeVisible();
  await expect(
    member.getByRole("heading", { name: "Учасники" }),
  ).toBeVisible();
  await member.reload();
  await member.getByRole("button", { name: "Меню" }).click();
  await member.getByRole("menuitemradio", { name: "English" }).click();
  await expect(member.getByRole("button", { name: "Menu" })).toBeVisible();

  await deleteGroceries(member);
  // The list was open before, so this also proves that the browser doesn't show an old copy of it.
  await openFromMenu(member, "Account");
  await member.getByLabel("Your name").fill("Robin");
  await member.getByRole("button", { name: "Save" }).click();
  await expect(member.getByRole("status")).toBeVisible();
  await openMembers(member);
  await expect(member.getByRole("listitem")).toHaveText([/Sam/, /Robin/]);

  expect((await member.goto("/log"))?.status()).toBe(404);
  await findDeletedInLog(owner, browser);
  await filterLog(owner);
  await useTwoFactor(member, "alex", "invented member password");
});

/** The backend logs it once, at the first start. scripts/e2e reads it there. */
function firstOwnerPassword() {
  const password = process.env.E2E_OWNER_PASSWORD;
  if (!password) {
    throw new Error("E2E_OWNER_PASSWORD is missing. Run scripts/e2e.");
  }
  return password;
}

async function signIn(page: Page, username: string, password: string) {
  await page.goto("/");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** On the sign-in page, before anyone has signed in. */
async function switchLanguageThereAndBack(page: Page) {
  await page.goto("/sign-in");
  await page.getByLabel("Username").fill("typed before");
  await page.getByRole("button", { name: "Українська" }).click();
  await expect(page.getByRole("button", { name: "Увійти" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "uk");
  await expect(page.getByLabel("Ім’я користувача")).toHaveValue("typed before");
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
}

async function replacePassword(page: Page, password: string) {
  await expect(
    page.getByRole("heading", { name: "Choose your own password" }),
  ).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Repeat new password").fill(password);
  await page.getByRole("button", { name: "Save" }).click();
}

/** Only the whole app proves that the backend remembers it. */
async function confirmLogNotice(page: Page, words: RegExp) {
  const heading = page.getByRole("heading", { name: "This app keeps a log" });
  await expect(heading).toBeVisible();
  await expect(page.getByText(words)).toBeVisible();
  // No other page can be opened before.
  await page.goto("/entries");
  await expect(page).toHaveURL(/\/log-notice$/);
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByText("No entries yet.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No entries yet.")).toBeVisible();
}

/** Only a real browser proves which button Enter uses, and that Save leads to a home page with the new entry. */
async function addWithEnter(page: Page) {
  await page.getByRole("link", { name: "OwnCashFlow" }).click();
  await page.getByRole("link", { name: "Add entry" }).click();
  await expect(page.getByLabel("Amount")).toBeFocused();
  await page.getByRole("button", { name: "Groceries" }).click();
  await page.getByLabel("Amount").fill("5");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText("Saved: Groceries, €5.00");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("listitem")).toHaveText([
    /Groceries.*Sam.*€5\.00/,
    /Groceries.*Alex.*€43\.10/,
  ]);

  // Neither going back to the page nor opening it again, as phones do with old tabs, confirms it again.
  await page.getByRole("link", { name: "Add entry" }).click();
  await expect(page.getByLabel("Amount")).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("status")).toBeHidden();
  await page.reload();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("status")).toBeHidden();
}

/** From the home page. Only the whole app proves that the backend takes both types and subtracts the refund. */
async function addRefundAndIncome(page: Page) {
  await page.getByRole("link", { name: "Add entry" }).click();
  await page.getByRole("button", { name: "Refund" }).click();
  await page.getByLabel("Amount").fill("3.10");
  await page.getByRole("button", { name: "Groceries" }).click();
  await page.getByLabel("Note").fill("Подарунок сім’ям");
  await page.getByRole("button", { name: "Save and add another" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved: Groceries, refund, +€3.10");

  await page.getByRole("button", { name: "Income" }).click();
  await page.getByLabel("Amount").fill("1980");
  await page.getByRole("button", { name: "Salary" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved: Salary, income, +€1,980.00");
  await page.getByRole("link", { name: "Entries" }).click();
  await expect(page.getByRole("listitem")).toHaveText([
    /Salary.*Sam.*\+€1,980\.00/,
    /Groceries · Refund.*Sam.*\+€3\.10/,
    /Groceries.*Sam.*€5\.00/,
    /Groceries.*Alex.*€43\.10/,
  ]);
  await expect(page.getByRole("definition")).toHaveText(["€1,980.00", "€45.00", "€1,935.00"]);
  await switchKindAndMonth(page);
  await downloadEntries(page);
  await searchInNotes(page);
}

/** From the spendings of the current month. Only the whole app proves that a browser saves the file of the backend, and that nobody else gets it. */
async function downloadEntries(page: Page) {
  const month = new URL(page.url()).searchParams.get("month")!;
  for (const [choice, name] of [
    ["These 3 entries", new RegExp(`^entries-${month}-01-to-${month}-\\d\\d\\.xlsx$`)],
    ["All entries", /^entries\.xlsx$/],
  ] as const) {
    await page.getByRole("button", { name: "Download" }).click();
    const saved = page.waitForEvent("download");
    await page.getByRole("button", { name: choice }).click();
    const download = await saved;
    expect(download.suggestedFilename()).toMatch(name);
    // Every Excel file is a ZIP archive.
    const file = await readFile(await download.path());
    expect(file.subarray(0, 2).toString()).toBe("PK");
    await expect(page.getByRole("dialog")).toBeHidden();
  }

  const stranger = await page.context().browser()!.newContext();
  const answer = await stranger.request.get(new URL("/entries/export?all=true", page.url()).href, {
    maxRedirects: 0,
  });
  expect(answer.status()).toBe(307);
  expect(answer.headers().location).toMatch(/\/sign-in$/);
  await stranger.close();
}

/** From the spendings of the current month. Only a real browser proves that Enter searches and what the field shows after Back. */
async function searchInNotes(page: Page) {
  const month = page.url();
  const field = page.getByRole("searchbox", { name: "Search in notes" });
  await page.getByRole("link", { name: "Previous month" }).click();
  await expect(page.getByText("No entries in this month.")).toBeVisible();
  const start = page.url();

  await field.fill("СІМ'Я");
  await field.press("Enter");
  await expect(page.getByRole("heading", { name: "“СІМ'Я” · All dates" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([/Groceries · Refund.*\+€3\.10/]);
  await expect(page.getByRole("definition")).toHaveText(["-€3.10"]);
  expect(new URL(page.url()).searchParams.get("search")).toBe("СІМ'Я");

  // Logs of proxies often contain this header, even when they leave out the rest of the address.
  const opened = page.waitForRequest(/\/entries\/[\w-]{36}/);
  await page.getByRole("link", { name: /Refund/ }).click();
  expect((await (await opened).allHeaders()).referer).toBe(new URL("/", start).href);
  await expect(page.getByLabel("Note")).toHaveValue("Подарунок сім’ям");
  await page.goBack();
  await expect(field).toHaveValue("СІМ'Я");

  // What is typed but not yet sent stays when only the kind changes.
  await field.fill("nothing like this");
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page).not.toHaveURL(/kind=/);
  await page.getByRole("button", { name: "Find" }).click();
  await expect(page.getByText("No entries found.")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(field).toHaveValue("СІМ'Я");
  await page.getByRole("link", { name: "End search" }).click();
  await expect(page).toHaveURL(start.replace("&kind=spending", ""));
  await expect(field).toHaveValue("");
  await page.goto(month);
  await expect(page.getByRole("listitem")).toHaveCount(3);
}

/**
 * From the entries of the current month. Only a real browser proves that neither of two quick clicks is lost, in
 * either order, and only the whole app proves that the backend understands the kind.
 */
async function switchKindAndMonth(page: Page) {
  const month = new URL(page.url()).searchParams.get("month")!;
  /** Holds back the answers for the list until both have been clicked. */
  async function clickBeforeAnswer(first: Locator, second: Locator) {
    let answer = () => {};
    const clicked = new Promise<void>((resolve) => (answer = resolve));
    await page.route(/\/entries\?/, async (route) => {
      await clicked;
      await route.continue();
    });
    await first.click();
    await second.click();
    // The route stays, because removing it could collide with the answer. From now on it holds back nothing.
    answer();
  }
  const income = page.getByRole("button", { name: "Income" });
  await clickBeforeAnswer(income, page.getByRole("link", { name: "Previous month" }));
  await expect(page).toHaveURL(/\/entries\?month=\d{4}-\d{2}&kind=income$/);
  await expect(page.getByText("No entries in this month.")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("month")).not.toBe(month);

  await clickBeforeAnswer(
    page.getByRole("link", { name: "Next month" }),
    page.getByRole("button", { name: "Spendings" }),
  );
  await expect(page).toHaveURL(new RegExp(`/entries\\?month=${month}&kind=spending$`));
  await expect(page.getByRole("listitem")).toHaveText([/Refund/, /€5\.00/, /€43\.10/]);
  await expect(page.getByRole("definition")).toHaveText(["€45.00"]);

  await income.click();
  await expect(page.getByRole("listitem")).toHaveText([/Salary/]);
  await page.goBack();
  await expect(page.getByRole("definition")).toHaveText(["€45.00"]);
}

/**
 * On a PC, where the filters are beside the results. Only a real browser proves that quick clicks on the switch, the
 * filters and the period all count, in any order, and that Back then leads to the period before.
 */
async function analyseIncome(page: Page) {
  await openFromMenu(page, "Analysis");
  await expect(page.getByRole("definition")).toHaveText(["€1,980.00", "€45.00", "€1,935.00"]);
  await expect(page.getByRole("listitem")).toHaveText([/Groceries.*€45\.00.*100\.0%/]);
  const phone = page.viewportSize()!;
  await page.setViewportSize({ width: 1024, height: 768 });
  const start = page.url();
  const panel = page.getByRole("complementary", { name: "Filters" });
  const income = page.getByRole("button", { name: "Income" });
  const sam = panel.getByRole("button", { name: "Sam" });
  /** Holds back the answers for the page until everything has been clicked. */
  async function clickBeforeAnswer(...clicks: Locator[]) {
    const before = page.url();
    let answer = () => {};
    const clicked = new Promise<void>((resolve) => (answer = resolve));
    await page.route(/\/analysis\?/, async (route) => {
      await clicked;
      await route.continue();
    });
    for (const click of clicks) {
      await click.click();
    }
    expect(page.url()).toBe(before);
    // The route stays, because removing it could collide with the answer. From now on it holds back nothing.
    answer();
  }

  // The panel offers the categories of the income before their results arrive.
  await clickBeforeAnswer(
    income,
    panel.getByRole("button", { name: "Salary" }),
    page.getByRole("link", { name: "Previous month" }),
  );
  await expect(page).toHaveURL(/\/analysis\?month=\d{4}-\d{2}&kind=income&category=[\w-]{36}$/);
  expect(new URL(page.url()).searchParams.get("month")).not.toBe(
    new URL(start).searchParams.get("month"),
  );
  await expect(page.getByText("No entries in this month.")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(start);
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/]);

  // The filters replace the address, but must not replace the step of the year.
  await clickBeforeAnswer(page.getByRole("button", { name: "Year" }), income, sam);
  await expect(page).toHaveURL(/\/analysis\?year=\d{4}&kind=income&member=[\w-]{36}$/);
  await expect(page.getByRole("listitem")).toHaveText([/Salary.*€1,980\.00/]);
  await page.goBack();
  await expect(page).toHaveURL(start);

  await page.getByRole("button", { name: "Custom" }).click();
  await expect(page.getByLabel("From")).toBeVisible();
  const custom = page.url();
  await page.getByLabel("From").fill("2020-01-01");
  await clickBeforeAnswer(page.getByRole("button", { name: "Show" }), sam);
  await expect(page).toHaveURL(/\/analysis\?from=2020-01-01&to=[\d-]{10}&member=[\w-]{36}$/);
  await page.goBack();
  await expect(page).toHaveURL(custom);

  await income.click();
  await page.getByRole("link", { name: /Salary/ }).click();
  await expect(page).toHaveURL(/\/entries\?from=.*&kind=income&category=[\w-]{36}$/);
  await expect(page.getByRole("definition")).toHaveText(["€1,980.00"]);
  await compareIncomeAndSpendings(page);
  await page.setViewportSize(phone);
}

/** On a PC. Only the whole app proves that the list behind a sum of the table has the same total. */
async function compareIncomeAndSpendings(page: Page) {
  await page.goto("/analysis/table?open=none");
  const rows = page.getByRole("row");
  await expect(rows).toHaveText([
    /^Category\d{4}Total$/,
    "Income",
    "Salary1,980.001,980.00",
    "Total1,980.001,980.00",
    "Spendings",
    "Groceries45.0045.00",
    "Total45.0045.00",
    "Difference1,935.001,935.00",
  ]);
  for (const [name, kind, totals] of [
    [/^Spendings, Total, \d{4}:/, "&kind=spending", ["€45.00"]],
    [/^Difference, \d{4}:/, "", ["€1,980.00", "€45.00", "€1,935.00"]],
  ] as const) {
    await page.getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`/entries\\?year=\\d{4}${kind}$`));
    await expect(page.getByRole("definition")).toHaveText([...totals]);
    await page.goBack();
    await expect(rows).toHaveCount(8);
  }

  await page
    .getByRole("complementary", { name: "Filters" })
    .getByRole("button", { name: "Salary" })
    .click();
  await page.getByRole("button", { name: "Overview" }).click();
  await expect(page).toHaveURL(/\/analysis\?month=\d{4}-\d{2}&kind=income&category=[\w-]{36}$/);
  await expect(page.getByRole("listitem")).toHaveText([/Salary.*€1,980\.00/]);
}

/**
 * The bank shows the rate the other way round. The backend has to agree with the preview.
 * Only a real browser proves the focus, that the list, opened by touch, doesn't bring up the keyboard,
 * and that Back leads to a home page with the new entries.
 */
async function addTwoInARow(page: Page) {
  await expect(page.getByText("No entries yet.")).toBeVisible();
  await page.getByRole("link", { name: "Add entry" }).click();
  await expect(page.getByLabel("Amount")).toBeFocused();
  await page.keyboard.type("43,10");
  await page.getByRole("button", { name: "Groceries" }).click();
  await page.getByRole("button", { name: "Save and add another" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved: Groceries, €43.10");
  await expect(page.getByLabel("Amount")).toBeFocused();
  await expect(page.getByLabel("Amount")).toHaveValue("");
  await expect(page.getByRole("status")).toBeInViewport();

  await page.keyboard.type("1000");
  await page.getByRole("combobox", { name: "Currency" }).tap();
  const list = page.getByRole("dialog", { name: "Currencies" });
  await expect(list.getByRole("option").first()).toHaveText("EUR – Euro");
  const search = list.getByPlaceholder("Search…");
  await expect(search).not.toBeFocused();
  await search.fill("koruna");
  await list.getByRole("option", { name: "CZK – Czech Koruna" }).tap();
  await page.getByRole("button", { name: "Switch direction" }).click();
  await page.getByLabel("Rate: 1 EUR in CZK").fill("25,30");
  await expect(page.getByText("= €39.53")).toBeVisible();
  await page.getByRole("button", { name: "Eating out" }).click();
  await page.getByRole("button", { name: "Save and add another" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved: Eating out, €39.53");
  // The page has got the new last rate, which must not replace anything.
  await expect(page.getByLabel("Rate: 1 EUR in CZK")).toHaveValue("25,30");
  await page.goBack();
  await expect(page.getByRole("listitem")).toHaveText([/Eating out/, /Groceries/]);
  await expect(page.getByRole("status")).toBeHidden();
}

/** On a PC. Only a real browser chooses the layout, and proves that the whole row is a link. */
async function openFromTable(page: Page) {
  const phone = page.viewportSize()!;
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Account", "Sign out"]);
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { name: "Last added" })).toBeVisible();

  const pages = page.getByRole("navigation");
  await pages.getByRole("link", { name: "Entries" }).click();
  await expect(page.getByRole("row")).toHaveText([
    /Date/,
    /Eating out.*Alex.*CZK\s1,000\.00.*€39\.53/,
    /Groceries.*Alex.*€43\.10/,
  ]);
  // Not the last row, which would win if the links covered more than their own row. Playwright expects
  // to hit the cell itself, so without force it refuses to click on the link that covers it.
  await page.getByRole("cell", { name: "€39.53" }).click({ force: true });
  await expect(page.getByLabel("Rate: 1 EUR in CZK")).toHaveValue("25.3");
  await page.setViewportSize(phone);
}

/** From the month. Only the whole app proves that saving and deleting lead back to it with the change. */
async function editAndDeleteForeignEntry(page: Page) {
  // Until the list arrives, the analysis is still there, and its category has the same name.
  await expect(page).toHaveURL(/\/entries\?month=\d{4}-\d{2}$/);
  await page.getByRole("link", { name: /Eating out/ }).click();
  await expect(page.getByLabel("Rate: 1 EUR in CZK")).toHaveValue("25.3");
  await page.getByLabel("Note").fill("Pizza");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/entries\?month=\d{4}-\d{2}$/);
  await expect(page.getByRole("listitem")).toHaveText([
    /Eating out.*Alex · Pizza.*€39\.53.*CZK\s1,000\.00/,
    /Groceries/,
  ]);

  await page.getByRole("link", { name: /Eating out/ }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog", { name: "Delete this spending?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page).toHaveURL(/\/entries\?month=\d{4}-\d{2}$/);
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/]);
}

/** Only the whole app proves that the backend understands the filters, and that Back leads to the analysis as it was. */
async function filterAndOpenCategory(page: Page) {
  await expect(page).toHaveURL(/\/analysis\?/);
  await page.getByRole("button", { name: "Filters" }).click();
  const filters = page.getByRole("dialog", { name: "Filters" });
  await filters.getByRole("button", { name: "Groceries" }).click();
  await filters.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/\/analysis\?month=\d{4}-\d{2}&category=[\w-]{36}$/);
  await expect(page.getByRole("listitem")).toHaveText([/Groceries.*€43\.10.*100\.0%/]);
  const analysis = page.url();
  await page.reload();
  await page.getByRole("link", { name: /Groceries/ }).click();
  await expect(page).toHaveURL(/\/entries\?month=\d{4}-\d{2}&kind=spending&category=[\w-]{36}$/);
  // The filter and the entry. The table for a PC, which is hidden, has the name too.
  await expect(
    page.getByText("Groceries", { exact: true }).filter({ visible: true }),
  ).toHaveCount(2);
  await expect(page.getByRole("listitem")).toHaveText([/Groceries.*Alex.*€43\.10/]);
  await page.goBack();
  await expect(page).toHaveURL(analysis);
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/]);
  // Going back also closes the dialog, whose choices were for the page before.
  await page.getByRole("button", { name: "Filters" }).click();
  await expect(filters).toBeVisible();
  await page.goBack();
  await expect(filters).toBeHidden();
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/, /Eating out/]);
}

/**
 * On a PC, from the analysis of the month. Only a real browser proves that the buttons react before the
 * results arrive, that quick clicks all count, and that Back leaves the page.
 */
async function filterBesideResults(page: Page) {
  const phone = page.viewportSize()!;
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByRole("button", { name: "Filters" })).toBeHidden();
  const pages = page.getByRole("navigation");
  await pages.getByRole("link", { name: "Categories" }).click();
  await expect(page.getByRole("heading", { name: "Categories" })).toBeVisible();
  await pages.getByRole("link", { name: "Analysis" }).click();
  await expect(page).toHaveURL(/\/analysis\?month=\d{4}-\d{2}$/);
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/, /Eating out/]);

  const panel = page.getByRole("complementary", { name: "Filters" });
  const eatingOut = panel.getByRole("button", { name: "Eating out" });
  const groceries = panel.getByRole("button", { name: "Groceries" });
  const alex = panel.getByRole("button", { name: "Alex" });
  // Holds back every answer for the page, until all buttons have been clicked.
  let answer = () => {};
  const clicked = new Promise<void>((resolve) => (answer = resolve));
  await page.route(/\/analysis\?/, async (route) => {
    await clicked;
    await route.continue();
  });
  await eatingOut.click();
  await groceries.click();
  await alex.click();
  await eatingOut.click();
  await expect(eatingOut).toHaveAttribute("aria-pressed", "false");
  await expect(groceries).toHaveAttribute("aria-pressed", "true");
  await expect(alex).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("listitem")).toHaveCount(2);
  answer();
  await expect(page).toHaveURL(
    /\/analysis\?month=\d{4}-\d{2}&category=[\w-]{36}&member=[\w-]{36}$/,
  );
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/]);
  await expect(groceries).toHaveAttribute("aria-pressed", "true");
  await page.unroute(/\/analysis\?/);
  // The panel already shows them.
  const remove = page.getByRole("link", { name: "Remove filters" });
  await expect(remove).toBeHidden();

  // The buttons follow the address, also to another period and back.
  await page.getByRole("button", { name: "Year" }).click();
  await expect(page.getByRole("heading", { name: /^\d{4}$/ })).toBeVisible();
  await expect(groceries).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(panel.locator("[aria-pressed=true]")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/analysis\?month=/);
  await expect(groceries).toHaveAttribute("aria-pressed", "true");
  await expect(alex).toHaveAttribute("aria-pressed", "true");

  await page.locator(".recharts-bar-rectangle path").hover();
  await expect(page.locator(".recharts-tooltip-wrapper")).toHaveText(
    /^\w{3} \d{1,2} \w+€43\.10$/,
  );

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Categories" })).toBeVisible();

  // The panel has no button for it, so the line has to say why there are no entries.
  await page.goto("/analysis?year=2025&category=00000000-0000-7000-8000-0000000000ff");
  await expect(page.getByText("Unknown category")).toBeVisible();
  await expect(remove).toBeVisible();
  await page.setViewportSize(phone);
}

/**
 * On a PC. Only a real browser hides the switch on a phone and proves that a click on a filter counts before
 * its results arrive, and only the whole app proves the sums.
 */
async function compareYears(page: Page) {
  const phone = page.viewportSize()!;
  await openFromMenu(page, "Analysis");
  await expect(page.getByRole("listitem")).toHaveCount(2);
  const table = page.getByRole("button", { name: "Table", exact: true });
  await expect(table).toBeHidden();
  await page.setViewportSize({ width: 1024, height: 768 });
  const panel = page.getByRole("complementary", { name: "Filters" });
  // Holds back the filtered overview until the table is open.
  let answer = () => {};
  const opened = new Promise<void>((resolve) => (answer = resolve));
  await page.route(/\/analysis\?/, async (route) => {
    await opened;
    await route.continue();
  });
  await panel.getByRole("button", { name: "Groceries" }).click();
  await table.click();
  await expect(page).toHaveURL(/\/analysis\/table\?category=[\w-]{36}$/);
  answer();
  await expect(page.getByRole("row")).toHaveText([
    /^Category\d{4}Jan.*Dec.*Total$/,
    "Spendings",
    "Groceries43.1043.1043.10",
    "Total43.1043.1043.10",
  ]);
  await page.unroute(/\/analysis\?/);
  await panel.getByRole("button", { name: "Clear" }).click();
  await expect(page).toHaveURL(/\/analysis\/table$/);
  await expect(page.getByRole("row")).toHaveText([
    /^Category/,
    "Spendings",
    "Groceries43.1043.1043.10",
    "Eating out39.5339.5339.53",
    "Total82.6382.6382.63",
  ]);
  await openYearsAndEntries(page, panel);
  await returnToScrolledTable(page);
  await page.getByRole("button", { name: "Overview" }).click();
  await expect(page).toHaveURL(/\/analysis\?month=\d{4}-\d{2}$/);
  await page.setViewportSize(phone);
}

/**
 * In the table, with the current year open. Only the real app proves that opening a year loads nothing and doesn't
 * lose a filter clicked just before, that the list has the sum of the cell, and that Back shows the same table.
 */
async function openYearsAndEntries(page: Page, panel: Locator) {
  const year = page.getByRole("button", { name: /^\d{4}$/ });
  await expect(year).toHaveAttribute("aria-expanded", "true");
  const requests: string[] = [];
  /** Tables that Next.js loads ahead, as it does by itself for links with a new address. */
  const loadedAhead: string[] = [];
  page.on("request", (request) => {
    requests.push(request.url());
    if (
      request.headers()["next-router-prefetch"] &&
      request.url().includes("/analysis/table")
    ) {
      loadedAhead.push(request.url());
    }
  });
  await year.click();
  await expect(page).toHaveURL(/\/analysis\/table\?open=none$/);
  await expect(page.getByRole("row").first()).toHaveText(/^Category\d{4}Total$/);
  expect(requests).toEqual([]);

  /** Holds back the answers for the table until everything has been clicked. */
  async function clickBeforeAnswer(click: () => Promise<void>) {
    let answer = () => {};
    const clicked = new Promise<void>((resolve) => (answer = resolve));
    await page.route(/\/analysis\/table/, async (route) => {
      await clicked;
      await route.continue();
    });
    await click();
    // The route stays, because removing it could collide with the answer. From now on it holds back nothing.
    answer();
  }

  await clickBeforeAnswer(async () => {
    await panel.getByRole("button", { name: "Eating out" }).click();
    await year.click();
    await expect(year).toHaveAttribute("aria-expanded", "true");
  });
  await expect(page).toHaveURL(
    /\/analysis\/table\?open=\d{4}&category=[\w-]{36}$/,
  );
  await expect(page.getByRole("row")).toHaveText([
    /^Category\d{4}Jan/,
    "Spendings",
    "Eating out39.5339.5339.53",
    "Total39.5339.5339.53",
  ]);
  await panel.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("row")).toHaveCount(5);
  await expect(page).toHaveURL(/\/analysis\/table\?open=\d{4}$/);

  // The same in a small window, with the dialog and the line that names the filters.
  const pc = page.viewportSize()!;
  await page.setViewportSize({ width: 412, height: 839 });
  await clickBeforeAnswer(async () => {
    await page.getByRole("button", { name: "Filters" }).click();
    const filters = page.getByRole("dialog", { name: "Filters" });
    await filters.getByRole("button", { name: "Eating out" }).click();
    await filters.getByRole("button", { name: "Apply" }).click();
    await year.click();
  });
  await expect(page).toHaveURL(
    /\/analysis\/table\?open=none&category=[\w-]{36}$/,
  );
  await expect(page.getByRole("row")).toHaveCount(4);
  await clickBeforeAnswer(async () => {
    await page.getByRole("link", { name: "Remove filters" }).click();
    await year.click();
  });
  await expect(page).toHaveURL(/\/analysis\/table\?open=\d{4}$/);
  await expect(page.getByRole("row")).toHaveCount(5);
  await page.setViewportSize(pc);
  const table = page.url();
  await page
    .getByRole("link", { name: /^Spendings, Eating out, [A-Z][a-z]+ \d{4}: 39\.53$/ })
    .click();
  await expect(page).toHaveURL(
    /\/entries\?month=\d{4}-\d{2}&kind=spending&category=[\w-]{36}$/,
  );
  await expect(page.getByText("1 entry", { exact: true })).toBeVisible();
  await expect(page.getByRole("row")).toHaveText([/^Date/, /Eating out.*€39\.53/]);
  await page.goBack();
  await expect(page).toHaveURL(table);
  await expect(page.getByRole("row")).toHaveCount(5);
  await expect(year).toHaveAttribute("aria-expanded", "true");
  // Loading ahead starts a moment after a change, so only the end shows that no step did it.
  expect(loadedAhead).toEqual([]);
}

/**
 * In the table, with a year open, which is then too wide for the window. Only a real browser scrolls. Back shows the
 * same months, and a table opened anew starts at the left.
 */
async function returnToScrolledTable(page: Page) {
  const table = page.locator("[data-slot=table-container]");
  const scrolled = () => table.evaluate((area) => area.scrollLeft);
  await table.evaluate((area) => area.scrollTo({ left: area.scrollWidth }));
  const before = await scrolled();
  expect(before).toBeGreaterThan(0);
  // The sum of all years is always in view, so the click itself scrolls nothing.
  const row = page.getByRole("row", { name: /^Eating out/ });
  await row.getByRole("link").last().click();
  await expect(page.getByText("1 entry", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(row).toBeVisible();
  expect(await scrolled()).toBe(before);

  // Scrolled back and left in another way, so the position from before no longer counts.
  await table.evaluate((area) => area.scrollTo({ left: 0 }));
  await page.getByRole("button", { name: "Overview" }).click();
  await expect(page).toHaveURL(/\/analysis\?month=/);
  await page.goBack();
  await expect(row).toBeVisible();
  expect(await scrolled()).toBe(0);

  await page.getByRole("button", { name: "Overview" }).click();
  await expect(page).toHaveURL(/\/analysis\?month=/);
  await page.getByRole("button", { name: "Table", exact: true }).click();
  await expect(row).toBeVisible();
  expect(await scrolled()).toBe(0);
}

/** Only the real app proves that switching changes the address, and that Back and reloading follow it. */
async function analysePeriods(page: Page) {
  await openFromMenu(page, "Analysis");
  await expect(page).toHaveURL(/\/analysis\?month=\d{4}-\d{2}$/);
  await expect(page.getByText("1 entry", { exact: true })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([/Groceries.*€43\.10.*100\.0%/]);
  // Only a real browser draws the chart. Days with nothing spent have no column.
  const column = page.locator(".recharts-bar-rectangle path");
  await expect(column).toHaveCount(1);
  // At the line that marks the highest column.
  await expect(
    page.locator("[data-slot=chart]").getByText("€43.10"),
  ).toBeVisible();
  await column.click();
  await expect(page.locator(".recharts-tooltip-wrapper")).toHaveText(
    /^\w{3} \d{1,2} \w+€43\.10$/,
  );

  await page.getByRole("button", { name: "Year" }).click();
  await expect(page).toHaveURL(/\/analysis\?year=\d{4}$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: /^\d{4}$/ })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/]);
  await page.goBack();
  await expect(page).toHaveURL(/\/analysis\?month=\d{4}-\d{2}$/);
  await expect(page.getByRole("button", { name: "Month" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // The fields are filled in with the month. Only a real browser proves that they lead to the address and follow it.
  await page.getByRole("button", { name: "Custom" }).click();
  await expect(page.getByLabel("From")).toHaveValue(/^\d{4}-\d{2}-01$/);
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/]);
  const lastDay = await page.getByLabel("To", { exact: true }).inputValue();
  await page.getByLabel("To", { exact: true }).fill("2001-01-01");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(
    page.getByText("The end of the range must not be before its start."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/analysis\?from=\d{4}-\d{2}-01&to=2001-01-01$/);
  await expect(page.getByLabel("To", { exact: true })).toHaveValue("2001-01-01");
  // Changed but not shown, so going back has to undo it.
  await page.getByLabel("From").fill("2000-06-15");
  await page.goBack();
  await expect(page.getByLabel("From")).toHaveValue(/^\d{4}-\d{2}-01$/);
  await expect(page.getByLabel("To", { exact: true })).toHaveValue(lastDay);
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/]);
  // Removing the filters has to undo it too.
  await page.goto(`${page.url()}&category=none`);
  await expect(page.getByText("No entries in this period.")).toBeVisible();
  await page.getByLabel("From").fill("2000-06-15");
  await page.getByRole("link", { name: "Remove filters" }).click();
  await expect(page.getByRole("listitem")).toHaveText([/Groceries/]);
  await expect(page.getByLabel("From")).toHaveValue(/^\d{4}-\d{2}-01$/);
}

async function deleteGroceries(page: Page) {
  await openFromMenu(page, "Entries");
  await page.getByRole("link", { name: /Groceries.*Alex.*€43\.10/ }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/entries\?month=\d{4}-\d{2}$/);
}

/** The member has a new name since then, but the entry keeps the one it had. */
async function findDeletedInLog(page: Page, browser: Browser) {
  await openFromMenu(page, "Log");
  const actions = page.getByRole("listitem");
  await expect(actions.first()).toHaveText(/^Name changed.*Alex → Robin/);
  const second = actions.nth(1);
  const deleted = /^Spending deleted(\d{2}):(\d{2})RobinGroceries · €43\.10.*· Alex$/;
  await expect(second).toHaveText(deleted);

  // Only a real browser proves that the page takes over its time zone. This one is 5 hours and 45 minutes ahead.
  const [, hours, minutes] = deleted.exec((await second.textContent())!)!;
  const ahead = (Number(hours) * 60 + Number(minutes) + 345) % (24 * 60);
  const time = [Math.floor(ahead / 60), ahead % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  const nepal = await browser.newContext({
    timezoneId: "Asia/Kathmandu",
    storageState: await page.context().storageState(),
  });
  const pageInNepal = await nepal.newPage();
  await pageInNepal.goto("/log");
  await expect(pageInNepal.getByRole("listitem").nth(1)).toContainText(time);
  await nepal.close();
}

/** Only the whole app proves that the backend understands the filters, and that they survive Back and reloading. */
async function filterLog(page: Page) {
  const actions = page.getByRole("listitem");
  const all = await actions.count();
  await page.getByRole("button", { name: "Filters" }).click();
  const filters = page.getByRole("dialog", { name: "Filters" });
  await filters.getByRole("button", { name: "Entries deleted" }).click();
  await filters.getByRole("button", { name: "Robin" }).click();
  await filters.getByLabel("From").fill("2026-01-01");
  await filters.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(
    /\/log\?kind=entries-deleted&member=[\w-]{36}&from=2026-01-01$/,
  );
  await expect(actions.first()).toHaveText(/^Spending deleted/);
  await expect(actions.filter({ hasNotText: "Spending deleted" })).toHaveCount(0);
  await page.reload();
  await expect(actions.first()).toHaveText(/^Spending deleted/);
  await page.goBack();
  await expect(page).toHaveURL(/\/log$/);
  await expect(actions).toHaveCount(all);

  // On a PC, quick clicks all count, and the fields follow the address.
  const phone = page.viewportSize()!;
  await page.setViewportSize({ width: 1024, height: 768 });
  const panel = page.getByRole("complementary", { name: "Filters" });
  await panel.getByLabel("To").fill("2000-01-01");
  await panel.getByRole("button", { name: "Accounts" }).click();
  await panel.getByRole("button", { name: "Sign-ins" }).click();
  await expect(page).toHaveURL(/\/log\?kind=accounts&kind=sign-ins&to=2000-01-01$/);
  await expect(page.getByText("No actions match the filters.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/log$/);
  await expect(panel.getByLabel("To")).toHaveValue("");
  await page.goBack();
  await expect(panel.getByLabel("To")).toHaveValue("2000-01-01");
  await expect(panel.getByRole("button", { name: "Accounts", pressed: true })).toBeVisible();
  await page.setViewportSize(phone);
}

/** Only the whole app proves that the codes survive the new session, and that sign-in accepts a calculated code. */
async function useTwoFactor(page: Page, username: string, password: string) {
  await page.goto("/account");
  await page.getByRole("link", { name: "Turn on" }).click();
  // The account page before it has a field for the current password too.
  await expect(page.getByRole("heading", { name: "Turn on two-factor sign-in" })).toBeVisible();
  await page.getByLabel("Current password").fill(password);
  await page.getByRole("button", { name: "Continue" }).click();
  const link = page.getByRole("link", { name: "Open in the app" });
  const secret = new URL((await link.getAttribute("href"))!).searchParams.get("secret")!;
  await expect(page.getByRole("img", { name: "QR code for the authenticator app" })).toBeVisible();
  await page.getByLabel("Code from the app").fill(totp(secret));
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("heading", { name: "Two-factor sign-in is on" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(10);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("10 recovery codes left")).toBeVisible();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await signIn(page, username, password);
  // The next code, because each works only once. The app accepts it a little early.
  await page.getByLabel("Code from your authenticator app").fill(totp(secret, 1));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Add entry" })).toBeVisible();
}

/** Calculates what an authenticator app shows now, or some codes later (RFC 6238). */
function totp(secret: string, later = 0) {
  const bits = [...secret]
    .map((letter) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(letter).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + later));
  const hash = createHmac("sha1", key).update(step).digest();
  const number = hash.readUInt32BE(hash[hash.length - 1] & 0xf) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, "0");
}

async function openFromMenu(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("menuitem", { name }).click();
}

async function openMembers(page: Page) {
  await openFromMenu(page, "Members");
  await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
}
