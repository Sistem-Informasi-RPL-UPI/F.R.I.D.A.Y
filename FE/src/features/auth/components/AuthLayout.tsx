import { Info } from 'lucide-react';
import { useId, type ReactNode } from 'react';

export interface AuthLayoutProps {
  heroTitle: ReactNode;
  cardTitle: string;
  cardSubtitle?: ReactNode;
  footerNote?: ReactNode;
  children: ReactNode;
}

export function AuthLayout({
  heroTitle,
  cardTitle,
  cardSubtitle,
  footerNote,
  children,
}: AuthLayoutProps) {
  const heroTitleId = useId();
  const cardTitleId = useId();

  return (
    <main className="login-shell">
      <div className="login-shell__scrim" aria-hidden="true" />

      <section className="login-hero" aria-labelledby={heroTitleId}>
        <header className="login-brand">
          <img
            className="login-brand__logo"
            src="/images/upi-cibiru-logo.png"
            alt="Universitas Pendidikan Indonesia Kampus Cibiru"
          />
        </header>

        <div className="login-hero__content">
          <h1 className="login-hero__title" id={heroTitleId}>
            {heroTitle}
          </h1>
          <p className="login-hero__subtitle">
            Universitas Pendidikan Indonesia
            <br />
            Kampus Cibiru
          </p>
        </div>

        <p className="login-hero__footer">
          <Info size={18} aria-hidden="true" />
          <span>Mendidik &bull; Menginspirasi &bull; Berkontribusi</span>
        </p>
      </section>

      <section className="login-panel" aria-labelledby={cardTitleId}>
        <div className="login-card">
          <div className="login-card__logo">
            <img
              src="/images/Logo-upi.png"
              alt="Logo Universitas Pendidikan Indonesia"
            />
          </div>

          <h2 className="login-card__title" id={cardTitleId}>
            {cardTitle}
          </h2>
          {cardSubtitle ? (
            <p className="login-card__subtitle">{cardSubtitle}</p>
          ) : null}

          {children}
        </div>
        {footerNote}
      </section>
    </main>
  );
}
