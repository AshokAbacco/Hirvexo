// The application journey: four steps with a line between them.
import { CalendarDays, Check, Clock, Hourglass } from 'lucide-react';
import { date } from '../format.js';

const text = (step, closed) => (step.date ? date(step.date) : step.done ? 'Done' : step.current ? 'Happening now' : closed ? 'Not reached' : 'Pending');
const circle = (step) => (step.done ? 'size-14 bg-good text-white' : step.current ? 'size-15 bg-magenta text-white sm:size-20' : 'size-14 border-[6px] border-[#A77FCB] bg-card text-[#7E52A8]');

export default function Tracker({ steps, closed }) {
  return (
    <ol className="mt-8 grid gap-6 sm:grid-cols-4 sm:gap-0">
      {steps.map((step, i) => {
        const Icon = step.done ? Check : step.current ? (step.label === 'Interview' ? CalendarDays : Hourglass) : Clock;
        const next = steps[i + 1];
        const line = step.done && (next?.done || next?.current) ? 'bg-good' : 'bg-[#DDBCEB]';
        return (
          <li key={step.label} aria-current={step.current ? 'step' : undefined} className="relative flex items-center gap-4 sm:block sm:text-center">
            {next && <span aria-hidden="true" className={`absolute top-1/2 left-7 h-[calc(100%+1.5rem)] w-1 sm:top-[38px] sm:left-1/2 sm:h-1 sm:w-full ${line}`} />}
            <span className="relative z-10 grid size-15 shrink-0 place-items-center sm:mx-auto sm:size-20">
              <span className={`grid place-items-center rounded-full ${circle(step)}`}><Icon className={step.current ? 'size-8' : 'size-7'} strokeWidth={2.6} /></span>
            </span>
            <span className="sm:mt-2 sm:block sm:px-2"><strong className="block text-lg leading-tight">{step.label}</strong><span className="text-muted">{text(step, closed)}</span></span>
          </li>
        );
      })}
    </ol>
  );
}
