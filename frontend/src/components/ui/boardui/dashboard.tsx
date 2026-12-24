import type { InputHTMLAttributes } from "react";
import { RiCloseLine, RiSearchLine } from "@remixicon/react";
import { Button } from "./button";

// BoardUI Search Field pattern adapted to KABAW's location results.
export function SearchField({
  onClear,
  value,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  onClear: () => void;
  value: string;
}) {
  return (
    <div className="board-search">
      <RiSearchLine className="size-[18px] shrink-0" aria-hidden="true" />
      <input {...props} value={value} type="search" />
      {value && (
        <Button
          iconOnly
          leadingIcon={RiCloseLine}
          variant="ghost"
          size="small"
          aria-label="Clear location search"
          onClick={onClear}
        />
      )}
    </div>
  );
}
