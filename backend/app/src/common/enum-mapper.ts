export function toApiEnum<TDatabase extends string, TApi>(
  value: TDatabase,
  mapping: Record<TDatabase, TApi>,
): TApi {
  return mapping[value];
}

export function toDatabaseEnum<TApi extends string, TDatabase>(
  value: TApi,
  mapping: Record<TApi, TDatabase>,
): TDatabase {
  return mapping[value];
}
