import { useTranslations } from "next-intl";
import { FieldGroup } from "@/components/ui/field";
import type { CategoryKind } from "@/categories/kind";
import { NO_CATEGORY, type Filters } from "@/entries/filters";
import { ChoiceField, type Choice } from "../choice-field";

/** What people can filter by. */
export type FilterChoices = {
  /** Whether people can choose categories of both kinds at once, instead of only those of the chosen kind. */
  withBothKinds: boolean;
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

/** The buttons for the filters, with the categories. Whoever uses them decides when the choice applies, and lets them scroll. */
export function FilterFields({ choices, chosen, onChange }: Props) {
  const t = useTranslations("entries");

  return (
    // The padding leaves room for the focus ring, which would be cut off.
    <FieldGroup className="-mx-4 w-auto overflow-y-auto px-4 py-1">
      {categoryGroups(choices, chosen).map(({ label, choices }) => (
        <ChoiceField
          key={label}
          label={t(label)}
          // The other two groups already have a title, and the button says enough.
          isLabelHidden={label === "noCategory"}
          choices={choices}
          // Those of the other groups too, so that a click keeps them.
          chosen={chosen.categories}
          onChange={(categories) => onChange({ ...chosen, categories })}
          multiple
        />
      ))}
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

type CategoryGroup = {
  /** The key of its text. */
  label: "category" | "income" | "spendings" | "noCategory";
  choices: Choice[];
};

/** The categories on offer: those of the chosen kind, or those of each kind and once the one for entries without a category. */
function categoryGroups(
  { withBothKinds, categories }: FilterChoices,
  { kind = "SPENDING" }: Filters,
): CategoryGroup[] {
  if (!withBothKinds) {
    return [{ label: "category", choices: categories[kind] }];
  }
  const isCategory = ({ id }: Choice) => id !== NO_CATEGORY;
  const groups: CategoryGroup[] = [
    { label: "income", choices: categories.INCOME.filter(isCategory) },
    { label: "spendings", choices: categories.SPENDING.filter(isCategory) },
    {
      label: "noCategory",
      choices: categories.SPENDING.filter((choice) => !isCategory(choice)),
    },
  ];
  return groups.filter(({ choices }) => choices.length > 0);
}

/**
 * The filters for the address: in the order on offer, whatever the order of the taps. Leaves out unknown IDs
 * of the address before, which the buttons can't show.
 */
export function offeredOnly(choices: FilterChoices, chosen: Filters): Filters {
  return {
    ...chosen,
    categories: chosenOf(
      categoryGroups(choices, chosen).flatMap(({ choices }) => choices),
      chosen.categories,
    ),
    members: chosenOf(choices.members, chosen.members),
  };
}

/**
 * The filters for a page that shows one kind, from those of a page with both. Keeps the categories if all are of
 * one kind, and chooses that kind. "No category" fits both.
 */
export function filtersOfOneKind(
  { categories }: FilterChoices,
  chosen: Filters,
): Filters {
  const hasAnyOf = (kind: CategoryKind) =>
    categories[kind].some(
      ({ id }) => id !== NO_CATEGORY && chosen.categories.includes(id),
    );
  if (!hasAnyOf("INCOME")) {
    return chosen;
  }
  return hasAnyOf("SPENDING")
    ? { ...chosen, categories: [] }
    : { ...chosen, kind: "INCOME" };
}

function chosenOf(choices: Choice[], chosen: string[]): string[] {
  return choices.map(({ id }) => id).filter((id) => chosen.includes(id));
}
