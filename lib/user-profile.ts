import { doc, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "@/lib/firebase";

export async function syncUserProfile(user: User) {
  try {
    await setDoc(
      doc(db, "users", user.uid),
      { displayName: user.displayName ?? "使用者", photoURL: user.photoURL ?? null },
      { merge: true }
    );
  } catch {
  }
}
