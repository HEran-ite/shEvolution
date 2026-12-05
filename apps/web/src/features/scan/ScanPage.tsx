/** FE-13 · see docs/features/F3-scan-takedown.md */
import { Link } from 'react-router-dom';
import { WebRoutes } from '@biruh-enat/shared';

export function ScanPage() {
  return (
    <section className="page">
      <h1>Scan</h1>
      <p>Placeholder — labels, EXIF, matches, takedown links, StopNCII.</p>

      <div
        style={{
          marginTop: '0.5rem',
          padding: '1rem',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--color-outline-variant)',
          background: 'var(--color-surface-lowest)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
        }}
      >
        <strong style={{ color: 'var(--color-primary)' }}>
          Protect intimate images or videos with StopNCII
        </strong>
        <p>
          Learn how on-device hashing works and open the official StopNCII.org tool
          step by step.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          <Link
            to={WebRoutes.stopncii}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '0.55rem 1rem',
              borderRadius: 'var(--radius-full)',
              background: 'var(--color-primary)',
              color: '#fff',
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: '0.88rem',
            }}
          >
            How to use StopNCII →
          </Link>
          <a
            href="https://stopncii.org/"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '0.55rem 1rem',
              borderRadius: 'var(--radius-full)',
              border: '1px solid var(--color-outline-variant)',
              background: 'var(--color-lavender)',
              color: 'var(--color-primary)',
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: '0.88rem',
            }}
          >
            Open stopncii.org ↗
          </a>
        </div>
      </div>
    </section>
  );
}
