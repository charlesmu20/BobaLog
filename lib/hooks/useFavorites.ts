"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { collection, query, where, onSnapshot, doc, setDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";

type FavoriteBrandDoc = { slug: string; order: number };
type FavoriteDrinkDoc = { brandSlug: string; drinkId: string; order: number };

type Snapshot = {
  favoriteBrandDocs: FavoriteBrandDoc[];
  favoriteDrinkDocs: FavoriteDrinkDoc[];
  favoritesLoading: boolean;
  favoritesError: boolean;
};
const EMPTY_SNAPSHOT: Snapshot = {
  favoriteBrandDocs: [],
  favoriteDrinkDocs: [],
  favoritesLoading: true,
  favoritesError: false,
};

export function useFavorites(uid: string | null) {
  const [retryToken, setRetryToken] = useState(0);
  const stateRef = useRef<Snapshot>(EMPTY_SNAPSHOT);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!uid) return () => {};

      stateRef.current = { ...stateRef.current, favoritesLoading: true, favoritesError: false };
      onStoreChange();

      let brandsReady = false;
      let drinksReady = false;

      const brandsQuery = query(collection(db, "favoriteBrands"), where("uid", "==", uid));
      const unsubscribeBrands = onSnapshot(
        brandsQuery,
        (snapshot) => {
          const docs = snapshot.docs
            .map((d) => {
              const data = d.data();
              const order = typeof data.order === "number" ? data.order : (data.createdAt ?? 0);
              return { slug: data.slug as string, order };
            })
            .sort((a, b) => a.order - b.order);
          brandsReady = true;
          stateRef.current = {
            ...stateRef.current,
            favoriteBrandDocs: docs,
            favoritesLoading: !(brandsReady && drinksReady),
          };
          onStoreChange();
        },
        (error) => {
          console.error("favoriteBrands監聽失敗", error);
          brandsReady = true;
          stateRef.current = {
            ...stateRef.current,
            favoritesError: true,
            favoritesLoading: !(brandsReady && drinksReady),
          };
          onStoreChange();
        }
      );

      const drinksQuery = query(collection(db, "favoriteDrinks"), where("uid", "==", uid));
      const unsubscribeDrinks = onSnapshot(
        drinksQuery,
        (snapshot) => {
          const docs = snapshot.docs
            .map((d) => {
              const data = d.data();
              const order = typeof data.order === "number" ? data.order : (data.createdAt ?? 0);
              return { brandSlug: data.brandSlug as string, drinkId: data.drinkId as string, order };
            })
            .sort((a, b) => a.order - b.order);
          drinksReady = true;
          stateRef.current = {
            ...stateRef.current,
            favoriteDrinkDocs: docs,
            favoritesLoading: !(brandsReady && drinksReady),
          };
          onStoreChange();
        },
        (error) => {
          console.error("favoriteDrinks監聽失敗", error);
          drinksReady = true;
          stateRef.current = {
            ...stateRef.current,
            favoritesError: true,
            favoritesLoading: !(brandsReady && drinksReady),
          };
          onStoreChange();
        }
      );

      return () => {
        unsubscribeBrands();
        unsubscribeDrinks();
      };
    },
    [uid, retryToken]
  );

  const getSnapshot = useCallback(() => stateRef.current, []);

  const { favoriteBrandDocs, favoriteDrinkDocs, favoritesLoading, favoritesError } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot
  );

  const favoriteBrandSlugs = favoriteBrandDocs.map((d) => d.slug);
  const favoriteDrinkIds = favoriteDrinkDocs.map((d) => d.drinkId);
  const favoriteBrandSlugSet = new Set(favoriteBrandSlugs);
  const favoriteDrinkIdSet = new Set(favoriteDrinkIds);

  const toggleBrandFavorite = async (slug: string) => {
    if (!uid) return;

    const ref = doc(db, "favoriteBrands", `${uid}_${slug}`);
    if (favoriteBrandSlugSet.has(slug)) {
      await deleteDoc(ref);
    } else {
      const nextOrder = favoriteBrandDocs.length > 0 ? Math.max(...favoriteBrandDocs.map((d) => d.order)) + 1 : 0;
      await setDoc(ref, { uid, slug, order: nextOrder, createdAt: Date.now() });
    }
  };

  const toggleDrinkFavorite = async (brandSlug: string, drinkId: string) => {
    if (!uid) return;
    const ref = doc(db, "favoriteDrinks", `${uid}_${drinkId}`);
    if (favoriteDrinkIdSet.has(drinkId)) {
      await deleteDoc(ref);
    } else {
      const nextOrder = favoriteDrinkDocs.length > 0 ? Math.max(...favoriteDrinkDocs.map((d) => d.order)) + 1 : 0;
      await setDoc(ref, { uid, brandSlug, drinkId, order: nextOrder, createdAt: Date.now() });
    }
  };

  const reorderBrandFavorites = async (newOrderSlugs: string[]) => {
    if (!uid) return;
    const batch = writeBatch(db);
    newOrderSlugs.forEach((slug, index) => {
      batch.update(doc(db, "favoriteBrands", `${uid}_${slug}`), { order: index });
    });
    await batch.commit();
  };

  const reorderDrinkFavorites = async (newOrderDrinkIds: string[]) => {
    if (!uid) return;
    const batch = writeBatch(db);
    newOrderDrinkIds.forEach((drinkId, index) => {
      batch.update(doc(db, "favoriteDrinks", `${uid}_${drinkId}`), { order: index });
    });
    await batch.commit();
  };

  return {
    favoriteBrandSlugs: uid ? favoriteBrandSlugs : [],
    favoriteDrinkIds: uid ? favoriteDrinkIds : [],
    favoritesLoading,
    favoritesError,
    retryFavorites: () => setRetryToken((t) => t + 1),
    isBrandFavorited: (slug: string) => !!uid && favoriteBrandSlugSet.has(slug),
    isDrinkFavorited: (brandSlug: string, drinkId: string) => !!uid && favoriteDrinkIdSet.has(drinkId),
    toggleBrandFavorite,
    toggleDrinkFavorite,
    reorderBrandFavorites,
    reorderDrinkFavorites,
  };
}

export function useBrandFavoriteCount(slug: string) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const q = query(collection(db, "favoriteBrands"), where("slug", "==", slug));
    const unsubscribe = onSnapshot(q, (snapshot) => setCount(snapshot.size), (error) =>
      console.error("brandFavoriteCount監聽失敗", error)
    );
    return () => unsubscribe();
  }, [slug]);

  return count;
}

export function useDrinkFavoriteCount(drinkId: string) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const q = query(collection(db, "favoriteDrinks"), where("drinkId", "==", drinkId));
    const unsubscribe = onSnapshot(q, (snapshot) => setCount(snapshot.size), (error) =>
      console.error("drinkFavoriteCount監聽失敗", error)
    );
    return () => unsubscribe();
  }, [drinkId]);

  return count;
}
