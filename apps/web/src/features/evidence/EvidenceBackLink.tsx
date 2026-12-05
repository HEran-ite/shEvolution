import { Link } from 'react-router-dom';

type EvidenceBackLinkProps = {
  to: string;
  label?: string;
};

/** Consistent ← back control for Evidence nested screens. */
export function EvidenceBackLink({
  to,
  label = 'Back',
}: EvidenceBackLinkProps) {
  return (
    <Link className="evidence-back" to={to}>
      <span className="evidence-back__icon" aria-hidden>
        ←
      </span>
      <span>{label}</span>
    </Link>
  );
}
