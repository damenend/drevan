import { Router } from "express";
import { db } from "../../db";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { renderError } from "../../middleware/errors";
import { itemRarityLabels } from "../../presentation/items";
import {
  getFishingJournal,
  getFishingJournalEntry,
  journalClassifications,
  type JournalFilters,
} from "../../services/fishing-journal";
import {
  FishingJournalEntryPage,
  FishingJournalPage,
} from "../../views/pages/game/FishingJournalPage";
import { renderPage } from "../../views/render";

const router = Router();

function knownOption<T extends string>(
  value: unknown,
  options: Record<T, string>,
) {
  return typeof value === "string" && Object.hasOwn(options, value)
    ? (value as T)
    : undefined;
}

// Observations are private even when a guessed entry URL returns 404.
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

router.get("/", (req, res) => {
  const { rarity, classification, discovery } = req.query;
  const filters: JournalFilters = {
    rarity: knownOption(rarity, itemRarityLabels),
    classification: knownOption(classification, journalClassifications),
    discovery:
      discovery === "discovered" || discovery === "undiscovered"
        ? discovery
        : undefined,
  };
  const journal = getFishingJournal(
    db,
    getAuthenticatedPlayer(res).id,
    filters,
  );
  return renderPage(res, {
    title: "Fishing Journal",
    content: <FishingJournalPage journal={journal} filters={filters} />,
  });
});

router.get("/:creatureId", (req, res) => {
  const entry = getFishingJournalEntry(
    db,
    getAuthenticatedPlayer(res).id,
    req.params.creatureId,
  );
  if (!entry) return renderError(res, 404);
  return renderPage(res, {
    title: `${entry.name} | Fishing Journal`,
    content: <FishingJournalEntryPage entry={entry} />,
  });
});

export default router;
