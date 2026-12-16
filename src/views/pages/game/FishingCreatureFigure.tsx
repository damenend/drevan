import type { ComponentProps } from "react";
import { aetherWhaleArtwork } from "../../../db/fishing-v2-content";
import { ItemFigure } from "../../components/ItemFigure";
import { LocationImage } from "../../components/LocationImage";

export function FishingCreatureFigure({
  item,
}: {
  item: ComponentProps<typeof ItemFigure>["item"];
}) {
  if (item.image !== aetherWhaleArtwork.src) return <ItemFigure item={item} />;
  return (
    <>
      <LocationImage {...aetherWhaleArtwork} compact flush />
      <ItemFigure item={{ ...item, image: null }} />
    </>
  );
}
