import React, { useMemo } from 'react';
import { Marker as LeafletMarker, Popup } from 'react-leaflet';
import { createPetPinIcon, isVetLocation } from '../../utils/maps';

export const PetMarker = ({
  spa,
  isSelected,
  showLabel = true,
  onClick,
  onBook,
  onGetDirections,
}) => {
  const isVet = isVetLocation(spa);

  const icon = useMemo(
    () =>
      createPetPinIcon({
        isSelected,
        isVet,
        label: spa.name,
        rating: spa.rating,
        showLabel,
      }),
    [isSelected, isVet, spa.name, spa.rating, showLabel]
  );

  return (
    <LeafletMarker
      position={[spa.lat, spa.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 1000 : isVet ? 600 : 500}
      eventHandlers={{
        click: () => onClick && onClick(spa),
      }}
    >
      <Popup className="petosory-dark-popup">
        <div className="p-1.5 min-w-[215px] text-white space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
                isVet
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
              }`}
            >
              {isVet ? 'Phòng khám Thú y' : 'Pet Spa & Grooming'}
            </span>
            <span className="text-[10px] text-emerald-400 font-semibold">● Đang mở</span>
          </div>

          <div className="font-bold text-xs text-white leading-snug">
            {spa.name}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-300">
            <span className="font-semibold text-sky-300">{spa.distanceText || 'Gần bạn'}</span>
            <span>•</span>
            <span className="text-amber-400 font-bold flex items-center gap-0.5">
              ★ {spa.rating}
            </span>
          </div>

          <p className="text-[10.5px] text-slate-400 truncate">{spa.address}</p>

          <div className="pt-1.5 border-t border-slate-700/60 flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onGetDirections && onGetDirections(spa);
              }}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white bg-sky-600 hover:bg-sky-500 cursor-pointer transition-colors"
            >
              Chỉ đường
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onBook && onBook(spa);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer transition-colors ${
                isVet
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-orange-500 hover:bg-orange-600'
              }`}
            >
              Đặt lịch ngay
            </button>
          </div>
        </div>
      </Popup>
    </LeafletMarker>
  );
};
export default PetMarker;
