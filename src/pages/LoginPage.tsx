import React, { useState } from 'react';
import { LogOut, Shield } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandMark } from '../components/BrandMark';
import type { AppRoute } from '../types/store';

interface LoginPageProps {
  onNavigate: (route: AppRoute) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const { user, isAdmin, loginWithGoogle, logout } = useStore();
  const [signingIn, setSigningIn] = useState(false);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      const signedIn = await loginWithGoogle();
      if (signedIn) {
        if (signedIn.role === 'admin' && signedIn.emailVerified) {
          onNavigate('admin');
        } else {
          onNavigate('home');
        }
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-16 min-h-[65vh] flex flex-col justify-center">
      <div className="border border-neutral-200 bg-white p-8 sm:p-10">
        <div className="flex items-center gap-3 mb-6">
          <BrandMark size="sm" />
          <span className="font-display text-lg font-bold tracking-tight text-neutral-950">
            Sri Siddhi Vinayak Impex
          </span>
        </div>

        {user ? (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-bold text-neutral-950">Account Signed In</h1>
              <p className="mt-1 text-sm text-neutral-600">{user.email}</p>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] transition-colors cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>Open Store Console</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="px-5 py-2.5 border border-neutral-300 text-neutral-900 text-sm font-semibold hover:border-neutral-950 cursor-pointer"
              >
                Go to Storefront
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-neutral-600 hover:text-neutral-950 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-neutral-950">
                Account Login / Sign Up
              </h1>
              <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                Sign in with your Google account to save delivery details, place GST-invoiced orders, and view order history.
              </p>
            </div>

            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleGoogleSignIn()}
              className="w-full py-3.5 px-5 bg-neutral-950 text-white text-sm font-semibold hover:bg-[#FF6B00] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {signingIn ? 'Connecting...' : 'Continue with Google'}
            </button>

            <p className="text-xs text-neutral-500">
              Verified email authentication keeps your orders and store permissions strictly protected.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
