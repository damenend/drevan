export function LocationImage({
  src,
  width,
  height,
  alt,
  caption,
  flush = false,
  banner = false,
  compact = false,
}: {
  src: `/images/${string}.webp`;
  width: number;
  height: number;
  alt: string;
  caption?: string;
  flush?: boolean;
  banner?: boolean;
  compact?: boolean;
}) {
  return (
    <figure
      className={`location-image${banner ? " location-image--banner" : ""}${flush ? " location-image--flush" : ""}${compact ? " location-image--compact" : ""}`}
    >
      <img src={src} alt={alt} width={width} height={height} decoding="async" />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
