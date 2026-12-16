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
import {
  changeFishingSetup,
  getFishingSetupOptions,
} from "../../services/fishing-v2-setup";
import {
  driftwaterRedirect,
  fishingFeedback,
  fishingFormMismatch,
  fishingFormScope,
} from "./fishing";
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
  const player = getAuthenticatedPlayer(res);
  const entry = getFishingJournalEntry(db, player.id, req.params.creatureId);
  if (!entry) return renderError(res, 404);
  const setup = getFishingSetupOptions(player.id, player.gold);
  const code = req.query.setup;
  const message =
    typeof code === "string" && Object.hasOwn(fishingFeedback, code)
      ? fishingFeedback[code as keyof typeof fishingFeedback]
      : undefined;
  return renderPage(res, {
    title: `${entry.name} | Fishing Journal`,
    content: (
      <FishingJournalEntryPage
        entry={entry}
        setup={setup}
        formScope={fishingFormScope(req)}
        message={message}
      />
    ),
  });
});

router.post("/:creatureId/setup", (req, res) => {
  const { id } = getAuthenticatedPlayer(res);
  const creatureId = req.params.creatureId;
  const { configuration, revision } = req.body ?? {};
  if (!getFishingJournalEntry(db, id, creatureId)) return renderError(res, 404);
  const status =
    fishingFormMismatch(req) ??
    changeFishingSetup(id, revision, (tx) => {
      const entry = getFishingJournalEntry(tx, id, creatureId);
      return (
        entry?.configurations.find(
          ({ keys }) => JSON.stringify(keys) === configuration,
        )?.keys ?? null
      );
    });
  if (status === "selected" || status === "unchanged")
    return driftwaterRedirect(res, status);
  return res.redirect(
    303,
    `/game/fishing-journal/${encodeURIComponent(creatureId)}?setup=${status}#journal-setup-result`,
  );
});

export default router;
