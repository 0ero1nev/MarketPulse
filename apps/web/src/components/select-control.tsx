import type { ComponentPropsWithoutRef } from "react";

export function SelectControl(props: ComponentPropsWithoutRef<"select">) {
  return (
    <span className="select-control">
      <select {...props} />
      <span className="select-chevron" aria-hidden="true" />
    </span>
  );
}
