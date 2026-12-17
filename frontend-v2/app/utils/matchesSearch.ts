export function matchesSearch(
  query: string,
  values: Array<string | number | null | undefined>,
) {
  const normalized = query.trim().toLowerCase();
  return (
    !normalized ||
    values.some((value) =>
      String(value ?? "")
        .toLowerCase()
        .includes(normalized),
    )
  );
}
