type Props = {
  label: string;
  href: string;
  tooltip: string;
};

export function DocMethodLink({ label, href, tooltip }: Props) {
  return (
    <a className="docs-link" href={href} target="_blank" rel="noreferrer" title={tooltip}>
      <span>{label}</span>
      <span className="tooltip-mark" aria-hidden="true">i</span>
    </a>
  );
}
