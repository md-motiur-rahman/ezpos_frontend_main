// The one PATCH helper every edit form uses.
//
// The API's rule for nullable fields is "explicit null clears, omitted leaves
// untouched". So a PATCH body must distinguish three states per field:
//   untouched → key omitted
//   cleared   → null       (only for fields listed as `nullable`)
//   set       → the value
// An empty string or `undefined` is NOT a clear. This helper produces exactly
// that body from a form's initial and current values.

type Values = Record<string, unknown>

export function buildPatch<T extends Values>(
  initial: T,
  current: T,
  options: { nullable?: (keyof T)[] } = {}
): Partial<{ [K in keyof T]: T[K] | null }> {
  const nullable = new Set(options.nullable ?? [])
  const patch: Values = {}

  for (const key of Object.keys(current) as (keyof T)[]) {
    let next: unknown = current[key]
    if (nullable.has(key) && (next === "" || next === undefined)) next = null
    if (typeof next === "string") next = next.trim()

    const before = initial[key] ?? (nullable.has(key) ? null : initial[key])
    if (!isEqual(before, next)) patch[key as string] = next
  }

  return patch as Partial<{ [K in keyof T]: T[K] | null }>
}

function isEqual(a: unknown, b: unknown) {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|")
  }
  return a === b
}

/** Turns "" into undefined so optional text fields are omitted, not sent empty. */
export function emptyToUndefined<T extends Values>(values: T): T {
  const out: Values = {}
  for (const [key, value] of Object.entries(values)) {
    out[key] = typeof value === "string" && value.trim() === "" ? undefined : value
  }
  return out as T
}
