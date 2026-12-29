"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";

export { useEffect, useMemo, useRef, useState };
export type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode };

type ThemeKind = "light" | "dark";

export type GrokTheme = {
  kind: ThemeKind;
  bg: { base: string; elevated: string };
  text: { primary: string; secondary: string; tertiary: string };
  border: { default: string; strong: string };
  fill: { secondary: string };
  radius: { sm: number; md: number; lg: number; xl: number; full: number };
  weight: { medium: number; semibold: number };
  font: { mono: string };
  dataviz: { categorical: string[]; other: string };
};

const LIGHT: Omit<GrokTheme, "dataviz"> = {
  kind: "light",
  bg: { base: "#FCFCFC", elevated: "#FCFCFC" },
  text: { primary: "#141414", secondary: "#141414BD", tertiary: "#14141499" },
  border: { default: "#1414141F", strong: "#14141433" },
  fill: { secondary: "#14141424" },
  radius: { sm: 4, md: 8, lg: 10, xl: 14, full: 9999 },
  weight: { medium: 500, semibold: 600 },
  font: { mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
};

const DARK: Omit<GrokTheme, "dataviz"> = {
  kind: "dark",
  bg: { base: "#070707", elevated: "#111111" },
  text: { primary: "#FCFCFC", secondary: "#FCFCFCBD", tertiary: "#FCFCFC99" },
  border: { default: "#FCFCFC1F", strong: "#FCFCFC33" },
  fill: { secondary: "#FCFCFC24" },
  radius: { sm: 4, md: 8, lg: 10, xl: 14, full: 9999 },
  weight: { medium: 500, semibold: 600 },
  font: { mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
};

let palette = ["#ff6b35", "#22a06b", "#d9822b"];

function currentKind(): ThemeKind {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function useGrokTheme(): GrokTheme {
  const [kind, setKind] = useState<ThemeKind>("light");
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setKind(media.matches ? "dark" : "light");
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const base = kind === "dark" ? DARK : LIGHT;
  return {
    ...base,
    dataviz: { categorical: palette, other: kind === "dark" ? "#FCFCFC5C" : "#1414145C" },
  };
}

export function Page({
  title,
  summary,
  width,
  palette: nextPalette,
  children,
}: {
  title: string;
  summary?: string;
  width?: "wide" | "default";
  palette?: string[];
  children: ReactNode;
}) {
  const theme = useGrokTheme();
  if (nextPalette && nextPalette.length > 0) palette = nextPalette;
  return (
    <div
      style={{
        minHeight: "100vh",
        background: theme.bg.base,
        color: theme.text.primary,
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
      }}
    >
      <div
        style={{
          boxSizing: "border-box",
          width: "100%",
          maxWidth: width === "wide" ? 1180 : 860,
          margin: "0 auto",
          padding: "20px 16px 36px",
        }}
      >
        <h1
          style={{
            margin: "0 0 6px",
            fontSize: 28,
            lineHeight: 1.15,
            fontWeight: 650,
            letterSpacing: "-0.03em",
            color: theme.text.primary,
          }}
        >
          {title}
        </h1>
        {summary ? (
          <p style={{ margin: "0 0 16px", fontSize: 14, lineHeight: 1.45, color: theme.text.secondary }}>{summary}</p>
        ) : null}
        {children}
      </div>
    </div>
  );
}

export function Input({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const theme = useGrokTheme();
  return (
    <input
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      style={{
        boxSizing: "border-box",
        width: "100%",
        minHeight: 36,
        padding: "7px 10px",
        borderRadius: theme.radius.md,
        border: `1px solid ${theme.border.default}`,
        background: theme.bg.base,
        color: theme.text.primary,
        fontSize: 13,
        outline: "none",
      }}
    />
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: T[];
}) {
  const theme = useGrokTheme();
  return (
    <div
      style={{
        display: "inline-flex",
        flexWrap: "wrap",
        gap: 3,
        padding: 3,
        borderRadius: theme.radius.full,
        border: `1px solid ${theme.border.default}`,
        background: theme.bg.base,
      }}
    >
      {options.map((option) => {
        const on = option === value;
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            style={{
              appearance: "none",
              border: "none",
              borderRadius: theme.radius.full,
              padding: "5px 10px",
              background: on ? theme.text.primary : "transparent",
              color: on ? theme.bg.base : theme.text.secondary,
              fontSize: 12,
              fontWeight: theme.weight.medium,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

export function Select<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label?: string;
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  const theme = useGrokTheme();
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12, color: theme.text.secondary }}>
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        style={{
          minHeight: 36,
          padding: "6px 10px",
          borderRadius: theme.radius.md,
          border: `1px solid ${theme.border.default}`,
          background: theme.bg.base,
          color: theme.text.primary,
          fontSize: 13,
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Status({
  tone,
  children,
}: {
  tone: "neutral" | "accent" | "warning" | "success";
  children: ReactNode;
}) {
  const theme = useGrokTheme();
  const color =
    tone === "success"
      ? theme.dataviz.categorical[1]
      : tone === "warning"
        ? theme.dataviz.categorical[2]
        : tone === "accent"
          ? theme.dataviz.categorical[0]
          : theme.text.tertiary;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "2px 7px",
        borderRadius: theme.radius.full,
        border: `1px solid ${color}`,
        color,
        fontSize: 11,
        fontWeight: theme.weight.medium,
        lineHeight: 1.3,
      }}
    >
      {children}
    </span>
  );
}

export function Rows({
  rows,
}: {
  rows: Array<{ lead: string; title: string; detail: string; meta: string }>;
}) {
  const theme = useGrokTheme();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%" }}>
      {rows.map((row) => (
        <div
          key={`${row.lead}-${row.title}`}
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) auto",
            gap: 8,
            padding: "8px 0",
            borderTop: `1px solid ${theme.border.default}`,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: theme.font.mono, fontSize: 11, color: theme.text.tertiary }}>{row.lead}</div>
            <div style={{ fontSize: 13.5, fontWeight: theme.weight.semibold, color: theme.text.primary }}>{row.title}</div>
            <div style={{ fontSize: 12.5, lineHeight: 1.4, color: theme.text.secondary }}>{row.detail}</div>
          </div>
          <div style={{ fontSize: 11, color: theme.text.tertiary, whiteSpace: "nowrap" }}>{row.meta}</div>
        </div>
      ))}
    </div>
  );
}

function assetSrc(src: string): string {
  if (src.startsWith("asset:")) return `/list-assets/${src.slice("asset:".length)}`;
  return src;
}

export function Image({
  src,
  alt,
  ratio,
  fit = "cover",
  width,
  height,
}: {
  src: string;
  alt: string;
  ratio?: string;
  fit?: "cover" | "contain";
  width?: number;
  height?: number;
}) {
  const aspect = ratio?.includes("/") ? ratio.replace("/", " / ") : undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={assetSrc(src)}
      alt={alt}
      style={{
        display: "block",
        width: width ?? "100%",
        height: height ?? (aspect ? undefined : "auto"),
        aspectRatio: height ? undefined : aspect,
        objectFit: fit,
        background: "#141a20",
      }}
    />
  );
}

type WeekEvent = { date: string; start: number; end: number; title: string; selected?: boolean };

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekdayLabel(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" });
}

export function WeekView({
  week,
  start,
  end,
  today,
  events,
}: {
  week: string;
  start: number;
  end: number;
  today: string;
  events: WeekEvent[];
}) {
  const theme = useGrokTheme();
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const hours = Array.from({ length: end - start }, (_, index) => start + index);
  const row = 36;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "44px repeat(7, minmax(0, 1fr))", width: "100%", border: `1px solid ${theme.border.default}`, borderRadius: theme.radius.lg, overflow: "hidden" }}>
      <div style={{ background: theme.bg.elevated }} />
      {days.map((day) => (
        <div
          key={day}
          style={{
            padding: "8px 4px",
            textAlign: "center",
            borderLeft: `1px solid ${theme.border.default}`,
            background: day === today ? theme.fill.secondary : theme.bg.elevated,
          }}
        >
          <div style={{ fontSize: 10, letterSpacing: "0.04em", textTransform: "uppercase", color: theme.text.tertiary }}>{weekdayLabel(day)}</div>
          <div style={{ fontFamily: theme.font.mono, fontSize: 13, fontWeight: theme.weight.semibold }}>{day.slice(8)}</div>
        </div>
      ))}
      <div>
        {hours.map((hour) => (
          <div key={hour} style={{ height: row, fontFamily: theme.font.mono, fontSize: 10, color: theme.text.tertiary, padding: "2px 4px", borderTop: `1px solid ${theme.border.default}` }}>
            {hour > 12 ? `${hour - 12}p` : hour === 12 ? "12p" : `${hour}a`}
          </div>
        ))}
      </div>
      {days.map((day) => (
        <div key={day} style={{ position: "relative", borderLeft: `1px solid ${theme.border.default}`, height: hours.length * row }}>
          {hours.map((hour) => (
            <div key={hour} style={{ height: row, borderTop: `1px solid ${theme.border.default}` }} />
          ))}
          {events
            .filter((event) => event.date === day)
            .map((event) => {
              const top = Math.max(0, (event.start - start) * row);
              const height = Math.max(18, (event.end - event.start) * row - 2);
              return (
                <div
                  key={`${event.date}-${event.start}-${event.title}`}
                  title={event.title}
                  style={{
                    position: "absolute",
                    left: 3,
                    right: 3,
                    top,
                    height,
                    overflow: "hidden",
                    borderRadius: 6,
                    padding: "3px 5px",
                    background: event.selected ? theme.dataviz.categorical[0] : theme.dataviz.categorical[1],
                    color: "#ffffff",
                    fontSize: 10.5,
                    lineHeight: 1.25,
                  }}
                >
                  {event.title}
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}

type MonthEvent = { date: string; title: string };

export function MonthView({
  month,
  today,
  events,
}: {
  month: string;
  today: string;
  events: MonthEvent[];
}) {
  const theme = useGrokTheme();
  const first = new Date(`${month}-01T12:00:00`);
  const startPad = first.getDay();
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: startPad + daysInMonth }, (_, index) => {
    if (index < startPad) return null;
    const day = index - startPad + 1;
    return `${month}-${String(day).padStart(2, "0")}`;
  });
  while (cells.length % 7 !== 0) cells.push(null);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", border: `1px solid ${theme.border.default}`, borderRadius: theme.radius.lg, overflow: "hidden" }}>
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
        <div key={label} style={{ padding: "6px 4px", textAlign: "center", fontSize: 10, letterSpacing: "0.04em", textTransform: "uppercase", color: theme.text.tertiary, background: theme.bg.elevated }}>
          {label}
        </div>
      ))}
      {cells.map((day, index) => (
        <div
          key={day ?? `empty-${index}`}
          style={{
            minHeight: 78,
            padding: 4,
            borderTop: `1px solid ${theme.border.default}`,
            borderLeft: index % 7 === 0 ? "none" : `1px solid ${theme.border.default}`,
            background: day === today ? theme.fill.secondary : theme.bg.base,
          }}
        >
          {day ? <div style={{ fontFamily: theme.font.mono, fontSize: 11, color: theme.text.secondary }}>{Number(day.slice(8))}</div> : null}
          {day
            ? events
                .filter((event) => event.date === day)
                .slice(0, 3)
                .map((event) => (
                  <div key={event.title} style={{ marginTop: 2, fontSize: 10, lineHeight: 1.25, color: theme.text.primary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {event.title}
                  </div>
                ))
            : null}
        </div>
      ))}
    </div>
  );
}

export function MapView() {
  return null;
}

void currentKind;
