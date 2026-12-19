"use client";

import "./directory-toolbar.css";
import { useRef, type ReactNode } from "react";
import { ChevronDown, Search, SlidersHorizontal, X, type LucideIcon } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./accordion";
import { Input } from "./input";

export function DirectorySelect<T extends string>({ label, value, onChange, icon: Icon, children }: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <label className="directory-select min-w-0">
      <span>{label}</span>
      <span className="relative mt-1 block">
        {Icon && <Icon className="directory-field-icon" aria-hidden="true" />}
        <select value={value} onChange={(event) => onChange(event.target.value as T)}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2" aria-hidden="true" />
      </span>
    </label>
  );
}

export function DirectoryToolbar({
  id, label, placeholder, hint, searchQuery, onSearchChange, changedSettings, children,
}: {
  id: string;
  label: string;
  placeholder: string;
  hint: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  changedSettings: number;
  children: ReactNode;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  return (
    <Accordion type="single" collapsible role="search" aria-label={label}>
      <AccordionItem value="filters" className="directory-toolbar grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1.5 border-0">
        <div className="relative text-muted-foreground">
          <label htmlFor={id} className="sr-only">{placeholder}</label>
          <span id={id + "-hint"} className="sr-only">{hint}</span>
          <Search className="directory-field-icon" aria-hidden="true" />
          <Input
            ref={searchRef}
            id={id}
            type="search"
            value={searchQuery}
            maxLength={200}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={placeholder}
            aria-describedby={id + "-hint"}
            className="h-9 py-1 pl-8 pr-9 font-normal text-foreground shadow-none placeholder-shown:pr-2 [&::-webkit-search-cancel-button]:hidden"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md hover:bg-muted hover:text-foreground"
              onClick={() => {
                onSearchChange("");
                searchRef.current?.focus();
              }}
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <AccordionTrigger className="min-h-9 gap-1 rounded-lg border border-input bg-card px-2.5 py-0 text-xs hover:border-primary/50 data-[state=open]:border-primary/40 data-[state=open]:bg-accent data-[state=open]:text-primary [&>svg]:size-3.5">
          <span className="inline-flex items-center gap-1">
            <SlidersHorizontal className="size-3" aria-hidden="true" />
            Filters &amp; sort
          </span>
          {changedSettings > 0 && (
            <span className="grid size-4 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">
              {changedSettings}
              <span className="sr-only">{changedSettings === 1 ? " setting changed" : " settings changed"}</span>
            </span>
          )}
        </AccordionTrigger>
        <div className="col-span-full -mx-1">
          <AccordionContent className="directory-controls px-1 pb-1 pt-1.5">
            {children}
          </AccordionContent>
        </div>
      </AccordionItem>
    </Accordion>
  );
}
