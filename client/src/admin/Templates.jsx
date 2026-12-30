import { useState } from 'react';
import { api } from '../api.js';
import CompetencyEditor from '../CompetencyEditor.jsx';
import { Button, Card, Confirm, Field, Loaded, Modal, PageHeader, useAction, useApi } from '../ui.jsx';

function TemplateForm({ template, onClose, onSaved }) {
  const [name, setName] = useState(template?.name ?? '');
  const [competencies, setCompetencies] = useState(template?.competencies ?? [{ name: '', description: '' }]);
  const [run, busy] = useAction();
  const submit = (e) => {
    e.preventDefault();
    const body = { name, competencies };
    run(() => (template ? api.put(`/admin/templates/${template.id}`, body) : api.post('/admin/templates', body)), 'Scorecard saved.', () => {
      onSaved();
      onClose();
    });
  };
  return (
    <Modal title={template ? 'Edit scorecard' : 'New scorecard'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-5">
        <Field label="Scorecard name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <CompetencyEditor value={competencies} onChange={setCompetencies} />
        <Button type="submit" disabled={busy}>Save scorecard</Button>
      </form>
    </Modal>
  );
}

export default function Templates() {
  const state = useApi('/admin/templates');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [run, busy] = useAction();
  const remove = () => run(() => api.delete(`/admin/templates/${deleting.id}`), 'Scorecard deleted.', () => {
    setDeleting(null);
    return state.reload();
  });
  return (
    <>
      <PageHeader title="Scorecards" note="Starting points for new jobs. Editing one never changes a running job."><Button onClick={() => setEditing('new')}>New scorecard</Button></PageHeader>
      <Loaded state={state} empty="No scorecards yet. Create the first one.">
        {(templates) => (
          <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3">
            {templates.map((t) => (
              <Card key={t.id} title={t.name}>
                <ul className="mb-5">{t.competencies.map((c) => <li key={c.name} className="border-t border-line py-3"><strong>{c.name}</strong><span className="block text-muted">{c.description}</span></li>)}</ul>
                <div className="flex gap-3"><Button kind="secondary" onClick={() => setEditing(t)}>Edit</Button><Button kind="danger" onClick={() => setDeleting(t)}>Delete</Button></div>
              </Card>
            ))}
          </div>
        )}
      </Loaded>
      {editing && <TemplateForm template={editing === 'new' ? null : editing} onSaved={state.reload} onClose={() => setEditing(null)} />}
      {deleting && <Confirm title={`Delete ${deleting.name}?`} text="Jobs that already use it are not affected." button="Delete" busy={busy} onClose={() => setDeleting(null)} onConfirm={remove} />}
    </>
  );
}
