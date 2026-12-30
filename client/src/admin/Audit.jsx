import { useDeferredValue, useState } from 'react';
import { dateTime, words } from '../format.js';
import { Button, Card, Loaded, PageHeader, SearchBox, Table, useApi } from '../ui.jsx';

export default function Audit() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const state = useApi(`/admin/audit?page=${page}&search=${encodeURIComponent(useDeferredValue(search))}`);
  return (
    <>
      <PageHeader title="Audit log" note="Every login, profile view, score, decision and offer. The app has no way to edit or delete these rows." />
      <Card>
        <SearchBox label="A person, an action or a candidate code" className="mb-4 block max-w-md" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <Loaded state={state}>
          {({ rows, total, pages }) => rows.length ? (
            <>
              <Table rows={rows} columns={[
                ['When', (r) => <span className="whitespace-nowrap">{dateTime(r.createdAt)}</span>],
                ['Who', (r) => <strong>{r.actorName}</strong>],
                ['Action', (r) => words(r.action)],
                ['About', (r) => words(r.entityType)],
                ['Details', (r) => <span className="break-words">{r.detail || 'None'}</span>]
              ]} />
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-muted">Page {page} of {pages}, {total} rows</p>
                <div className="flex gap-3"><Button kind="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</Button><Button kind="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Older</Button></div>
              </div>
            </>
          ) : <p className="py-10 text-center text-muted">Nothing matches your search.</p>}
        </Loaded>
      </Card>
    </>
  );
}
