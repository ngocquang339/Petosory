import { INITIAL_USER } from '../utils/constants';
import { authService } from './authService';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));

export const MAX_PETS = 5;

export const DEFAULT_FALLBACK_PET = {
  id: 'pet-default-dog',
  name: 'Lucky',
  type: 'dog',
  breed: 'Corgi Pembroke',
  age: '8 tháng',
  weight: '8.5 kg',
  gender: 'Đực',
  avatar: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=200&auto=format&fit=crop&q=80',
};

const getCurrentUserFromStorage = () => {
  let user = authService.getCurrentUser();
  if (!user) {
    const cleanInitial = { ...INITIAL_USER, pets: [] };
    authService.setCurrentUser(cleanInitial);
    user = cleanInitial;
  }
  return user;
};

export const userService = {
  async getProfile() {
    await delay();
    return getCurrentUserFromStorage();
  },

  async updateProfile(profileData) {
    await delay(300);
    const user = getCurrentUserFromStorage();
    const updated = { ...user, ...profileData };
    authService.setCurrentUser(updated);

    // Đồng bộ thông tin mới sang bảng 'users' trên Supabase Cloud
    if (isSupabaseConfigured && updated.id) {
      try {
        await supabase
          .from('users')
          .update({
            full_name: updated.fullName,
            phone: updated.phone || null,
            avatar_url: updated.avatar || null,
          })
          .eq('id', updated.id);
      } catch (err) {
        console.warn('Lỗi cập nhật profile lên Supabase users:', err);
      }
    }

    return updated;
  },

  async getPets() {
    await delay();
    const user = getCurrentUserFromStorage();
    return user.pets || [];
  },

  async addPet(petData, { includeDefaultPetIfEmpty = false } = {}) {
    await delay(250);
    const user = getCurrentUserFromStorage();
    const existingPets = Array.isArray(user.pets) ? user.pets : [];
    const basePets =
      includeDefaultPetIfEmpty && existingPets.length === 0
        ? [{ ...DEFAULT_FALLBACK_PET }]
        : [...existingPets];

    if (basePets.length >= MAX_PETS) {
      throw new Error(`Bạn chỉ có thể thêm tối đa ${MAX_PETS} bé thú cưng.`);
    }

    const newPet = {
      id: 'pet-' + Date.now(),
      avatar:
        petData.type === 'cat'
          ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=200&auto=format&fit=crop&q=80'
          : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=200&auto=format&fit=crop&q=80',
      ...petData,
    };
    const updatedPets = [...basePets, newPet];
    const updated = { ...user, pets: updatedPets };
    authService.setCurrentUser(updated);
    return newPet;
  },

  async updatePet(petId, patch = {}) {
    await delay(150);
    const user = getCurrentUserFromStorage();
    const pets = Array.isArray(user.pets) ? user.pets : [];
    let updatedPet = null;
    const updatedPets = pets.map((p) => {
      if (p.id !== petId) return p;
      updatedPet = { ...p, ...patch };
      return updatedPet;
    });
    const updated = { ...user, pets: updatedPets };
    authService.setCurrentUser(updated);
    return updatedPet;
  },

  async deletePet(petId) {
    await delay(200);
    const user = getCurrentUserFromStorage();
    const updatedPets = (user.pets || []).filter((p) => p.id !== petId);
    const updated = { ...user, pets: updatedPets };
    authService.setCurrentUser(updated);
    return updatedPets;
  },
};

