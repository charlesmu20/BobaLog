import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { BADGE_RULES } from "./badges";
import { getUserStats } from "./stats";

export async function checkAndAwardBadges(uid: string): Promise<void> {
  const db = getFirestore();

  const [stats, existingSnap] = await Promise.all([
    getUserStats(uid),
    db.collection("userBadges").where("uid", "==", uid).get(),
  ]);
  const existingDocs = new Map(existingSnap.docs.map((doc) => [doc.data().badgeId as string, doc]));

 
  const writes: Promise<unknown>[] = [];

  for (const rule of BADGE_RULES) {
    const unlocked = existingDocs.has(rule.id);
    const qualifies = rule.check(stats);

    if (!unlocked && qualifies) {
      const docId = `${uid}_${rule.id}`;
      writes.push(
        db.collection("userBadges").doc(docId).set({
          uid,
          badgeId: rule.id,
          unlockedAt: FieldValue.serverTimestamp(),
        })
      );
    } else if (unlocked && !qualifies) {
      writes.push(existingDocs.get(rule.id)!.ref.delete());
    }
  }

  await Promise.all(writes);
}