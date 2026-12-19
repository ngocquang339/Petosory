import React from 'react';
import PetMapHeroView from '@/features/spa/components/map/PetMapHeroView';

export const MapPage = () => {
  return (
    <div className="w-full bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      <PetMapHeroView />
    </div>
  );
};
export default MapPage;
