export function unquoteScalar(raw: string): string;
export function scanUnitText(text: string): { id: string | null; sentences: string[] };
export function hashText(text: string): string;
export function readUnits(
  paths: string[],
  options?: { cache?: boolean },
): Promise<{ file: string; text: string; unit: unknown }[]>;
