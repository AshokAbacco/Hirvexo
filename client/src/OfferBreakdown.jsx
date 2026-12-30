// Base, equity, bonus and benefits side by side. Used by the hiring team and by candidates.
import { date, money } from './format.js';

const PARTS = [['baseSalary', 'Base salary', 'Paid monthly', '#DB0683'], ['equity', 'Equity', 'Yearly value', '#FF85D3'], ['bonus', 'Bonus', 'At target performance', '#8E5BB0'], ['benefits', 'Benefits', '', '#3A0342']];

export default function OfferBreakdown({ offer }) {
  const total = PARTS.reduce((sum, [key]) => sum + offer[key], 0);
  return (
    <div>
      <p className="text-muted">Yearly value</p>
      <p className="mb-4 text-4xl font-extrabold tracking-tight sm:text-5xl">{money(total)}</p>
      <div aria-hidden="true" className="mb-4 flex h-7 gap-1 overflow-hidden rounded-lg">{PARTS.map(([key, , , color]) => offer[key] > 0 && <div key={key} style={{ flex: offer[key], background: color }} />)}</div>
      <table className="w-full text-left">
        <thead className="sr-only"><tr><th>Part</th><th>Terms</th><th>Per year</th></tr></thead>
        <tbody>
          {PARTS.map(([key, label, note, color]) => (
            <tr key={key}>
              <th scope="row" className="border-t border-line py-3.5 pr-3"><span aria-hidden="true" className="mr-2.5 inline-block size-3 rounded-sm" style={{ background: color }} />{label}</th>
              <td className="hidden border-t border-line py-3.5 pr-3 text-muted sm:table-cell">{key === 'benefits' ? offer.benefitsNote : note}</td>
              <td className="border-t border-line py-3.5 text-right whitespace-nowrap">{money(offer[key])}</td>
            </tr>
          ))}
          <tr className="text-lg"><th scope="row" className="border-t-2 border-blush pt-4">Total</th><td className="hidden border-t-2 border-blush sm:table-cell" /><td className="border-t-2 border-blush pt-4 text-right font-bold whitespace-nowrap">{money(total)}</td></tr>
        </tbody>
      </table>
      {offer.startDate && <p className="mt-4">Start date: <strong>{date(offer.startDate)}</strong></p>}
    </div>
  );
}
