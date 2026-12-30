import { chosenKindIn } from "@/categories/kind";
import { fetchExport } from "@/entries/entries";
import { filtersIn, searchIn } from "@/entries/filters";
import { periodIn, rangeOf } from "@/entries/period";
import { requireSession } from "@/session/session";

/** The entries that `/entries` finds with the same address as an Excel file, without its limit, or with `all=true` those of all time. */
export async function GET(request: Request): Promise<Response> {
  const { household } = await requireSession();
  const { searchParams } = new URL(request.url);
  if (searchParams.get("all") === "true") {
    return download(await fetchExport(household.id), "entries.xlsx");
  }
  const params = Object.fromEntries(
    [...new Set(searchParams.keys())].map((name) => {
      const values = searchParams.getAll(name);
      return [name, values.length === 1 ? values[0] : values];
    }),
  );
  const period = periodIn(params);
  if (!period) {
    return new Response(null, { status: 400 });
  }
  const search = searchIn(params);
  const filters = { ...filtersIn(params), kind: chosenKindIn(params), search };
  const { from, to } = rangeOf(period);
  return download(
    await fetchExport(household.id, { period, filters }),
    // A search covers all dates. Its text stays out of the name, because it may be private.
    search ? "entries.xlsx" : `entries-${from}-to-${to}.xlsx`,
  );
}

function download(file: Blob | undefined, name: string): Response {
  if (!file) {
    return new Response(null, { status: 502 });
  }
  return new Response(file, {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
