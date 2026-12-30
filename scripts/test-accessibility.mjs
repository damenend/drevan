import assert from "node:assert/strict";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import {
  buildAccessibilityReport,
  publishAccessibilityReport,
} from "./accessibility-report.ts";
import {
  checkAccountAndNavigation,
  checkNavigationAndLayout,
  checkNativeSignup,
} from "./accessibility/account.mjs";
import { checkCrafting } from "./accessibility/crafting.mjs";
import { startBrowser } from "./accessibility/browser.mjs";
import {
  checkMaterialSales,
  checkBulkSales,
} from "./accessibility/commerce/bulk-sales.mjs";
import { checkCollectionReflow } from "./accessibility/commerce/collections.mjs";
import {
  checkSaleScreens,
  checkManualSales,
} from "./accessibility/commerce/manual-sales.mjs";
import { checkPurchaseCorrections } from "./accessibility/commerce/purchase-corrections.mjs";
import {
  checkPurchases,
  checkNativePurchases,
} from "./accessibility/commerce/purchases.mjs";
import {
  checkEquipmentProtection,
  checkAccessories,
  checkRangerEquipment,
} from "./accessibility/equipment.mjs";
import {
  checkDriftwater,
  checkNativeFishing,
  checkFishingBaseline,
} from "./accessibility/fishing/driftwater.mjs";
import { checkFishingJournal } from "./accessibility/fishing/journal.mjs";
import { checkFishingStock } from "./accessibility/fishing/stock.mjs";
import { startGame } from "./accessibility/fixture.mjs";
import { checkGearPreviews } from "./accessibility/gear-previews.mjs";
import { checkAptitudes, checkConclave } from "./accessibility/quarters.mjs";
import { checkHealing, checkRecovery } from "./accessibility/recovery.mjs";
import { checkRuinsDefeat } from "./accessibility/ruins/defeat.mjs";
import { checkRuinsEntry } from "./accessibility/ruins/entry.mjs";
import { checkRuinsExploration } from "./accessibility/ruins/exploration.mjs";
import { createRuinsLayout } from "./accessibility/ruins/layout.mjs";
import { createScan } from "./accessibility/scan.mjs";
import { checkTraining } from "./accessibility/training.mjs";

const htmlDirectory = process.env.DREVAN_A11Y_HTML_DIR
  ? path.resolve(process.env.DREVAN_A11Y_HTML_DIR)
  : null;
const reportPath = process.env.DREVAN_A11Y_REPORT
  ? path.resolve(process.env.DREVAN_A11Y_REPORT)
  : undefined;
const summaryPath = process.env.GITHUB_STEP_SUMMARY
  ? path.resolve(process.env.GITHUB_STEP_SUMMARY)
  : undefined;
const scans = [];
const violations = [];
let journeysComplete = false;

function publishReport(complete) {
  publishAccessibilityReport(
    buildAccessibilityReport(scans, violations, complete),
    reportPath,
    summaryPath,
  );
}

// Keep the game and browser alive through reporting, including partial runs.
await using cleanup = new AsyncDisposableStack();
try {
  // Remove the previous report so an interrupted run cannot leave stale results.
  if (reportPath) rmSync(reportPath, { force: true });
  if (htmlDirectory) mkdirSync(htmlDirectory, { recursive: true });
  const { base, applicationDatabase } = await startGame(cleanup);
  const { browser, context, page } = await startBrowser(cleanup);
  const scan = createScan({ page, base, scans, violations, htmlDirectory });

  // These journeys share one player. Later checks rely on earlier purchases, casts and expeditions.
  const session = { browser, context, page, base, applicationDatabase, scan };
  const ruins = createRuinsLayout(page);
  const form = await checkAccountAndNavigation(session);
  await checkAptitudes(session);
  await checkNavigationAndLayout(session);
  await checkPurchases(session);
  await checkEquipmentProtection(session);
  await checkSaleScreens(session);
  await checkHealing(session);
  const fishing = await checkDriftwater(session);
  await checkTraining(session);
  await checkRuinsEntry(session, ruins);
  await checkMaterialSales(session);
  await checkConclave(session);

  const signetName = await checkNativeJourneys(session, form, fishing, ruins);
  await checkRuinsDefeat(session, ruins);
  await checkAccessories(session, signetName);
  await checkCollectionReflow(session);
  await checkFishingJournal(session, htmlDirectory);

  const journey = { browser, base, applicationDatabase, form };
  if (process.env.DREVAN_F28A_BROWSER_OUTPUT) {
    await checkFishingBaseline(journey, fishing);
  }
  await checkRangerEquipment(session);
  await checkRecovery(session);

  await checkCrafting({ ...journey, scans, violations, htmlDirectory });

  // These independent accounts exercise additional interactions after the last axe scan.
  await checkPurchaseCorrections(journey);
  await checkBulkSales(journey);
  await checkManualSales(journey);
  await checkGearPreviews(journey);
  journeysComplete = true;
  try {
    publishReport(true);
  } finally {
    assert.deepEqual(violations, []);
  }
  console.log(
    `${scans.length} accessibility scans and browser interaction checks passed.`,
  );
} catch (error) {
  if (!journeysComplete) {
    try {
      publishReport(false);
    } catch (reportError) {
      console.error(
        "Could not publish the partial accessibility report",
        reportError,
      );
    }
  }
  throw error;
}

// Keep the same JavaScript-disabled tab from the rejected signup through the boss encounter.
async function checkNativeJourneys(session, form, fishing, ruins) {
  const { browser, context } = session;
  const nativeContext = await browser.newContext({
    storageState: await context.storageState(),
    javaScriptEnabled: false,
  });
  try {
    const nativePage = await nativeContext.newPage();
    await checkNativeSignup(session, nativePage, form);
    await checkNativeFishing(nativePage, fishing);
    await checkNativePurchases(session, nativePage);
    await checkFishingStock(session, nativePage, fishing.fishingUrl);
    return await checkRuinsExploration(session, nativePage, ruins);
  } finally {
    await nativeContext.close();
  }
}
