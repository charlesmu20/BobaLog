"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { collection, query, where, onSnapshot, doc, setDoc, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

type RatingsSnapshot = { ratings: number[]; myRating: number | null; ratingsError: boolean };
const EMPTY_RATINGS_SNAPSHOT: RatingsSnapshot = { ratings: [], myRating: null, ratingsError: false };

export function useRatings(brandSlug: string, drinkId: string, uid: string | null) {
  const stateRef = useRef<RatingsSnapshot>(EMPTY_RATINGS_SNAPSHOT);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      stateRef.current = { ...stateRef.current, ratingsError: false };
      onStoreChange();

      const q = query(
        collection(db, "ratings"),
        where("brandSlug", "==", brandSlug),
        where("drinkId", "==", drinkId)
      );
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const values: number[] = [];
          let mine: number | null = null;
          snapshot.docs.forEach((d) => {
            const data = d.data();
            values.push(data.rating);
            if (uid && data.uid === uid) {
              mine = data.rating;
            }
          });
          stateRef.current = { ratings: values, myRating: mine, ratingsError: false };
          onStoreChange();
        },
        (error) => {
          console.error("ratings監聽失敗", error);
          stateRef.current = { ...stateRef.current, ratingsError: true };
          onStoreChange();
        }
      );
      return () => unsubscribe();
    },
    [brandSlug, drinkId, uid]
  );

  const getSnapshot = useCallback(() => stateRef.current, []);

  const { ratings, myRating, ratingsError } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const average = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  const submitRating = async (rating: number) => {
    if (!uid) return;
    const ref = doc(db, "ratings", `${uid}_${drinkId}`);
    await setDoc(ref, { uid, brandSlug, drinkId, rating, createdAt: Date.now() });
  };

  const clearRating = async () => {
    if (!uid) return;
    const ref = doc(db, "ratings", `${uid}_${drinkId}`);
    await deleteDoc(ref);
  };

  return { average, count: ratings.length, myRating, ratingsError, submitRating, clearRating };
}

export type DrinkRatingSummary = { average: number; count: number };

export function useBrandRatings(brandSlug: string) {
  const [ratingsByDrink, setRatingsByDrink] = useState<Record<string, DrinkRatingSummary>>({});

  useEffect(() => {
    const q = query(collection(db, "ratings"), where("brandSlug", "==", brandSlug));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const sums: Record<string, { total: number; count: number }> = {};
        snapshot.docs.forEach((d) => {
          const data = d.data();
          const drinkId = data.drinkId as string;
          if (!sums[drinkId]) sums[drinkId] = { total: 0, count: 0 };
          sums[drinkId].total += data.rating;
          sums[drinkId].count += 1;
        });
        const result: Record<string, DrinkRatingSummary> = {};
        for (const [drinkId, { total, count }] of Object.entries(sums)) {
          result[drinkId] = { average: total / count, count };
        }
        setRatingsByDrink(result);
      },
      (error) => console.error("brandRatings監聽失敗", error)
    );
    return () => unsubscribe();
  }, [brandSlug]);

  return ratingsByDrink;
}