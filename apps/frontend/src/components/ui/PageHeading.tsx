import { useDocumentTitle } from '../../hooks/useDocumentTitle';

interface PageHeadingProps {
  title: string;
  description?: string;
}

/** The main heading of a page. It also names the browser tab. */
export function PageHeading({ title, description }: PageHeadingProps) {
  useDocumentTitle(title);
  return (
    <header>
      <h1 className="text-3xl font-bold tracking-tight text-balance text-ink">{title}</h1>
      {description && <p className="mt-2 text-base text-pretty text-muted">{description}</p>}
    </header>
  );
}
