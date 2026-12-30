// Small building blocks shared by the three dashboards.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, CircleAlert, Inbox, LoaderCircle, Search, Star, X } from 'lucide-react';
import { api } from './api.js';
import { SCORE_WORDS } from './format.js';

const BUTTON = {
  primary: 'bg-magenta text-white hover:bg-magenta-dark',
  secondary: 'border border-[#A98BC0] bg-white text-ink hover:bg-petal',
  danger: 'border border-magenta bg-white text-magenta-dark hover:bg-petal',
  pink: 'bg-pink text-plum hover:bg-blush',
  dark: 'border border-white/50 text-white hover:bg-white/10'
};
const buttonClass = (kind, extra = '') => `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2 text-center font-bold transition-colors ${BUTTON[kind]} ${extra}`;

export const Button = ({ kind = 'primary', className, type = 'button', ...props }) => <button type={type} className={buttonClass(kind, className)} {...props} />;
export const LinkButton = ({ kind = 'primary', className, ...props }) => <Link className={buttonClass(kind, className)} {...props} />;

export const Card = ({ title, action, className = '', children, ...props }) => (
  <section className={`min-w-0 rounded-2xl bg-card p-5 shadow-card sm:p-7 ${className}`} {...props}>
    {title && (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
);

export const PageHeader = ({ title, note, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0">
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      {note && <p className="mt-1 text-lg text-muted">{note}</p>}
    </div>
    {children && <div className="no-print flex flex-wrap items-center gap-3">{children}</div>}
  </div>
);

const TONES = { pink: 'bg-blush text-plum', soft: 'bg-[#F3E3F8] text-ink', good: 'bg-good-soft text-good-ink', urgent: 'bg-magenta text-white' };
export const Badge = ({ tone = 'pink', children }) => <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-semibold ${TONES[tone]}`}>{children}</span>;

const AVATARS = ['bg-[#B5077C]', 'bg-[#5B1B85]', 'bg-[#7F0A78]', 'bg-[#8A3FA8]'];
export const Avatar = ({ name, large }) => {
  const initials = name.startsWith('Candidate ') ? name.slice(10, 12) : name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('');
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-bold text-white ${AVATARS[name.length % 4]} ${large ? 'size-20 text-2xl' : 'size-11'}`}>
      {initials.toUpperCase()}
    </span>
  );
};

// ---- Forms ----
const INPUT = 'w-full rounded-xl border border-[#A98BC0] bg-white px-4 py-2.5 text-ink placeholder:text-[#7C6796]';
export const Field = ({ label, hint, as: Tag = 'input', className = '', children, ...props }) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block font-semibold">{label}</span>
    <Tag className={INPUT} {...props}>{children}</Tag>
    {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
  </label>
);
export const Toggle = ({ label, hint, checked, onChange }) => (
  <label className="flex cursor-pointer items-start gap-3">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-magenta" />
    <span>
      <span className="font-semibold">{label}</span>
      {hint && <span className="block text-sm text-muted">{hint}</span>}
    </span>
  </label>
);
/** Keeps form values: const [form, bind, setForm] = useForm({ name: '' }); <input {...bind('name')} /> */
export function useForm(initial) {
  const [form, setForm] = useState(initial);
  const bind = (name) => ({ name, value: form[name] ?? '', onChange: (e) => setForm((old) => ({ ...old, [name]: e.target.value })) });
  return [form, bind, setForm];
}

// ---- Loading data and saving changes ----
export function useApi(url) {
  const [state, setState] = useState({ loading: true });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const data = await api.get(url);
      if (request === latest.current) setState({ data });
    } catch (error) {
      if (request === latest.current) setState({ error: error.message });
    }
  }, [url]);
  useEffect(() => {
    setState({ loading: true });
    reload();
    return () => { latest.current++; };
  }, [reload]);
  return { ...state, reload };
}

/** Shows loading, error and empty states, then the page. */
export function Loaded({ state, empty, children }) {
  if (state.loading) return <div role="status" className="grid place-items-center gap-3 py-20 text-muted"><LoaderCircle className="size-9 animate-spin text-magenta" />Loading</div>;
  if (state.error) return (
    <Card className="grid justify-items-center gap-3 py-12 text-center" role="alert">
      <CircleAlert className="size-10 text-magenta" />
      <p className="text-lg font-semibold">{state.error}</p>
      <Button kind="secondary" onClick={state.reload}>Try again</Button>
    </Card>
  );
  if (empty && Array.isArray(state.data) && !state.data.length) return <Empty>{empty}</Empty>;
  return children(state.data);
}
export const Empty = ({ children }) => (
  <div className="grid justify-items-center gap-3 rounded-2xl bg-card px-6 py-12 text-center text-muted shadow-card">
    <Inbox className="size-10 text-magenta" />
    <div>{children}</div>
  </div>
);

const ToastContext = createContext(() => {});
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.error ? 7000 : 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext.Provider value={setToast}>
      {children}
      <div aria-live="polite" className="no-print fixed inset-x-4 bottom-5 z-[60] mx-auto max-w-md">
        {toast && (
          <div className={`flex items-center gap-3 rounded-xl px-5 py-4 font-semibold text-white shadow-xl ${toast.error ? 'bg-[#8F0A3C]' : 'bg-good-ink'}`}>
            {toast.error ? <CircleAlert className="shrink-0" /> : <Check className="shrink-0" />}
            <span className="flex-1">{toast.text}</span>
            <button type="button" aria-label="Close message" onClick={() => setToast(null)}><X className="size-5" /></button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

/** const [run, busy] = useAction(); run(() => api.post(...), 'Saved', reload) */
export function useAction() {
  const setToast = useContext(ToastContext);
  const [busy, setBusy] = useState(false);
  const run = async (action, success, after) => {
    setBusy(true);
    try {
      const result = await action();
      if (success) setToast({ text: success });
      await after?.(result);
      return true;
    } catch (error) {
      setToast({ text: error.message, error: true });
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [run, busy];
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} className="m-auto max-h-[92vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl bg-card p-6 text-ink shadow-2xl backdrop:bg-plum/60 sm:p-8">
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 className="text-2xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-m-2 rounded-lg p-2 hover:bg-petal"><X /></button>
      </div>
      {children}
    </dialog>
  );
}

/** Asks before something that cannot be undone. With `field` it also asks for a text. */
export function Confirm({ title, text, button, field, fieldType = 'textarea', busy, onConfirm, onClose }) {
  const [value, setValue] = useState('');
  return (
    <Modal title={title} onClose={onClose}>
      <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); onConfirm(value); }}>
        {text && <p>{text}</p>}
        {field && <Field label={field} as={fieldType === 'textarea' ? 'textarea' : 'input'} type={fieldType} rows={4} required value={value} onChange={(e) => setValue(e.target.value)} />}
        <div className="flex flex-wrap justify-end gap-3">
          <Button kind="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{button}</Button>
        </div>
      </form>
    </Modal>
  );
}

// ---- Data display ----
/** columns: [['Name', (row) => ...]] */
export const Table = ({ columns, rows, rowKey = 'id' }) => (
  <div className="relative -mx-2 overflow-x-auto px-2">
    <table className="w-full min-w-[640px] text-left">
      <thead>
        <tr>{columns.map(([label]) => <th key={label} scope="col" className="border-b border-line py-3 pr-4 font-semibold text-muted">{label || <span className="sr-only">Actions</span>}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[rowKey]} className="align-middle [&:last-child>td]:border-0">
            {columns.map(([label, render]) => <td key={label} className="border-b border-line py-3.5 pr-4">{render(row)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const Tabs = ({ tabs, value, onChange }) => (
  <div role="tablist" className="mb-6 flex gap-1 overflow-x-auto border-b-2 border-blush">
    {tabs.map(([key, label]) => (
      <button key={key} type="button" role="tab" aria-selected={value === key} onClick={() => onChange(key)} className={`-mb-0.5 border-b-4 px-4 py-3 font-bold whitespace-nowrap ${value === key ? 'border-magenta text-magenta-dark' : 'border-transparent hover:border-pink'}`}>
        {label}
      </button>
    ))}
  </div>
);

export const Funnel = ({ steps }) => (
  <div className="flex gap-5 sm:gap-8">
    <svg viewBox="0 0 260 286" className="h-auto w-2/5 max-w-60 self-start" aria-hidden="true">
      {['#F0109A', '#D80C90', '#B10A86', '#7F0A78', '#4F0A60'].map((color, i) => {
        const x = 14 + i * 19;
        return <path key={color} fill={color} d={`M${x} ${i * 58}H${260 - x}L${241 - x} ${i * 58 + 54}H${x + 19}z`} />;
      })}
    </svg>
    <dl className="flex flex-1 flex-col justify-around">
      {steps.map((step) => (
        <div key={step.label} className="flex items-center justify-between gap-3 text-lg">
          <dt>{step.label}</dt>
          <dd className="text-xl font-bold">{step.count}</dd>
        </div>
      ))}
    </dl>
  </div>
);

export const Ring = ({ percent, size = 200 }) => {
  const length = 2 * Math.PI * 88;
  return (
    <svg viewBox="0 0 220 220" width={size} height={size} role="img" aria-label={`Overall score ${percent}%`} className="mx-auto">
      <circle cx="110" cy="110" r="88" fill="none" stroke="#F7BDE5" strokeWidth="22" />
      <circle cx="110" cy="110" r="88" fill="none" stroke="#DB0683" strokeWidth="22" strokeDasharray={`${(length * percent) / 100} ${length}`} transform="rotate(-90 110 110)" />
      <text x="110" y="127" textAnchor="middle" className="fill-ink text-5xl font-extrabold">{percent}%</text>
    </svg>
  );
};

export const Stars = ({ value, max = 4 }) => (
  <span className="inline-flex items-center gap-1">
    <span className="flex" role="img" aria-label={`${value.toFixed(1)} out of ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className="relative size-7">
          <Star className="absolute size-7 fill-[#E6CDEB] stroke-none" />
          <span className="absolute h-7 overflow-hidden" style={{ width: `${Math.min(1, Math.max(0, value - i)) * 100}%` }}><Star className="size-7 fill-gold stroke-none" /></span>
        </span>
      ))}
    </span>
    <strong className="w-9 text-right">{value.toFixed(1)}</strong>
  </span>
);

/** The 1 to 4 rating buttons used for screening and scorecards. */
export const ScoreInput = ({ name, value, onChange, disabled }) => (
  <fieldset>
    <legend className="font-bold">{name}</legend>
    <div className="mt-2 grid max-w-sm grid-cols-4 gap-2">
      {[1, 2, 3, 4].map((score) => (
        <button key={score} type="button" aria-pressed={value === score} aria-label={`${name}: ${score}, ${SCORE_WORDS[score]}`} disabled={disabled} onClick={() => onChange(score)} className={`min-h-11 rounded-lg border font-bold ${value === score ? 'border-magenta bg-magenta text-white' : 'border-[#A98BC0] bg-white hover:bg-petal'}`}>
          {score}
        </button>
      ))}
    </div>
    <p className="mt-1 text-sm text-muted">{value ? SCORE_WORDS[value] : 'Choose 1 to 4'}</p>
  </fieldset>
);

export const Skills = ({ list, highlight = [] }) => (
  <div className="flex flex-wrap gap-2">
    {list.map((skill) => <Badge key={skill} tone={highlight.includes(skill) ? 'good' : 'soft'}>{skill}</Badge>)}
  </div>
);

export const Back = ({ to, children }) => (
  <Link to={to} className="no-print mb-5 inline-flex items-center gap-2 font-semibold hover:text-magenta-dark"><ArrowLeft className="size-5 text-magenta" />{children}</Link>
);
export const SearchBox = ({ label, className = 'w-full sm:w-72', ...props }) => (
  <label className={`relative ${className}`}>
    <span className="sr-only">{label}</span>
    <Search className="absolute top-3.5 left-3.5 size-5 text-muted" />
    <input placeholder={label} className="w-full rounded-xl border border-[#A98BC0] bg-white py-3 pr-4 pl-11 placeholder:text-[#7C6796]" {...props} />
  </label>
);
export const Picker = (props) => <select className="max-w-full rounded-xl border border-[#A98BC0] bg-white px-4 py-3 font-semibold" {...props} />;
