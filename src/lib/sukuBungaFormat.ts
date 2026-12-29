export interface GroupedProductRow<T> {
  prod: T;
  isFirstInGroup: boolean;
  groupIndex: number;
}

/** Group consecutive rows that share the same product name for alternating striping and group dividers. */
export function groupProductsByName<T extends { nama: string }>(
  products: T[]
): GroupedProductRow<T>[] {
  return products.reduce<GroupedProductRow<T>[]>((acc, prod) => {
    const prev = acc[acc.length - 1];
    const isSameGroup = Boolean(prev && prev.prod.nama === prod.nama);
    const groupIndex = prev ? (isSameGroup ? prev.groupIndex : prev.groupIndex + 1) : 0;
    acc.push({ prod, isFirstInGroup: !isSameGroup, groupIndex });
    return acc;
  }, []);
}

/** Split compound rates (e.g. "Efektif 14,50% / Anuitas 13,99%") into separate lines for clean display. */
export function splitRateParts(rate: string): string[] {
  return rate
    .split(" / ")
    .map((part) => part.trim())
    .filter(Boolean);
}
