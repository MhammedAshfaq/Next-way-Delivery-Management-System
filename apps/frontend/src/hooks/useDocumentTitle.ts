import { useEffect } from 'react';

/** Names the browser tab. Every page calls this once. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} | NEXTWAY`;
  }, [title]);
}
