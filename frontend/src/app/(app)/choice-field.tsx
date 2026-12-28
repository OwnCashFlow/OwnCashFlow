import { useId } from "react";
import { Field, FieldTitle } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export type Choice = { id: string; name: string };

type Props = {
  label: string;
  /** Whether only screen readers get the label. */
  isLabelHidden?: boolean;
  /** In the order to offer them. */
  choices: Choice[];
  /** The IDs of those chosen. */
  chosen: string[];
  onChange: (chosen: string[]) => void;
  /** Whether people can choose several. */
  multiple?: boolean;
};

/** Offers all choices as buttons, so that each takes one tap. */
export function ChoiceField({
  label,
  isLabelHidden = false,
  choices,
  chosen,
  onChange,
  multiple = false,
}: Props) {
  const labelId = useId();

  return (
    <Field>
      <FieldTitle id={labelId} className={isLabelHidden ? "sr-only" : undefined}>
        {label}
      </FieldTitle>
      <ToggleGroup
        aria-labelledby={labelId}
        className="flex-wrap"
        variant="outline"
        size="lg"
        multiple={multiple}
        value={chosen}
        onValueChange={onChange}
      >
        {choices.map(({ id, name }) => (
          <ToggleGroupItem
            key={id}
            value={id}
            className="h-auto min-h-9 max-w-full py-1 text-base wrap-anywhere whitespace-normal aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  );
}
