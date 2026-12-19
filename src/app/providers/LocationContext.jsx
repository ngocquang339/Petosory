import React, { createContext, useContext, useState } from 'react';
import { CITIES } from '@/shared/utils/constants';
import {
  getCurrentPosition,
  isInsideHanoi,
  HANOI_DEFAULT_COORDS,
} from '@/shared/utils/maps';

const LocationContext = createContext(null);

export const LocationProvider = ({ children }) => {
  // Petosory hiện tại chỉ hoạt động trong phạm vi thành phố Hà Nội
  const [selectedCity, setSelectedCity] = useState(CITIES[0]); // Hà Nội
  const [userCoords, setUserCoords] = useState(HANOI_DEFAULT_COORDS);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);
  const [areaNotice, setAreaNotice] = useState(null);

  const selectCity = (cityId) => {
    const city = CITIES.find((c) => c.id === cityId) || CITIES[0];
    if (city.id !== 'hanoi') {
      setAreaNotice(
        `Hiện tại Petosory chỉ đang hoạt động và hỗ trợ định vị tại khu vực Hà Nội. Khu vực ${city.name} sẽ sớm được mở rộng trong thời gian tới!`
      );
      setSelectedCity(CITIES[0]);
      setUserCoords(HANOI_DEFAULT_COORDS);
      return;
    }
    setAreaNotice(null);
    setSelectedCity(CITIES[0]);
    setUserCoords({ lat: CITIES[0].lat, lng: CITIES[0].lng });
  };

  const locateUser = async () => {
    setIsLocating(true);
    setLocationError(null);
    try {
      const pos = await getCurrentPosition();
      if (!isInsideHanoi(pos.lat, pos.lng)) {
        const msg =
          'Vị trí hiện tại của bạn đang nằm ngoài phạm vi Hà Nội. Hiện tại Petosory chỉ hỗ trợ định vị và dịch vụ tại khu vực Hà Nội.';
        setAreaNotice(msg);
        setLocationError(msg);
        setUserCoords(HANOI_DEFAULT_COORDS);
        return HANOI_DEFAULT_COORDS;
      }
      setAreaNotice(null);
      setUserCoords(pos);
      return pos;
    } catch (err) {
      setLocationError(err.message || 'Không thể lấy vị trí hiện tại');
      return userCoords;
    } finally {
      setIsLocating(false);
    }
  };

  return (
    <LocationContext.Provider
      value={{
        cities: CITIES,
        selectedCity,
        selectCity,
        userCoords,
        setUserCoords,
        locateUser,
        isLocating,
        locationError,
        areaNotice,
        clearAreaNotice: () => setAreaNotice(null),
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export const useLocationContext = () => useContext(LocationContext);
