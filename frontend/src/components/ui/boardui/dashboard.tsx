import type { InputHTMLAttributes, ReactNode } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { Button } from "./button";

// BoardUI Search Field pattern adapted to KABAW's location results.
export function SearchField({ onClear, value, ...props }: InputHTMLAttributes<HTMLInputElement> & {
  onClear: () => void;
  value: string;
}) {
  return (
    <div className="board-search">
      <MagnifyingGlass weight="bold" size={18} aria-hidden="true" />
      <input {...props} value={value} type="search" />
      {value && <Button iconOnly leadingIcon={X} variant="ghost" size="small" aria-label="Clear location search" onClick={onClear} />}
    </div>
  );
}

// BoardUI Stat Cards footer layout with a slot for dates or source context.
export function StatCard({ icon, label, value, footer }: { icon: ReactNode; label: string; value: ReactNode; footer: ReactNode }) {
  return (
    <article className="monitor-stat">
      <div className="monitor-stat-body">
        <div className="monitor-stat-icon" aria-hidden="true">{icon}</div>
        <div className="monitor-stat-content"><div>{label}</div><strong>{value}</strong></div>
      </div>
      <div className="monitor-stat-footer">{footer}</div>
    </article>
  );
}
