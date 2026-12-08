interface Named {
  id: number;
  name: string;
}

/** True when another item already has this name, ignoring upper and lower case. */
export function isNameTaken(
  existing: readonly Named[],
  name: string,
  exceptId?: number,
): boolean {
  const key = name.toLocaleLowerCase();

  return existing.some(
    (item) => item.id !== exceptId && item.name.toLocaleLowerCase() === key,
  );
}

/** Sorts by name the way people expect: "apple" before "Banana". */
export function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}
