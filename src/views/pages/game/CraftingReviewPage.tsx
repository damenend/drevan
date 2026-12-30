import type { CraftingReview } from "../../../services/crafting/reviews";
import { formatNumber } from "../../../utils/format-number";
import { GoldAmount } from "../../components/GoldAmount";
import { ItemFigure } from "../../components/ItemFigure";

type Props = { review: CraftingReview; inventory?: string };

/** All amounts come from the saved review, including on later receipt visits. */
export function CraftingReviewPage({ review, inventory }: Props) {
  const { snapshot, completedAt } = review;
  const done = completedAt !== null;
  const {
    ingredients,
    output,
    outputTerms,
    gold,
    goldCost,
    ingredientSaleValue,
  } = snapshot;
  const result =
    output.quantity === 1
      ? output.name
      : formatNumber(output.quantity) + " " + output.name;
  return (
    <section className="item-collection crafting">
      <h1 id="craft-result" tabIndex={-1} data-result-focus="">
        {done ? "You made " + result + "." : "Review craft"}
      </h1>
      {done ? (
        <p>
          Crafting receipt ·{" "}
          <time dateTime={new Date(completedAt).toISOString()}>
            {new Date(completedAt).toUTCString()}
          </time>
        </p>
      ) : (
        <p>
          Check the amounts before you confirm. This review lasts 30 minutes.
          Nothing has been set aside.
        </p>
      )}
      <div className="craft-summary callout callout--surface">
        <section>
          <h2>{done ? "Added to Inventory" : "You receive"}</h2>
          <ItemFigure
            item={{
              name: output.name,
              image: null,
              type: outputTerms.type,
              equipmentModifiers: outputTerms.modifiers,
            }}
          />
          <dl className="data-list">
            <dt>{done ? "Quantity made" : "Quantity to make"}</dt>
            <dd>{formatNumber(output.quantity)}</dd>
            <dt>Owned after crafting</dt>
            <dd>{formatNumber(output.owned + output.quantity)}</dd>
          </dl>
          {outputTerms.level !== null && (
            <p className="support-text">
              Level {formatNumber(outputTerms.level)}
              {outputTerms.requiredClass &&
                " · " + outputTerms.requiredClass}{" "}
              to equip. Crafting leaves your gear unchanged.
            </p>
          )}
        </section>
        <section>
          <h2>{done ? "Ingredients spent" : "You spend"}</h2>
          <ul>
            {ingredients.map((line) => (
              <li key={line.itemId}>
                {formatNumber(line.quantity)} {line.name} ·{" "}
                {formatNumber(line.owned - line.quantity)} left
              </li>
            ))}
          </ul>
          <dl className="data-list">
            <dt>Crafting fee</dt>
            <GoldAmount as="dd" amount={goldCost} showUnit />
            <dt>Ingredient sale value</dt>
            <dd>{formatNumber(ingredientSaleValue)} gold</dd>
            <dt>Gold after crafting</dt>
            <dd>{formatNumber(gold - goldCost)}</dd>
          </dl>
          <p className="support-text">Only the fee comes out of your purse.</p>
        </section>
      </div>
      {done ? (
        <p className="cluster">
          <a href={inventory}>View Inventory</a>
          <a href="/game/crafting">Back to recipes</a>
        </p>
      ) : (
        <div className="cluster">
          {(["confirm", "cancel"] as const).map((action) => (
            <form
              key={action}
              method="post"
              action={"/game/crafting/" + action}
            >
              <input type="hidden" name="reviewId" value={review.id} />
              <button
                type="submit"
                className={
                  action === "cancel" ? "button--secondary" : undefined
                }
              >
                {action === "confirm" ? "Confirm craft" : "Cancel"}
              </button>
            </form>
          ))}
        </div>
      )}
    </section>
  );
}
