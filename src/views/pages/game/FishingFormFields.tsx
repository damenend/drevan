export function FishingFormFields({
  scope,
  revision,
}: {
  scope: string;
  revision?: number;
}) {
  return (
    <>
      <input type="hidden" name="fishingScope" value={scope} />
      {revision !== undefined && (
        <input type="hidden" name="revision" value={revision} />
      )}
    </>
  );
}
