import React from 'react';
import { Link } from 'react-router-dom';
import { Bike, Calculator, ShoppingBag, Store } from 'lucide-react';

const MOBILE_TABS = [
  { key: 'cliente', label: 'Pedir', to: '/deliapp', Icon: ShoppingBag },
  { key: 'repartidor', label: 'Repartir', to: '/deliapp/repartidor', Icon: Bike },
  { key: 'negocios', label: 'Cocina', to: '/deliapp/negocios', Icon: Store, webOnly: true },
  { key: 'tarifas', label: 'Tarifas', to: '/deliapp/tarifas', Icon: Calculator }
];

/**
 * Mobile & Capacitor native bottom navigation bar (>= 48x48px touch targets, safe-area aware).
 * Hides restaurant onboarding/management on native iOS/Android shells per store guidelines.
 */
export default function DeliMobileShell({ activeRole, native = false }) {
  const tabs = MOBILE_TABS.filter((t) => !(native && t.webOnly));

  return (
    <nav className="dl-bottom-nav" aria-label="Navegación rápida móvil DeliApp">
      {tabs.map(({ key, label, to, Icon }) => {
        const isCurrent = activeRole === key;
        return (
          <Link
            key={key}
            to={to}
            className={isCurrent ? 'dl-btab is-active' : 'dl-btab'}
            aria-current={isCurrent ? 'page' : undefined}
          >
            <Icon size={20} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
