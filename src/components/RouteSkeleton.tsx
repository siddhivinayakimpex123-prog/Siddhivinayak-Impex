import React from 'react';

export const RouteSkeleton: React.FC<{ label?: string }> = ({ label = 'Loading view' }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12" aria-label={label}>
      <div className="h-8 w-56 svi-skeleton mb-3" />
      <div className="h-4 w-80 svi-skeleton mb-8" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div key={idx} className="border border-neutral-200 p-4 space-y-3">
            <div className="w-full aspect-4/3 svi-skeleton" />
            <div className="h-3 w-24 svi-skeleton" />
            <div className="h-5 w-full svi-skeleton" />
            <div className="h-4 w-28 svi-skeleton" />
          </div>
        ))}
      </div>
    </div>
  );
};
