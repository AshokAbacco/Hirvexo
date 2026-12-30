import { useState } from 'react';
import { api } from '../api.js';
import { dateTime } from '../format.js';
import { Avatar, Button, Field, useAction } from '../ui.jsx';

const Text = ({ children }) => children.split(/(@[A-Z][\w-]* [A-Z][\w-]*)/g).map((part, i) => (part.startsWith('@') ? <strong key={i} className="text-magenta-dark">{part}</strong> : part));

/** Hiring room posts for a job, or notes on one candidate when applicationId is set. */
export default function Comments({ jobId, applicationId, comments, people = [], reload }) {
  const [text, setText] = useState('');
  const [run, busy] = useAction();
  const submit = (e) => {
    e.preventDefault();
    run(() => api.post(`/hiringteam/jobs/${jobId}/comments`, { text, applicationId }), null, () => {
      setText('');
      return reload();
    });
  };
  const mention = (name) => setText(`${text}${text && !text.endsWith(' ') ? ' ' : ''}@${name} `);
  return (
    <div className="grid gap-4">
      <form onSubmit={submit} className="grid gap-3">
        <Field label={applicationId ? 'Add a note' : 'Write to the team'} as="textarea" rows={3} maxLength={2000} required value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          {people.map((p) => <button key={p.id} type="button" onClick={() => mention(p.name)} className="rounded-lg bg-petal px-2.5 py-1.5 text-sm font-semibold hover:bg-blush">@{p.name}</button>)}
          <Button type="submit" disabled={busy || !text.trim()} className="ml-auto">Post</Button>
        </div>
      </form>
      {comments.length ? comments.map((c) => (
        <div key={c.id} className="flex gap-3 border-t border-line pt-4">
          <Avatar name={c.author.name} />
          <div className="min-w-0"><p><strong>{c.author.name}</strong> <span className="text-sm text-muted">{dateTime(c.createdAt)}</span></p><p className="break-words whitespace-pre-wrap"><Text>{c.body}</Text></p></div>
        </div>
      )) : <p className="border-t border-line pt-5 text-muted">Nothing here yet.</p>}
    </div>
  );
}
