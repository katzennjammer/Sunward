"use client";

import type { CSSProperties } from "react";
import { COUNTRIES } from "@/data/countries";

/** "Where are you from?" (optional): ISO codes, English names. */
export function CountrySelect({ id, value, onChange, style }: { id?: string; value: string | null; onChange: (code: string | null) => void; style?: CSSProperties }) {
  return (
    <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} style={style}>
      <option value="">Not shown</option>
      {COUNTRIES.map(([code, name]) => (
        <option key={code} value={code}>
          {name}
        </option>
      ))}
    </select>
  );
}
