import React, { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react';
import { storage } from '@/shared/utils/storage';
import { validateUserVoucher } from '@/features/spa/services/streakService';
import { promoService } from '@/features/spa/services/promoService';
import { useAuthContext } from '@/features/auth/context/AuthContext';
import { calculateRegionShippingFee } from '@/shared/utils/constants';

const CartContext = createContext(null);

const GUEST_CART_KEY = 'cart_items_guest';
const BUY_NOW_SESSION_KEY = 'petosory_buy_now_item';

const getCartKeyForUser = (user) =>
  user?.email ? `cart_items_${String(user.email).trim().toLowerCase()}` : GUEST_CART_KEY;

const mergeItemLists = (baseList = [], incomingList = []) => {
  const byId = new Map();
  baseList.forEach((item) => {
    if (item?.id) byId.set(item.id, { ...item });
  });
  incomingList.forEach((item) => {
    if (!item?.id) return;
    if (byId.has(item.id)) {
      const existing = byId.get(item.id);
      byId.set(item.id, {
        ...existing,
        quantity: (Number(existing.quantity) || 0) + (Number(item.quantity) || 1),
      });
    } else {
      byId.set(item.id, { ...item });
    }
  });
  return Array.from(byId.values());
};

const readBuyNowSession = () => {
  try {
    const raw = sessionStorage.getItem(BUY_NOW_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const CartProvider = ({ children }) => {
  const auth = useAuthContext();
  const user = auth?.user || null;
  const userEmail = user?.email ? String(user.email).trim().toLowerCase() : null;

  const [items, setItems] = useState(() => {
    const initialKey = getCartKeyForUser(user);
    const saved = storage.get(initialKey, null);
    if (Array.isArray(saved)) return saved;
    return [];
  });

  const [selectedIds, setSelectedIds] = useState(() => items.map((i) => i.id));
  const [buyNowItem, setBuyNowItem] = useState(() => readBuyNowSession());

  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoCode, setPromoCode] = useState('');
  const [promoAutoRemovedNotice, setPromoAutoRemovedNotice] = useState('');
  const [coinsDiscount, setCoinsDiscount] = useState(0);

  const prevUserEmailRef = useRef(userEmail);

  // TC07: Merge guest cart into account cart strictly on actual Guest -> User login transition
  useEffect(() => {
    const prevEmail = prevUserEmailRef.current;
    if (prevEmail !== userEmail) {
      if (userEmail) {
        const guestItems = storage.get(GUEST_CART_KEY, []);
        const userKey = `cart_items_${userEmail}`;
        const existingUserItems = storage.get(userKey, []);
        const merged = mergeItemLists(
          Array.isArray(existingUserItems) ? existingUserItems : [],
          Array.isArray(guestItems) ? guestItems : []
        );
        storage.set(userKey, merged);
        storage.remove(GUEST_CART_KEY);
        setItems(merged);
        setSelectedIds(merged.map((i) => i.id));
      } else {
        // Logged out -> switch back to guest cart
        const guestItems = storage.get(GUEST_CART_KEY, []);
        const safeGuest = Array.isArray(guestItems) ? guestItems : [];
        setItems(safeGuest);
        setSelectedIds(safeGuest.map((i) => i.id));
      }
      prevUserEmailRef.current = userEmail;
    }
  }, [userEmail]);

  // Persist current cart ONLY under active user/guest key (skip during login transition frame)
  useEffect(() => {
    if (prevUserEmailRef.current !== userEmail) return;
    const activeKey = getCartKeyForUser(user);
    storage.set(activeKey, items);
  }, [items, user, userEmail]);

  // Keep selectedIds valid whenever items change
  useEffect(() => {
    const validIds = new Set(items.map((i) => i.id));
    setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [items]);

  const addToCart = (product, quantity = 1) => {
    const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));
    setItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.id === product.id);
      if (existingIndex > -1) {
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          price: product.price ?? next[existingIndex].price,
          quantity: next[existingIndex].quantity + safeQty,
        };
        return next;
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: product.price,
          image: product.image,
          brand: product.brand || 'Petosory',
          quantity: safeQty,
        },
      ];
    });
    setSelectedIds((prev) => (prev.includes(product.id) ? prev : [...prev, product.id]));
  };

  const updateQuantity = (productId, newQuantity) => {
    const num = Number(newQuantity);
    if (!Number.isInteger(num) || num < 0) return false;
    if (num === 0) {
      removeFromCart(productId);
      return true;
    }
    setItems((prev) =>
      prev.map((item) => (item.id === productId ? { ...item, quantity: num } : item))
    );
    return true;
  };

  const updateItemPrices = (priceMap = {}) => {
    setItems((prev) =>
      prev.map((item) =>
        priceMap[item.id] !== undefined ? { ...item, price: Number(priceMap[item.id]) } : item
      )
    );
    setBuyNowItem((prev) => {
      if (!prev || priceMap[prev.id] === undefined) return prev;
      const updated = { ...prev, price: Number(priceMap[prev.id]) };
      try {
        sessionStorage.setItem(BUY_NOW_SESSION_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const removeFromCart = (productId) => {
    setItems((prev) => prev.filter((item) => item.id !== productId));
    setSelectedIds((prev) => prev.filter((id) => id !== productId));
  };

  const removeItemsByIds = (idsToRemove = []) => {
    const idSet = new Set(idsToRemove);
    setItems((prev) => prev.filter((item) => !idSet.has(item.id)));
    setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    setPromoDiscount(0);
    setPromoCode('');
    setCoinsDiscount(0);
  };

  const clearCart = () => {
    setItems([]);
    setSelectedIds([]);
    setPromoDiscount(0);
    setPromoCode('');
    setCoinsDiscount(0);
    setPromoAutoRemovedNotice('');
  };

  const toggleSelectItem = (productId) => {
    setSelectedIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i.id));
    }
  };

  // TC03: Buy Now isolated session
  const startBuyNow = (product, quantity = 1) => {
    const payload = {
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      brand: product.brand || 'Petosory',
      quantity: Math.max(1, Math.floor(Number(quantity) || 1)),
    };
    setBuyNowItem(payload);
    try {
      sessionStorage.setItem(BUY_NOW_SESSION_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  };

  const clearBuyNow = () => {
    setBuyNowItem(null);
    try {
      sessionStorage.removeItem(BUY_NOW_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const selectedItems = useMemo(() => {
    const set = new Set(selectedIds);
    return items.filter((i) => set.has(i.id));
  }, [items, selectedIds]);

  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const selectedCount = selectedItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = selectedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = calculateRegionShippingFee('hanoi_inner', subtotal);

  // TC17: Auto-remove voucher & recalculate whenever selectedSubtotal drops below minOrderValue
  useEffect(() => {
    if (!promoCode) return;
    const platformCheck = promoService.validateVoucher(promoCode, subtotal, userEmail || '', 'shop');
    if (platformCheck.found) {
      if (!platformCheck.valid) {
        const removedCode = promoCode;
        setPromoCode('');
        setPromoDiscount(0);
        setPromoAutoRemovedNotice(
          `Đã tự động gỡ mã ${removedCode}: ${platformCheck.message}`
        );
      } else if (platformCheck.discount !== promoDiscount) {
        setPromoDiscount(platformCheck.discount);
      }
      return;
    }

    // Also auto-remove personal user voucher if it expired (outdated), was used, or is wrong category
    const userVoucherCheck = validateUserVoucher(user, promoCode, 'shop');
    if (userVoucherCheck.found && !userVoucherCheck.valid) {
      const removedCode = promoCode;
      setPromoCode('');
      setPromoDiscount(0);
      setPromoAutoRemovedNotice(
        `Đã tự động gỡ mã ${removedCode}: ${userVoucherCheck.message}`
      );
    }
  }, [subtotal, promoCode, userEmail, user, promoDiscount]);

  const applyPromoCode = (code) => {
    const cleanCode = (code || '').trim().toUpperCase();
    setPromoAutoRemovedNotice('');

    // 1. Check Admin-managed platform vouchers first (Shop category ONLY)
    const platformCheck = promoService.validateVoucher(cleanCode, subtotal, userEmail || '', 'shop');
    if (platformCheck.found) {
      if (!platformCheck.valid) {
        return { success: false, code: platformCheck.code, message: platformCheck.message };
      }
      setPromoDiscount(platformCheck.discount);
      setPromoCode(platformCheck.voucher.code);
      return { success: true, message: platformCheck.message };
    }

    // 2. Check personal user vouchers (Shop category ONLY, enforces active vs used vs outdated & expiresAt!)
    const userVoucherCheck = validateUserVoucher(user, cleanCode, 'shop');
    if (userVoucherCheck.found) {
      if (!userVoucherCheck.valid) {
        return {
          success: false,
          code: userVoucherCheck.code,
          message: userVoucherCheck.message,
        };
      }
      setPromoDiscount(userVoucherCheck.voucher.discount);
      setPromoCode(userVoucherCheck.voucher.code);
      return {
        success: true,
        message: userVoucherCheck.message,
      };
    }

    return {
      success: false,
      code: 'VOUCHER_INVALID',
      message: `Mã giảm giá "${cleanCode}" không hợp lệ hoặc không tồn tại.`,
    };
  };

  const removePromoCode = () => {
    setPromoCode('');
    setPromoDiscount(0);
    setPromoAutoRemovedNotice('');
  };

  const effectiveCoinsDiscount = Math.min(
    coinsDiscount,
    Math.max(0, subtotal + shippingFee - promoDiscount)
  );
  const finalTotal = Math.max(0, subtotal + shippingFee - promoDiscount - effectiveCoinsDiscount);

  return (
    <CartContext.Provider
      value={{
        items,
        selectedIds,
        selectedItems,
        selectedCount,
        toggleSelectItem,
        toggleSelectAll,
        addToCart,
        updateQuantity,
        updateItemPrices,
        removeFromCart,
        removeItemsByIds,
        clearCart,
        buyNowItem,
        startBuyNow,
        clearBuyNow,
        cartCount,
        subtotal,
        shippingFee,
        promoDiscount,
        promoCode,
        promoAutoRemovedNotice,
        applyPromoCode,
        removePromoCode,
        coinsDiscount: effectiveCoinsDiscount,
        setCoinsDiscount,
        finalTotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCartContext = () => useContext(CartContext);
