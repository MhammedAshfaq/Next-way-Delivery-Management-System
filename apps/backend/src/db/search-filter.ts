import { Prisma } from '@prisma/client';

/** One case-insensitive "contains" filter for each word of a search. */
export function containsEachWord(
  search = '',
): { contains: string; mode: typeof Prisma.QueryMode.insensitive }[] {
  return search
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => ({
      // Prisma does not escape these, and LIKE reads them as wildcards.
      contains: word.replace(/[\\%_]/g, '\\$&'),
      mode: Prisma.QueryMode.insensitive,
    }));
}
