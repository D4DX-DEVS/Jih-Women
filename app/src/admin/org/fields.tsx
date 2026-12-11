import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  AssetPicker,
  AttachmentEditor,
  BilingualInput,
  BilingualRichText,
  BulletEditor,
  Field,
  GalleryEditor,
  PeopleEditor,
  Toggle,
} from '../shared/ui';
import LinkPicker from './LinkPicker';
import { emptyLocalized } from '../shared/types';
import type { Attachment, Bullet, Localized, MediaItem, Person } from '../shared/types';

export type Doc = Record<string, unknown>;

/** Conditions, given the field's own record (a row inside an object-list) and the whole record */
export type FieldConditions = {
  /** Shown (and checked) only when this returns true */
  when?: (doc: Doc, root: Doc) => boolean;
  /** Required only when this returns true (in addition to a plain `required`) */
  requiredWhen?: (doc: Doc, root: Doc) => boolean;
};

export type FieldDef = FieldConditions & (
  | {
      kind: 'localized';
      path: string;
      label: string;
      required?: boolean;
      /** The required language, listed first (default Malayalam); with 'en' Malayalam is optional */
      primaryLang?: 'ml' | 'en';
      multiline?: boolean;
      rows?: number;
      hint?: string;
      onlyLang?: 'ml' | 'en';
    }
  | { kind: 'rich'; path: string; label: string; hint?: string; sections?: false }
  | { kind: 'text'; path: string; label: string; placeholder?: string; hint?: string; required?: boolean; rows?: number }
  | { kind: 'link'; path: string; label: string; emptyLabel: string; hint?: string }
  | { kind: 'number'; path: string; label: string; hint?: string; required?: boolean }
  | { kind: 'date'; path: string; label: string; hint?: string; required?: boolean }
  | { kind: 'select'; path: string; label: string; options: { value: string; label: string }[]; hint?: string; required?: boolean }
  | {
      /** A bilingual value picked from a list, with a last option for typing one in */
      kind: 'localized-choice';
      path: string;
      label: string;
      /** Ready-made values: the list shows `label`, choosing one saves `value` in both languages */
      options: { label: string; value: Localized }[];
      /** Label of the last option, which shows the inputs for a value of the editor's own */
      customLabel: string;
      hint?: string;
    }
  | { kind: 'toggle'; path: string; label: string; description?: string }
  | { kind: 'asset'; path: string; label: string; folder: string; accept?: string; preview?: 'image' | 'file'; fit?: 'cover' | 'contain' | 'poster'; hint?: string; recommend?: string; required?: boolean }
  | { kind: 'gallery'; path: string; label: string; folder: string; hint?: string; recommend?: string; accept?: string }
  | { kind: 'attachments'; path: string; label: string; folder: string; hint?: string; recommend?: string }
  | { kind: 'bullets'; path: string; label: string; hint?: string }
  | { kind: 'people'; path: string; label: string; folder: string; hint?: string; recommend?: string }
  | { kind: 'tags'; path: string; label: string; hint?: string }
  | {
      kind: 'object-list';
      path: string;
      label: string;
      addLabel: string;
      blank: () => Doc;
      fields: FieldDef[];
      hint?: string;
      /** Rows get move up / move down buttons; the list order is the stored order */
      sortable?: boolean;
    }
  | { kind: 'row'; fields: FieldDef[] }
  | { kind: 'heading'; label: string; hint?: string }
);

/** Whether a field is required for this record, counting `requiredWhen`. */
export function isRequired(def: FieldDef, doc: Doc, root: Doc): boolean {
  return Boolean(('required' in def && def.required) || def.requiredWhen?.(doc, root));
}

/* ---------------- nested path access ---------------- */

export function getPath(obj: Doc, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Doc)[key];
    return undefined;
  }, obj);
}

export function setPath(obj: Doc, path: string, value: unknown): Doc {
  const [head, ...rest] = path.split('.');
  if (!rest.length) return { ...obj, [head]: value };
  const child = (obj[head] && typeof obj[head] === 'object' ? obj[head] : {}) as Doc;
  return { ...obj, [head]: setPath(child, rest.join('.'), value) };
}

function toDateInput(value: unknown): string {
  if (!value) return '';
  const d = new Date(value as string);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/* ---------------- choice of bilingual values ---------------- */

const CUSTOM_CHOICE = 'custom';

/**
 * Which option a stored value is: a ready-made one when each language matches it or is
 * empty, the custom option for any other text, '' when nothing is stored.
 */
function choiceOf(value: Localized, options: { value: Localized }[]): string {
  const ml = (value.ml ?? '').trim();
  const en = (value.en ?? '').trim().toLowerCase();
  if (!ml && !en) return '';
  const index = options.findIndex(
    (o) => (!ml || ml === o.value.ml) && (!en || en === (o.value.en ?? '').toLowerCase())
  );
  return index >= 0 ? String(index) : CUSTOM_CHOICE;
}

/**
 * A select of ready-made bilingual values plus a custom option. A stored value that is
 * none of the options (e.g. typed in before the list existed) opens as custom with its
 * text in the inputs, so editing a record never changes it unless the editor does.
 */
function LocalizedChoice({
  label,
  hint,
  options,
  customLabel,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  options: { label: string; value: Localized }[];
  customLabel: string;
  value: Localized;
  onChange: (v: Localized) => void;
}) {
  const [custom, setCustom] = useState(() => choiceOf(value, options) === CUSTOM_CHOICE);
  const selected = custom ? CUSTOM_CHOICE : choiceOf(value, options);
  return (
    <div className="space-y-2.5">
      <Field label={label} hint={hint}>
        <select
          className="input"
          value={selected}
          onChange={(e) => {
            const next = e.target.value;
            setCustom(next === CUSTOM_CHOICE);
            // The custom inputs start empty rather than holding the option left behind
            onChange(next === '' || next === CUSTOM_CHOICE ? emptyLocalized() : { ...options[Number(next)].value });
          }}
        >
          <option value="">— Choose {label.toLowerCase()} —</option>
          {options.map((o, i) => (
            <option key={i} value={String(i)}>
              {o.label}
            </option>
          ))}
          <option value={CUSTOM_CHOICE}>{customLabel}</option>
        </select>
      </Field>
      {custom && <BilingualInput label={`Custom ${label.toLowerCase()}`} value={value} onChange={onChange} />}
    </div>
  );
}

/* ---------------- renderer ---------------- */

export type FieldContext = {
  doc: Doc;
  /** The whole record when `doc` is a row inside an object-list (defaults to `doc`) */
  root?: Doc;
  onChange: (next: Doc) => void;
  token: string;
  onError: (message: string) => void;
};

export function renderField(def: FieldDef, ctx: FieldContext, key: string | number): ReactNode {
  const { doc, onChange, token, onError } = ctx;
  const set = (path: string, value: unknown) => onChange(setPath(doc, path, value));
  const root = ctx.root ?? doc;
  if (def.when && !def.when(doc, root)) return null;
  const required = isRequired(def, doc, root);

  switch (def.kind) {
    case 'heading':
      return (
        <div key={key} className="pt-2">
          <h4 className="admin-display text-sm font-bold uppercase tracking-wider text-foreground/70">
            {def.label}
          </h4>
          {def.hint && <p className="text-xs text-foreground/45 mt-1">{def.hint}</p>}
          <div className="h-px bg-black/10 mt-2" />
        </div>
      );

    case 'row':
      return (
        <div key={key} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {def.fields.map((f, i) => renderField(f, ctx, `${key}-${i}`))}
        </div>
      );

    case 'localized':
      return (
        <BilingualInput
          key={key}
          label={def.label}
          required={required}
          multiline={def.multiline}
          rows={def.rows}
          hint={def.hint}
          onlyLang={def.onlyLang}
          primaryLang={def.primaryLang}
          value={(getPath(doc, def.path) as Localized) ?? emptyLocalized()}
          onChange={(v) => set(def.path, v)}
        />
      );

    case 'rich':
      return (
        <BilingualRichText
          key={key}
          label={def.label}
          hint={def.hint}
          allowSections={def.sections !== false}
          value={(getPath(doc, def.path) as Localized) ?? emptyLocalized()}
          onChange={(v) => set(def.path, v)}
        />
      );

    case 'text':
      return (
        <Field key={key} label={def.label} required={required} hint={def.hint}>
          {def.rows ? (
            <textarea
              className="input"
              rows={def.rows}
              placeholder={def.placeholder}
              value={(getPath(doc, def.path) as string) ?? ''}
              onChange={(e) => set(def.path, e.target.value)}
            />
          ) : (
            <input
              className="input"
              placeholder={def.placeholder}
              value={(getPath(doc, def.path) as string) ?? ''}
              onChange={(e) => set(def.path, e.target.value)}
            />
          )}
        </Field>
      );

    case 'link':
      return (
        <LinkPicker
          key={key}
          label={def.label}
          hint={def.hint}
          emptyLabel={def.emptyLabel}
          token={token}
          value={(getPath(doc, def.path) as string) ?? ''}
          onChange={(v) => set(def.path, v)}
        />
      );

    case 'number':
      return (
        <Field key={key} label={def.label} required={required} hint={def.hint}>
          <input
            className="input"
            type="number"
            value={(getPath(doc, def.path) as number | undefined) ?? ''}
            onChange={(e) => set(def.path, e.target.value === '' ? undefined : Number(e.target.value))}
          />
        </Field>
      );

    case 'date':
      return (
        <Field key={key} label={def.label} required={required} hint={def.hint}>
          <input
            className="input"
            type="date"
            value={toDateInput(getPath(doc, def.path))}
            onChange={(e) => set(def.path, e.target.value || undefined)}
          />
        </Field>
      );

    case 'select':
      return (
        <Field key={key} label={def.label} required={required} hint={def.hint}>
          <select
            className="input"
            value={(getPath(doc, def.path) as string) ?? ''}
            onChange={(e) => set(def.path, e.target.value)}
          >
            {def.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </Field>
      );

    case 'localized-choice':
      return (
        <LocalizedChoice
          key={key}
          label={def.label}
          hint={def.hint}
          options={def.options}
          customLabel={def.customLabel}
          value={(getPath(doc, def.path) as Localized) ?? emptyLocalized()}
          onChange={(v) => set(def.path, v)}
        />
      );

    case 'toggle':
      return (
        <div key={key} className="py-1">
          <Toggle
            label={def.label}
            description={def.description}
            checked={Boolean(getPath(doc, def.path))}
            onChange={(v) => set(def.path, v)}
          />
        </div>
      );

    case 'asset':
      return (
        <AssetPicker
          key={key}
          label={def.label}
          required={required}
          hint={def.hint}
          recommend={def.recommend}
          folder={def.folder}
          token={token}
          accept={def.accept}
          preview={def.preview}
          fit={def.fit}
          onError={onError}
          value={(getPath(doc, def.path) as string) ?? ''}
          onChange={(url) => set(def.path, url)}
        />
      );

    case 'gallery':
      return (
        <GalleryEditor
          key={key}
          label={def.label}
          hint={def.hint}
          recommend={def.recommend}
          folder={def.folder}
          accept={def.accept}
          token={token}
          onError={onError}
          value={(getPath(doc, def.path) as MediaItem[]) ?? []}
          onChange={(v) => set(def.path, v)}
        />
      );

    case 'attachments':
      return (
        <AttachmentEditor
          key={key}
          label={def.label}
          hint={def.hint}
          recommend={def.recommend}
          folder={def.folder}
          token={token}
          onError={onError}
          value={(getPath(doc, def.path) as Attachment[]) ?? []}
          onChange={(v) => set(def.path, v)}
        />
      );

    case 'bullets':
      return (
        <BulletEditor
          key={key}
          label={def.label}
          hint={def.hint}
          value={(getPath(doc, def.path) as Bullet[]) ?? []}
          onChange={(v) => set(def.path, v)}
        />
      );

    case 'people':
      return (
        <PeopleEditor
          key={key}
          label={def.label}
          hint={def.hint}
          recommend={def.recommend}
          folder={def.folder}
          token={token}
          onError={onError}
          value={(getPath(doc, def.path) as Person[]) ?? []}
          onChange={(v) => set(def.path, v)}
        />
      );

    case 'tags': {
      const tags = ((getPath(doc, def.path) as string[]) ?? []).join(', ');
      return (
        <Field key={key} label={def.label} hint={def.hint ?? 'Separate with commas'}>
          <input
            className="input"
            value={tags}
            onChange={(e) =>
              set(
                def.path,
                e.target.value
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean)
              )
            }
          />
        </Field>
      );
    }

    case 'object-list': {
      const rows = ((getPath(doc, def.path) as Doc[]) ?? []) as Doc[];
      const replace = (next: Doc[]) => set(def.path, next);
      const move = (from: number, to: number) => {
        const next = [...rows];
        next.splice(to, 0, ...next.splice(from, 1));
        replace(next);
      };

      return (
        <Field key={key} label={`${def.label} (${rows.length})`} required={required} hint={def.hint}>
          <div className="space-y-3">
            {rows.map((row, i) => (
              <div key={i} className="rounded-xl border border-black/10 bg-white/60 p-4 relative">
                <div className="absolute top-2 right-3 flex items-center gap-1">
                  {def.sortable && (
                    <>
                      <button
                        type="button"
                        onClick={() => move(i, i - 1)}
                        disabled={i === 0}
                        className="p-0.5 text-foreground/40 hover:text-foreground disabled:opacity-25 disabled:hover:text-foreground/40"
                        aria-label="Move up"
                        title="Move up"
                      >
                        <ChevronUp size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(i, i + 1)}
                        disabled={i === rows.length - 1}
                        className="p-0.5 text-foreground/40 hover:text-foreground disabled:opacity-25 disabled:hover:text-foreground/40"
                        aria-label="Move down"
                        title="Move down"
                      >
                        <ChevronDown size={16} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => replace(rows.filter((_, idx) => idx !== i))}
                    className="ml-1 text-foreground/30 hover:text-red-500 text-xl leading-none"
                    aria-label="Remove"
                  >
                    &times;
                  </button>
                </div>
                <div className={`space-y-3 ${def.sortable ? 'pr-20' : 'pr-6'}`}>
                  {def.fields.map((f, fi) =>
                    renderField(
                      f,
                      {
                        ...ctx,
                        doc: row,
                        root,
                        onChange: (nextRow) =>
                          replace(rows.map((r, idx) => (idx === i ? nextRow : r))),
                      },
                      `${key}-${i}-${fi}`
                    )
                  )}
                </div>
              </div>
            ))}
            <button
              type="button"
              className="pill pill-outline text-sm"
              onClick={() => replace([...rows, def.blank()])}
            >
              + {def.addLabel}
            </button>
          </div>
        </Field>
      );
    }

    default:
      return null;
  }
}
