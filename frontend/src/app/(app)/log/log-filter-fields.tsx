import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ACTION_KINDS, type LogFilters } from "@/log/filters";
import { ChoiceField, type Choice } from "../choice-field";

type Props = {
  /** In the order to offer them. */
  members: Choice[];
  chosen: LogFilters;
  /** Called for the buttons. The days are only in the form until it is sent. */
  onChange: (chosen: LogFilters) => void;
  /** The fields for the days take over those of the filters when this changes. */
  daysKey: string;
  /** Below the days. */
  children?: ReactNode;
};

/** The fields for the filters of the log, inside a form. They scroll if there is too little room. */
export function LogFilterFields({
  members,
  chosen,
  onChange,
  daysKey,
  children,
}: Props) {
  const t = useTranslations();
  const id = useId();

  return (
    // The padding leaves room for the focus ring, which would be cut off.
    <FieldGroup className="-mx-4 w-auto overflow-y-auto px-4 py-1">
      <ChoiceField
        label={t("log.action")}
        choices={ACTION_KINDS.map((kind) => ({
          id: kind,
          name: t(`log.kinds.${kind}`),
        }))}
        chosen={chosen.kinds}
        onChange={(ids) =>
          onChange({
            ...chosen,
            kinds: ACTION_KINDS.filter((kind) => ids.includes(kind)),
          })
        }
        multiple
      />
      <ChoiceField
        label={t("log.member")}
        choices={members}
        chosen={chosen.members}
        onChange={(ids) => onChange({ ...chosen, members: ids })}
        multiple
      />
      {/* The panel of a PC is too narrow for both in one row. */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
        {(["from", "to"] as const).map((name) => (
          <Field key={name}>
            <FieldLabel htmlFor={id + name}>{t(`analysis.${name}`)}</FieldLabel>
            <Input
              // A field someone has changed only follows the filters when it is new itself.
              key={daysKey}
              id={id + name}
              name={name}
              type="date"
              // What the backend accepts, so that the browser explains it in the person's language.
              min="2000-01-01"
              max="2099-12-31"
              defaultValue={chosen[name]}
            />
          </Field>
        ))}
      </div>
      {children}
    </FieldGroup>
  );
}

/** The filters with the days from the form, and without unknown members of the address, which the buttons can't show. */
export function withDaysOf(
  form: HTMLFormElement,
  chosen: LogFilters,
  members: Choice[],
): LogFilters {
  const days = new FormData(form);
  return {
    ...chosen,
    members: members
      .map(({ id }) => id)
      .filter((id) => chosen.members.includes(id)),
    from: String(days.get("from")) || undefined,
    to: String(days.get("to")) || undefined,
  };
}
