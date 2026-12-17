import { type LucideIcon } from 'lucide-react';

export interface AdminStatCard {
  id: string;
  title: string;
  count: string;
  subtext: string;
  Icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  accentColor: string;
}

export function AdminStatGrid({
  label,
  cards,
}: {
  label: string;
  cards: readonly AdminStatCard[];
}) {
  return (
    <section className="mhs-stats-grid" aria-label={label}>
      {cards.map((card) => (
        <div key={card.id} className="mhs-stat-card">
          <div className="mhs-stat-card__header">
            <div
              className="mhs-stat-card__icon"
              style={{ backgroundColor: card.iconBg, color: card.iconColor }}
            >
              <card.Icon size={18} strokeWidth={2} aria-hidden="true" />
            </div>
            <span className="mhs-stat-card__title">{card.title}</span>
          </div>
          <div className="mhs-stat-card__body">
            <span className="mhs-stat-card__count">{card.count}</span>
            <span className="mhs-stat-card__subtext">{card.subtext}</span>
          </div>
          <div
            className="mhs-stat-card__corner"
            style={{ backgroundColor: card.accentColor }}
            aria-hidden="true"
          />
        </div>
      ))}
    </section>
  );
}
