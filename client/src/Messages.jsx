// Conversations, used by the hiring team and by candidates.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Send } from 'lucide-react';
import { api } from './api.js';
import { dateTime, STAGES } from './format.js';
import { Badge, Button, Card, Loaded, PageHeader, useAction, useApi } from './ui.jsx';

function Thread({ base, thread, onRead }) {
  const url = `${base}/messages/${thread.id}`;
  const state = useApi(url);
  const [text, setText] = useState('');
  const [run, busy] = useAction();
  const list = useRef(null);
  const count = state.data?.length;
  useEffect(() => {
    if (!count) return;
    list.current.scrollTop = list.current.scrollHeight;
    onRead();
  }, [count]);
  useEffect(() => {
    const timer = setInterval(state.reload, 15000);
    return () => clearInterval(timer);
  }, [state.reload]);
  const send = (e) => {
    e.preventDefault();
    run(() => api.post(url, { text }), null, () => {
      setText('');
      return state.reload();
    });
  };
  return (
    <Card className="flex h-[70vh] min-h-96 flex-col">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4"><h2 className="text-xl">{thread.name}</h2><Badge>{STAGES[thread.stage]}</Badge></div>
      <div ref={list} className="flex-1 overflow-y-auto pr-1" tabIndex={0} role="log" aria-label="Messages">
        <Loaded state={state}>
          {(messages) => (
            <ul className="grid gap-4">
              {messages.map((m) => (
                <li key={m.id} className={`max-w-[85%] ${m.mine ? 'ml-auto' : 'mr-auto'}`}>
                  <p className={`mb-1 text-sm text-muted ${m.mine ? 'text-right' : ''}`}>{m.from}, {dateTime(m.createdAt)}</p>
                  <p className={`rounded-2xl px-4 py-3 break-words whitespace-pre-wrap ${m.mine ? 'bg-magenta text-white' : m.automatic ? 'bg-[#F3E3F8]' : 'bg-petal'}`}>{m.body}</p>
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      </div>
      <form onSubmit={send} className="mt-4 flex gap-3">
        <input aria-label="Your message" value={text} onChange={(e) => setText(e.target.value)} maxLength={3000} placeholder="Write a message" className="min-w-0 flex-1 rounded-xl border border-[#A98BC0] bg-white px-4 py-3 placeholder:text-[#7C6796]" />
        <Button type="submit" disabled={busy || !text.trim()} aria-label="Send"><Send className="size-5" /></Button>
      </form>
    </Card>
  );
}

export default function Messages({ base, note }) {
  const state = useApi(`${base}/messages`);
  const [params, setParams] = useSearchParams();
  return (
    <>
      <PageHeader title="Messages" note={note} />
      <Loaded state={state} empty="No messages yet. They appear once an application starts.">
        {(threads) => {
          const active = threads.find((t) => t.id === params.get('id')) ?? threads[0];
          return (
            <div className="grid items-start gap-5 lg:grid-cols-[340px_1fr]">
              <Card className="max-h-60 overflow-y-auto !p-3 lg:max-h-[70vh]">
                {threads.map((t) => (
                  <button key={t.id} type="button" aria-current={t.id === active.id} onClick={() => setParams({ id: t.id })} className={`block w-full rounded-xl p-4 text-left ${t.id === active.id ? 'bg-petal' : 'hover:bg-[#FDEBF8]'}`}>
                    <span className="flex items-center justify-between gap-2"><strong>{t.name}</strong>{t.unread > 0 && <span className="rounded-full bg-magenta px-2 text-sm font-bold text-white">{t.unread}<span className="sr-only"> unread</span></span>}</span>
                    {t.jobTitle && <span className="block text-sm text-muted">{t.jobTitle}</span>}
                    <span className="block truncate text-sm text-muted">{t.last.body}</span>
                  </button>
                ))}
              </Card>
              <Thread key={active.id} base={base} thread={active} onRead={state.reload} />
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
