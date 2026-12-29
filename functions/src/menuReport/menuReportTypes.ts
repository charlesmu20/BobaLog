
import { createHash } from "crypto";

export type AppliedChange = {
  diffId: string;
  kind: "drink" | "addOn";
  type: "newItem" | "priceMismatch" | "possiblyRemoved";
  name: string;
  drinkId?: string;
  previousState: unknown;
  reverted: boolean;
};

export function computeDrinkId(slug: string, name: string): string {
  return (
    parseInt(createHash("md5").update(`${slug}-${name}`).digest("hex").slice(0, 8), 16) % 10000000
  ).toString();
}
