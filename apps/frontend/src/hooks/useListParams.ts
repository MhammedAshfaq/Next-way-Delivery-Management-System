import { useSearchParams } from 'react-router';

/** The page and search text of a list, kept in the address so Back and reload keep their place. */
export function useListParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Math.trunc(Number(searchParams.get('page'))) || 1);
  const search = searchParams.get('search') ?? '';

  function change(next: { page: number; search: string }, options?: { replace: boolean }): void {
    setSearchParams(
      {
        ...(next.search && { search: next.search }),
        ...(next.page > 1 && { page: String(next.page) }),
      },
      options,
    );
  }

  return {
    page,
    search,
    goToPage: (nextPage: number) => change({ page: nextPage, search }),
    // Starts at page 1, and replaces the address so Back does not step through every word typed.
    searchFor: (text: string) => change({ page: 1, search: text }, { replace: true }),
  };
}
