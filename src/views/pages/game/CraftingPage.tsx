import type { EquipmentComparison } from "../../../presentation/equipment-comparison";
import type { getRecipePreview } from "../../../services/crafting/recipes";
import { formatNumber } from "../../../utils/format-number";
import { GoldAmount } from "../../components/GoldAmount";
import { ItemList, ItemListEntry } from "../../components/ItemList";
import type { ItemRequirement } from "../../components/ItemRequirements";
import { Notification } from "../../components/Notification";
import { PlayerGold } from "../../components/PlayerGold";

type Preview = NonNullable<ReturnType<typeof getRecipePreview>>;
type RecipeEntry = {
  key: string;
  name: string;
  tracked: boolean;
  token?: string;
  preview: Preview | null;
  requirements: ItemRequirement[];
  comparison: EquipmentComparison | undefined;
};

type CraftingPageProps = {
  gold: number;
  latestReceipt?: string;
  message?: string;
  cancelled: boolean;
  trackingResult?: "updated" | "invalid";
  previews: RecipeEntry[];
};

const list = new Intl.ListFormat("en-US");

function TrackingForm({ recipe }: { recipe: RecipeEntry }) {
  if (recipe.tracked) {
    return (
      <form method="post" action="/game/crafting/clear">
        <button
          type="submit"
          className="button--secondary"
          aria-label={`Clear tracking for ${recipe.name}`}
        >
          Clear tracking
        </button>
      </form>
    );
  }

  return (
    <form method="post" action="/game/crafting/track">
      <input type="hidden" name="recipeKey" value={recipe.key} />
      <button
        className={recipe.token ? "button--secondary" : undefined}
        type="submit"
        aria-label={`Track recipe for ${recipe.name}`}
      >
        Track recipe
      </button>
    </form>
  );
}

function RecipeStatus({
  preview,
  tracked,
}: {
  preview: Preview;
  tracked: boolean;
}) {
  const missing = preview.ingredients
    .filter((ingredient) => ingredient.missing > 0)
    .map(({ missing, name, isProtected }) =>
      isProtected
        ? `${formatNumber(missing)} usable ${name}`
        : `${formatNumber(missing)} ${name}`,
    );
  if (preview.missingGold > 0)
    missing.push(`${formatNumber(preview.missingGold)} gold`);

  return (
    <div className="recipe-status">
      {preview.canCraft && (
        <strong>You have everything for this recipe.</strong>
      )}
      {missing.length > 0 && <p>You still need {list.format(missing)}.</p>}
      {!preview.output.hasCapacity && (
        <p>
          Make room in your inventory for{" "}
          {formatNumber(preview.output.quantity)} {preview.output.item.name}.
        </p>
      )}
      {preview.ingredients.some(({ isProtected }) => isProtected) && (
        <p>
          Unprotect ingredients in{" "}
          <a href="/game?view=inventory">The Quarters</a> to use them. This also
          makes them available for sale.
        </p>
      )}
      {tracked && preview.clues.map((clue) => <p key={clue}>{clue}</p>)}
    </div>
  );
}

function RecipeDetails({ preview }: { preview: Preview }) {
  return (
    <>
      <div className="recipe-materials">
        <h3>Ingredients</h3>
        {preview.ingredients.map(
          ({ name, required, owned, isProtected, usable, remaining }) => (
            <p key={name}>
              <strong>
                {formatNumber(required)} {name}
              </strong>
              <span className="support-text">
                {formatNumber(owned)} owned
                {isProtected && ` (protected) · ${formatNumber(usable)} usable`}
                {remaining !== null && ` · ${formatNumber(remaining)} left`}
              </span>
            </p>
          ),
        )}
      </div>
      <div className="recipe-cost">
        <h3>Cost</h3>
        <dl className="data-list">
          <dt>Crafting fee</dt>
          <GoldAmount as="dd" amount={preview.goldCost} showUnit />
          <dt>Ingredient sale value</dt>
          <dd>{formatNumber(preview.ingredientSaleValue)} gold</dd>
          <dt>Combined value</dt>
          <dd>{formatNumber(preview.totalEconomicCost)} gold</dd>
          {preview.remainingGold !== null && (
            <>
              <dt>Gold after crafting</dt>
              <dd>{formatNumber(preview.remainingGold)}</dd>
            </>
          )}
        </dl>
        <p className="support-text">Only the fee comes out of your purse.</p>
      </div>
    </>
  );
}

export function CraftingPage({
  previews,
  gold,
  trackingResult,
  latestReceipt,
  message,
  cancelled,
}: CraftingPageProps) {
  const tracked = previews.find((recipe) => recipe.tracked);
  return (
    <section className="item-collection crafting">
      <h1>The Artificer</h1>
      <p>
        The Artificer sets a tray of small parts on the bench. Track one recipe
        to keep it first. Tracking costs nothing and sets aside no supplies.
      </p>
      {message && (
        <Notification
          variant={cancelled ? "info" : "error"}
          id="craft-result"
          focus
        >
          {message}
        </Notification>
      )}
      {latestReceipt && (
        <p>
          <a href={"/game/crafting/receipt/" + latestReceipt}>
            Latest crafting receipt
          </a>
        </p>
      )}
      {!message && trackingResult === "updated" && (
        <Notification variant="success" focus>
          {tracked ? `Tracking ${tracked.name}.` : "No recipe is tracked."}
        </Notification>
      )}
      {!message && trackingResult === "invalid" && (
        <Notification variant="error" focus>
          That recipe is unavailable. Choose a recipe from the list.
        </Notification>
      )}
      <div className="cluster cluster--between cluster--baseline">
        <h2 className="section-heading" id="recipes-heading">
          Recipes
        </h2>
        <PlayerGold gold={gold} />
      </div>
      <ItemList headingId="recipes-heading">
        {previews.map((recipe) => {
          const { key, name, preview, requirements, tracked } = recipe;
          return preview ? (
            <ItemListEntry
              key={key}
              item={preview.output.item}
              requirements={requirements}
              comparison={recipe.comparison}
            >
              <p className="recipe-yield">
                {tracked && (
                  <strong className="recipe-tracked">Tracked recipe</strong>
                )}
                Makes {formatNumber(preview.output.quantity)} ·{" "}
                {formatNumber(preview.output.owned)} owned
                {requirements.length > 0 && (
                  <span className="support-text">
                    Requirements apply only when equipping.
                  </span>
                )}
              </p>
              <RecipeDetails preview={preview} />
              <div className="recipe-actions cluster cluster--between callout callout--surface">
                <RecipeStatus preview={preview} tracked={tracked} />
                <div className="cluster">
                  {recipe.token && (
                    <form method="post" action="/game/crafting/review">
                      <input type="hidden" name="recipeKey" value={key} />
                      <input type="hidden" name="token" value={recipe.token} />
                      <button
                        type="submit"
                        aria-label={`Review craft for ${name}`}
                      >
                        Review craft
                      </button>
                    </form>
                  )}
                  <TrackingForm recipe={recipe} />
                </div>
              </div>
            </ItemListEntry>
          ) : (
            <li key={key} className="cluster cluster--between">
              {name} is unavailable right now.
              {tracked && <TrackingForm recipe={recipe} />}
            </li>
          );
        })}
      </ItemList>
      <p>
        <a href="/game/nexaris">Return to Nexaris</a>
      </p>
    </section>
  );
}
