import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import type { AppRoute } from '../types/store';

interface HeaderProps {
  route: AppRoute;
  cartCount: number;
  isAdmin: boolean;
  onNavigate: (route: AppRoute, categoryId?: string) => void;
  onOpenCart: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  route,
  cartCount,
  isAdmin,
  onNavigate,
  onOpenCart,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ label: string; route: AppRoute; categoryId?: string }> = [
    { label: 'Home', route: 'home' },
    { label: 'Catalog', route: 'catalog', categoryId: 'all' },
    { label: 'Hardware', route: 'catalog', categoryId: 'cat-doors' },
    { label: 'Plywood', route: 'catalog', categoryId: 'cat-plywood' },
    { label: 'Tools', route: 'catalog', categoryId: 'cat-tools' },
  ];

  const handleNavClick = (target: AppRoute, categoryId?: string) => {
    setMobileOpen(false);
    onNavigate(target, categoryId);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-neutral-950 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B00]"
        >
          Sri Siddhi Vinayak <span className="text-[#FF6B00]">Impex</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-600">
          {navItems.map((item) => {
            const isActive = route === item.route && (!item.categoryId || item.categoryId === 'all');
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.route, item.categoryId)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-neutral-950 border-b-2 ${
                  isActive
                    ? 'text-neutral-950 border-[#FF6B00]'
                    : 'border-transparent hover:border-neutral-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-neutral-950 border-b-2 ${
                route === 'admin'
                  ? 'text-[#FF6B00] border-[#FF6B00]'
                  : 'border-transparent text-neutral-700'
              }`}
            >
              Console
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action (Cart) + mobile menu toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B00]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="tabular-nums">Cart ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-neutral-950 border border-neutral-200 cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down nav */}
      {mobileOpen && (
        <nav className="md:hidden border-t border-neutral-200 bg-white px-4 py-3 flex flex-col gap-1">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNavClick(item.route, item.categoryId)}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              className="w-full text-left px-3 py-2.5 text-sm font-semibold text-[#FF6B00] hover:bg-orange-50 transition-colors cursor-pointer"
            >
              Console
            </button>
          )}
        </nav>
      )}
    </header>
  );
};
