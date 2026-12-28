import { Fragment } from "react";

type Props = {
  /** The label and the value, or the old and the new one. */
  rows: [label: string, value: string][];
};

/** The values of an action, each with its label in front. */
export function LabelledValues({ rows }: Props) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 wrap-anywhere whitespace-normal">
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          {/* Never breaks inside the word, whatever the values need. */}
          <dt className="whitespace-nowrap text-muted-foreground">{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
