import { Trash2 } from "lucide-react";
import { Label } from "./label";

/** Reusable dashed-dropzone upload card with image preview + remove button, used for KYC/ID document uploads. */
export function DocumentUploadCard({
  label,
  required = false,
  value,
  preview,
  error,
  onChange,
  onRemove,
}: {
  label: string;
  required?: boolean;
  value: File | null;
  preview: string | null;
  error?: string | null;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-foreground/80">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </Label>

      <div className="group relative">
        <label className="upload-dropzone">
          <input type="file" accept="image/*" onChange={onChange} className="sr-only" />

          {preview ? (
            <div className="relative h-32 overflow-hidden rounded-xl bg-muted/40">
              <img
                src={preview}
                alt={label}
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-gradient-to-t from-slate-950/75 via-slate-900/25 to-transparent px-3 py-2 text-center text-[11px] font-medium text-white">
                {value ? "Replace image" : "Upload image"}
              </div>
            </div>
          ) : (
            <div className="flex h-32 flex-col items-center justify-center gap-2 rounded-xl border border-border/60 bg-muted/20 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                  <path d="M12 16V4m0 0 3.5 3.5M12 4 8.5 7.5M4 15.5V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Upload image</p>
                <p className="text-xs text-muted-foreground">PNG, JPG, or JPEG</p>
              </div>
            </div>
          )}
        </label>

        {preview ? (
          <button
            type="button"
            aria-label={`Remove ${label}`}
            onClick={(event) => {
              event.preventDefault();
              onRemove();
            }}
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-slate-950/70 text-white shadow-lg backdrop-blur-sm transition hover:scale-105 hover:bg-red-500"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}
