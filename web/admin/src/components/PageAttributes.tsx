// The Page Attributes box of the page editor (Parent, Template, Order) and the Parent and
// Template selects Quick Edit and Bulk Edit share. Spec: agents/chunks/02-pages/notes/
// page-attributes.md, page-quick-edit.md.
import { parentChoices, type PageOption, type PageTemplate } from "../lib/wp";

export interface PageAttributesValue { parent: number; order: string; template: string }

export function ParentSelect({ pages, editedId, value, onChange, noneLabel, noChange, id }: {
  pages: readonly PageOption[]; editedId?: string | null; value: string; onChange: (v: string) => void;
  noneLabel: string; noChange?: boolean; id?: string;
}) {
  const choices = parentChoices(pages, editedId);
  // A parent that isn't published (so not offered) still shows as chosen.
  const missing = value !== "0" && value !== "-1" && !choices.some((c) => c.id === value);
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {noChange && <option value="-1">— No Change —</option>}
      <option value="0">{noneLabel}</option>
      {missing && <option value={value}>#{value}</option>}
      {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
    </select>
  );
}

export function TemplateSelect({ templates, value, onChange, noChange, id }: {
  templates: readonly PageTemplate[]; value: string; onChange: (v: string) => void; noChange?: boolean; id?: string;
}) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {noChange && <option value="-1">— No Change —</option>}
      {templates.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}
    </select>
  );
}

export function PageAttributesBox({ pages, templates, editedId, value, onChange }: {
  pages: readonly PageOption[]; templates: readonly PageTemplate[]; editedId: string;
  value: PageAttributesValue; onChange: (v: PageAttributesValue) => void;
}) {
  return (
    <div className="page-attributes">
      <p className="post-attributes-label-wrapper parent-id-label-wrapper">
        <label className="post-attributes-label" htmlFor="parent_id">Parent</label>
      </p>
      <ParentSelect id="parent_id" pages={pages} editedId={editedId} value={String(value.parent)} noneLabel="(no parent)"
        onChange={(v) => onChange({ ...value, parent: Number(v) })} />
      <p className="post-attributes-label-wrapper page-template-label-wrapper">
        <label className="post-attributes-label" htmlFor="page_template">Template</label>
      </p>
      <TemplateSelect id="page_template" templates={templates} value={value.template}
        onChange={(template) => onChange({ ...value, template })} />
      <p className="post-attributes-label-wrapper menu-order-label-wrapper">
        <label className="post-attributes-label" htmlFor="menu_order">Order</label>
      </p>
      <input name="menu_order" type="text" size={4} id="menu_order" className="small-text" inputMode="numeric"
        value={value.order} onChange={(e) => onChange({ ...value, order: e.target.value })} />
    </div>
  );
}
