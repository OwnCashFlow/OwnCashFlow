import type { Member } from "@/api/generated";
import type { Choice } from "./choice-field";

/** The members to filter by, in their order, with the inactive ones last. What they did before still counts. */
export function memberChoices(members: Member[]): Choice[] {
  return [
    ...members.filter(({ active }) => active),
    ...members.filter(({ active }) => !active),
  ].map(({ userId, displayName }) => ({ id: userId, name: displayName }));
}
