import { Link, type LinkProps } from 'react-router';

/** An underlined link that sits under or beside a form. */
export function TextLink(props: LinkProps) {
  return (
    <Link
      {...props}
      className="inline-block rounded-sm py-1 text-sm font-semibold text-ink underline decoration-field underline-offset-4 transition-colors hover:decoration-ink"
    />
  );
}
