import cx from "classnames";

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
  const blockClass = "location-image";
  return (
    <figure
      className={cx(blockClass, {
        [`${blockClass}--banner`]: banner,
        [`${blockClass}--flush`]: flush,
        [`${blockClass}--compact`]: compact,
      })}
    >
      <img src={src} alt={alt} width={width} height={height} decoding="async" />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
