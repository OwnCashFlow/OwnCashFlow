import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { Category } from "@/api/generated";
import { fetchCategories } from "@/categories/categories";
import { kindIn, type KindParams } from "@/categories/kind";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { requireSession } from "@/session/session";
import { AddCategory } from "./add-category";
import { CategoryActions } from "./category-actions";

type Props = {
  searchParams: Promise<KindParams>;
};

/** The categories of the kind in the address. */
export default async function CategoriesPage({ searchParams }: Props) {
  const { household } = await requireSession();
  const kind = kindIn(await searchParams);
  const all = await fetchCategories(household.id, await getLocale());
  const categories = all.filter((category) => category.kind === kind);
  const archived = categories.filter((category) => category.archived);
  const t = await getTranslations("categories");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <AddCategory householdId={household.id} kind={kind} />
      </header>
      <ToggleGroup
        aria-label={t("kind")}
        value={[kind]}
        variant="outline"
        size="lg"
        spacing={0}
        className="w-full"
      >
        <ToggleGroupItem
          value="SPENDING"
          className="flex-1"
          nativeButton={false}
          render={<Link href="/categories" />}
        >
          {t("spendings")}
        </ToggleGroupItem>
        <ToggleGroupItem
          value="INCOME"
          className="flex-1"
          nativeButton={false}
          render={<Link href="/categories?kind=income" />}
        >
          {t("income")}
        </ToggleGroupItem>
      </ToggleGroup>
      <CategoryList
        householdId={household.id}
        categories={categories.filter((category) => !category.archived)}
      />
      {archived.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{t("archived")}</h2>
          <CategoryList householdId={household.id} categories={archived} />
        </section>
      )}
    </main>
  );
}

function CategoryList({
  householdId,
  categories,
}: {
  householdId: string;
  categories: Category[];
}) {
  return (
    <ItemGroup className="gap-2">
      {categories.map((category) => (
        <Item key={category.id} variant="outline" role="listitem">
          <ItemContent className="min-w-0">
            <ItemTitle className="line-clamp-none text-base wrap-anywhere">
              {category.name}
            </ItemTitle>
          </ItemContent>
          <ItemActions>
            <CategoryActions householdId={householdId} category={category} />
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}
