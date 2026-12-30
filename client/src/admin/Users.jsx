import { useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, getSession } from '../api.js';
import { POSITIONS, words } from '../format.js';
import { Avatar, Badge, Button, Card, Confirm, Field, Loaded, Modal, PageHeader, Picker, SearchBox, Table, useAction, useApi, useForm } from '../ui.jsx';

function UserForm({ user, onClose, onSaved }) {
  const [form, bind] = useForm({ name: '', email: '', role: 'HIRING_TEAM', department: '', weeklyInterviewCap: 4, ...user, position: user?.position ?? 'RECRUITER', password: '' });
  const [run, busy] = useAction();
  const submit = (e) => {
    e.preventDefault();
    const { name, email, role, position, department, weeklyInterviewCap, password } = form;
    const body = { name, email, role, position, department, weeklyInterviewCap, password };
    run(() => (user ? api.put(`/admin/users/${user.id}`, body) : api.post('/admin/users', body)), user ? 'User saved.' : 'User added.', () => {
      onSaved();
      onClose();
    });
  };
  return (
    <Modal title={user ? `Edit ${user.name}` : 'Add a user'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required className="sm:col-span-2" {...bind('name')} />
        <Field label="Work email" type="email" required className="sm:col-span-2" {...bind('email')} />
        <Field label="Role" as="select" {...bind('role')}><option value="HIRING_TEAM">Hiring team</option><option value="ADMIN">Admin</option></Field>
        {form.role === 'HIRING_TEAM' && (
          <>
            <Field label="Position" as="select" {...bind('position')}>{Object.entries(POSITIONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Field>
            <Field label="Department" hint="Hiring managers see jobs in their department" {...bind('department')} />
            <Field label="Interviews per week" type="number" min={1} max={20} required {...bind('weeklyInterviewCap')} />
          </>
        )}
        <Field label={user ? 'New password (optional)' : 'First password'} type="password" autoComplete="new-password" minLength={8} required={!user} hint="At least 8 characters" className="sm:col-span-2" {...bind('password')} />
        <Button type="submit" disabled={busy} className="sm:col-span-2">{user ? 'Save' : 'Add user'}</Button>
      </form>
    </Modal>
  );
}

export default function Users() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const role = params.get('role') ?? '';
  const state = useApi(`/admin/users?role=${role}&search=${encodeURIComponent(useDeferredValue(search))}`);
  const [editing, setEditing] = useState(params.get('new') ? 'new' : null);
  const [erasing, setErasing] = useState(null);
  const [run, busy] = useAction();
  const me = getSession().user.id;
  const setActive = (user) => run(() => api.patch(`/admin/users/${user.id}/active`, { active: !user.active }), user.active ? `${user.name} can no longer log in.` : `${user.name} can log in again.`, state.reload);
  const erase = () => run(() => api.delete(`/admin/users/${erasing.id}/data`), 'The candidate’s data was deleted.', () => {
    setErasing(null);
    return state.reload();
  });
  const closeForm = () => {
    setEditing(null);
    if (params.get('new')) setParams({});
  };

  return (
    <>
      <PageHeader title="Users" note="Everyone who can log in, and what they can do"><Button onClick={() => setEditing('new')}>Add a user</Button></PageHeader>
      <Card>
        <div className="mb-4 flex flex-wrap gap-3">
          <SearchBox label="Search by name or email" className="min-w-60 flex-1" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Picker aria-label="Filter by role" value={role} onChange={(e) => setParams(e.target.value ? { role: e.target.value } : {})}><option value="">All roles</option><option value="ADMIN">Admins</option><option value="HIRING_TEAM">Hiring team</option><option value="CANDIDATE">Candidates</option></Picker>
        </div>
        <Loaded state={state} empty="No users match your search.">
          {(users) => (
            <Table rows={users} columns={[
              ['Name', (u) => <span className="flex items-center gap-3"><Avatar name={u.name} /><span><strong>{u.name}</strong><span className="block text-sm text-muted">{u.profile?.erasedAt ? 'Data deleted' : u.email}</span></span></span>],
              ['Role', (u) => (u.position ? POSITIONS[u.position] : words(u.role))],
              ['Department', (u) => u.department || 'None'],
              ['Status', (u) => <Badge tone={u.active ? 'good' : 'soft'}>{u.active ? 'Active' : 'Off'}</Badge>],
              ['', (u) => u.id !== me && !u.profile?.erasedAt && (
                <span className="flex flex-wrap justify-end gap-2">
                  {u.role !== 'CANDIDATE' && <Button kind="secondary" onClick={() => setEditing(u)}>Edit</Button>}
                  <Button kind="secondary" disabled={busy} onClick={() => setActive(u)}>{u.active ? 'Turn off' : 'Turn on'}</Button>
                  {u.role === 'CANDIDATE' && <Button kind="danger" onClick={() => setErasing(u)}>Delete data</Button>}
                </span>
              )]
            ]} />
          )}
        </Loaded>
      </Card>
      {editing && <UserForm user={editing === 'new' ? null : editing} onSaved={state.reload} onClose={closeForm} />}
      {erasing && <Confirm title="Delete candidate data" text={`This removes ${erasing.name}'s name, contact details, answers, messages and videos, and closes open applications. It cannot be undone.`} button="Delete data" busy={busy} onClose={() => setErasing(null)} onConfirm={erase} />}
    </>
  );
}
