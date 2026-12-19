import React from 'react';
import type { AppRoute, AuthUser } from '../types/store';
import { BrandMark } from './BrandMark';

interface FooterProps {
  user: AuthUser | null;
  isAdmin: boolean;
  onNavigate: (route: AppRoute, categoryId?: string) => void;
  onLogout: () => Promise<void>;
}

export const Footer: React.FC<FooterProps> = ({ user, isAdmin, onNavigate, onLogout }) => {
  return (
    <footer className="bg-[#0A0A0A] text-white border-t border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <BrandMark size="sm" />
              <span className="font-display text-lg font-bold tracking-tight text-white">
                Sri Siddhi Vinayak Impex
              </span>
            </div>
            <p className="mt-4 text-sm text-neutral-400 leading-relaxed max-w-sm">
              Supplying architectural hardware, BWP marine plywood, power tools, fasteners, electricals, and plumbing fittings with transparent GST billing and fast local site dispatch.
            </p>
            <div className="mt-5 text-xs text-neutral-400 space-y-1">
              <p>GST invoices provided on every retail and wholesale order</p>
              <p>No minimum order value · Site delivery & counter pickup</p>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-sm font-semibold text-white mb-4">Departments</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'cat-doors')}
                  className="hover:text-[#FF6B00] transition-colors cursor-pointer"
                >
                  Door Hardware
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'cat-plywood')}
                  className="hover:text-[#FF6B00] transition-colors cursor-pointer"
                >
                  Plywood & Boards
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'cat-tools')}
                  className="hover:text-[#FF6B00] transition-colors cursor-pointer"
                >
                  Power Tools
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'cat-fasteners')}
                  className="hover:text-[#FF6B00] transition-colors cursor-pointer"
                >
                  Fasteners & Adhesives
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'cat-electrical')}
                  className="hover:text-[#FF6B00] transition-colors cursor-pointer"
                >
                  Electrical & Plumbing
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="font-display text-sm font-semibold text-white mb-4">Account & Support</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'all')}
                  className="hover:text-[#FF6B00] transition-colors cursor-pointer"
                >
                  Browse Full Catalog
                </button>
              </li>
              {!user ? (
                <li>
                  {/* Explicitly hide "Admin" label from the guest footer login link */}
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="hover:text-[#FF6B00] transition-colors cursor-pointer"
                  >
                    Account Login / Sign Up
                  </button>
                </li>
              ) : (
                <>
                  <li className="text-neutral-300">Signed in: {user.email}</li>
                  {isAdmin && (
                    <li>
                      <button
                        type="button"
                        onClick={() => onNavigate('admin')}
                        className="text-[#FF6B00] hover:underline font-medium cursor-pointer"
                      >
                        Store Management
                      </button>
                    </li>
                  )}
                  <li>
                    <button
                      type="button"
                      onClick={() => void onLogout()}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </li>
                </>
              )}
              <li className="pt-2 text-neutral-500 text-xs">
                Mon – Sat · 9:00 AM – 8:00 PM IST
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <span>© {new Date().getFullYear()} Sri Siddhi Vinayak Impex. All rights reserved.</span>
          <span>Prices inclusive of applicable GST · Wholesale inquiries at counter</span>
        </div>
      </div>
    </footer>
  );
};
