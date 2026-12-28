import { useTranslations } from "next-intl";
import { FieldGroup } from "@/components/ui/field";
import type { CategoryKind } from "@/categories/kind";
import type { Filters } from "@/entries/filters";
import { ChoiceField, type Choice } from "../choice-field";

/** What people can filter by. */
export type FilterChoices = {
  /** Those of each kind in the order to offer them, with the one for entries without a category. */
  categories: Record<CategoryKind, Choice[]>;
  /** In the order to offer them. */
  members: Choice[];
};

type Props = {
  choices: FilterChoices;
  chosen: Filters;
  onChange: (chosen: Filters) => void;
};

/** The buttons for the filters, with the categories of the chosen kind. Whoever uses them decides when the choice applies, and lets them scroll. */
export function FilterFields({ choices, chosen, onChange }: Props) {
  const t = useTranslations("entries");

  return (
    // The padding leaves room for the focus ring, which would be cut off.
    <FieldGroup className="-mx-4 w-auto overflow-y-auto px-4 py-1">
      <ChoiceField
        label={t("category")}
        choices={choices.categories[chosen.kind ?? "SPENDING"]}
        chosen={chosen.categories}
        onChange={(categories) => onChange({ ...chosen, categories })}
        multiple
      />
      <ChoiceField
        label={t("member")}
        choices={choices.members}
        chosen={chosen.members}
        onChange={(members) => onChange({ ...chosen, members })}
        multiple
      />
    </FieldGroup>
  );
}

/**
 * The filters for the address: in the order on offer, whatever the order of the taps. Leaves out unknown IDs
 * of the address before, which the buttons can't show.
 */
export function offeredOnly(
  { categories, members }: FilterChoices,
  chosen: Filters,
): Filters {
  return {
    ...chosen,
    categories: chosenOf(
      categories[chosen.kind ?? "SPENDING"],
      chosen.categories,
    ),
    members: chosenOf(members, chosen.members),
  };
}

function chosenOf(choices: Choice[], chosen: string[]): string[] {
  return choices.map(({ id }) => id).filter((id) => chosen.includes(id));
}
