// The list of things a scorecard measures. Used in admin templates and in the job form.
import { Plus, Trash2 } from 'lucide-react';
import { Button, Field } from './ui.jsx';

export default function CompetencyEditor({ value, onChange }) {
  const edit = (index, field, text) => onChange(value.map((item, i) => (i === index ? { ...item, [field]: text } : item)));
  return (
    <div className="grid gap-3">
      {value.map((item, i) => (
        <div key={i} className="flex flex-wrap items-end gap-3 rounded-xl bg-[#FDEBF8] p-4">
          <Field label="Name" required maxLength={60} className="min-w-44 flex-1" value={item.name} onChange={(e) => edit(i, 'name', e.target.value)} />
          <Field label="What good looks like" maxLength={300} className="min-w-56 flex-[2]" value={item.description} onChange={(e) => edit(i, 'description', e.target.value)} />
          <Button kind="secondary" aria-label={`Remove ${item.name || 'competency'}`} disabled={value.length === 1} onClick={() => onChange(value.filter((_, index) => index !== i))}><Trash2 className="size-5" /></Button>
        </div>
      ))}
      {value.length < 10 && <Button kind="secondary" className="justify-self-start" onClick={() => onChange([...value, { name: '', description: '' }])}><Plus className="size-5" />Add a competency</Button>}
    </div>
  );
}
