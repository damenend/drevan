export function LocationImage({
  src,
  width,
  height,
  alt,
  caption,
  flush = false,
}: {
  src: `/images/${string}.webp`;
  width: number;
  height: number;
  alt: string;
  caption: string;
  flush?: boolean;
}) {
  return (
    <figure
      className={
        flush ? "location-image location-image--flush" : "location-image"
      }
    >
      <img src={src} alt={alt} width={width} height={height} decoding="async" />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
