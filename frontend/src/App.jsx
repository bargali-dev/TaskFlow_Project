import { useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { request, socketUrl } from './api';

const columns = [{ id: 'todo', title: 'To do' }, { id: 'progress', title: 'In progress' }, { id: 'done', title: 'Completed' }];
const emptyTask = { title: '', description: '', status: 'todo', priority: 'Medium', assignee: '', dueDate: '' };

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('taskflow_token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('taskflow_user') || 'null'));
  const [projects, setProjects] = useState([]);
  const [active, setActive] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [projectForm, setProjectForm] = useState({ name: '', description: '' });
  const [taskForm, setTaskForm] = useState(emptyTask);
  const [showTask, setShowTask] = useState(false);
  const [commentTask, setCommentTask] = useState(null);
  const [comment, setComment] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const saveSession = data => {
    localStorage.setItem('taskflow_token', data.token);
    localStorage.setItem('taskflow_user', JSON.stringify(data.user));
    setToken(data.token); setUser(data.user);
  };
  const logout = () => {
    localStorage.removeItem('taskflow_token'); localStorage.removeItem('taskflow_user');
    setToken(''); setUser(null); setProjects([]); setActive(null); setTasks([]);
  };
  const loadProjects = async () => {
    const data = await request('/projects', {}, token); setProjects(data);
    if (!active && data.length) setActive(data[0]);
    else if (active) setActive(data.find(p => p._id === active._id) || data[0] || null);
  };
  const loadTasks = async (projectId = active?._id) => {
    if (!projectId) { setTasks([]); return; }
    setTasks(await request(`/tasks/project/${projectId}`, {}, token));
  };

  useEffect(() => { if (token) { request('/auth/me', {}, token).then(d => setUser(d.user)).catch(logout); } }, []);
  useEffect(() => { if (token) loadProjects().catch(e => setError(e.message)); }, [token]);
  useEffect(() => { if (active && token) loadTasks(active._id).catch(e => setError(e.message)); }, [active?._id, token]);
  useEffect(() => {
    if (!token || !active) return;
    const socket = io(socketUrl, { auth: { token } });
    socket.on('connect', () => socket.emit('join-project', active._id));
    socket.on('task-changed', event => { if (event.projectId === active._id) loadTasks(active._id).catch(() => {}); });
    return () => socket.disconnect();
  }, [token, active?._id]);

  const authSubmit = async e => {
    e.preventDefault(); setError(''); setBusy(true);
    try { saveSession(await request(`/auth/${authMode}`, { method: 'POST', body: JSON.stringify(authForm) })); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const createProject = async e => {
    e.preventDefault(); setError('');
    try { const p = await request('/projects', { method: 'POST', body: JSON.stringify(projectForm) }, token); setProjects([p, ...projects]); setActive(p); setProjectForm({ name: '', description: '' }); }
    catch (e) { setError(e.message); }
  };
  const createTask = async e => {
    e.preventDefault(); setError('');
    try {
      await request('/tasks', { method: 'POST', body: JSON.stringify({ ...taskForm, projectId: active._id, assignee: taskForm.assignee || null, dueDate: taskForm.dueDate || null }) }, token);
      setTaskForm(emptyTask); setShowTask(false); await loadTasks(active._id);
    } catch (e) { setError(e.message); }
  };
  const updateTask = async (id, patch) => {
    try { await request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }, token); await loadTasks(active._id); }
    catch (e) { setError(e.message); }
  };
  const deleteTask = async id => {
    if (!confirm('Delete this task?')) return;
    try { await request(`/tasks/${id}`, { method: 'DELETE' }, token); await loadTasks(active._id); }
    catch (e) { setError(e.message); }
  };
  const addMember = async e => {
    e.preventDefault();
    try { const p = await request(`/projects/${active._id}/members`, { method: 'POST', body: JSON.stringify({ email: memberEmail }) }, token); setProjects(projects.map(x => x._id === p._id ? p : x)); setActive(p); setMemberEmail(''); }
    catch (e) { setError(e.message); }
  };
  const addComment = async e => {
    e.preventDefault();
    try { await request(`/tasks/${commentTask._id}/comments`, { method: 'POST', body: JSON.stringify({ text: comment }) }, token); setComment(''); await loadTasks(active._id); setCommentTask(null); }
    catch (e) { setError(e.message); }
  };

  if (!token) return <main className="auth-shell"><section className="auth-card"><div className="brand-mark">T</div><p className="eyebrow">TEAM WORKSPACE</p><h1>{authMode === 'login' ? 'Welcome back' : 'Create your account'}</h1><p className="muted">Plan together. Get things done.</p>
    <form onSubmit={authSubmit} className="form-stack">{authMode === 'register' && <input placeholder="Full name" value={authForm.name} onChange={e => setAuthForm({ ...authForm, name: e.target.value })} required />}<input type="email" placeholder="Email address" value={authForm.email} onChange={e => setAuthForm({ ...authForm, email: e.target.value })} required/><input type="password" placeholder="Password (min 6 characters)" value={authForm.password} onChange={e => setAuthForm({ ...authForm, password: e.target.value })} required minLength="6"/><button disabled={busy}>{busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'}</button></form>
    {error && <p className="error">{error}</p>}<p className="switch-auth">{authMode === 'login' ? 'New to TaskFlow?' : 'Already have an account?'} <button className="link-btn" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError(''); }}>{authMode === 'login' ? 'Create account' : 'Sign in'}</button></p></section></main>;

  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark small">T</span><b>TaskFlow</b></div><div className="side-label">WORKSPACE</div><div className="side-label projects-label">YOUR PROJECTS</div>
      {projects.map(p => <button key={p._id} className={`project-link ${active?._id === p._id ? 'selected' : ''}`} onClick={() => setActive(p)}><span className="project-dot"/>{p.name}</button>)}
      <form className="new-project" onSubmit={createProject}><input placeholder="New project name" value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} required/><input placeholder="Short description" value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })}/><button className="secondary-btn">+ Create project</button></form>
      <div className="sidebar-bottom"><div className="avatar">{user?.name?.[0]?.toUpperCase()}</div><div className="user-info"><b>{user?.name}</b><span>{user?.email}</span></div><button className="icon-btn" title="Sign out" onClick={logout}>↗</button></div>
    </aside>
    <main className="main-area"><header className="topbar"><div><p className="eyebrow">PROJECT WORKSPACE</p><h1>{active?.name || 'Your workspace'}</h1><p className="muted">{active?.description || 'Create a project to start organizing your team.'}</p></div><div className="top-actions">{active && <><form className="invite-form" onSubmit={addMember}><input type="email" placeholder="Invite by registered email" value={memberEmail} onChange={e => setMemberEmail(e.target.value)} required/><button className="secondary-btn">Invite</button></form><button onClick={() => setShowTask(true)}>＋ Add task</button></>}</div></header>
      {error && <div className="notice" onClick={() => setError('')}>{error} ×</div>}
      {!active ? <div className="empty-state"><div className="empty-icon">▦</div><h2>Start with a project</h2><p>Create your first project from the sidebar.</p></div> :
      <><div className="board-meta"><span>{tasks.length} tasks</span><span>{active.members?.length || 1} collaborators</span><span className="live-pill"><i/> Live updates enabled</span></div>
      <section className="board">{columns.map(col => <div className="board-column" key={col.id}><div className="column-head"><h3>{col.title}</h3><span>{tasks.filter(t => t.status === col.id).length}</span></div>
        {tasks.filter(t => t.status === col.id).map(task => <article className="task-card" key={task._id}><div className="task-card-top"><span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span><button className="icon-btn" onClick={() => deleteTask(task._id)} title="Delete task">···</button></div><h4>{task.title}</h4>{task.description && <p>{task.description}</p>}<div className="task-footer"><span className="assignee">{task.assignee?.name ? `◉ ${task.assignee.name}` : 'Unassigned'}</span>{task.dueDate && <span>{new Date(task.dueDate).toLocaleDateString()}</span>}</div><div className="task-actions"><select aria-label="Change status" value={task.status} onChange={e => updateTask(task._id, { status: e.target.value })}><option value="todo">To do</option><option value="progress">In progress</option><option value="done">Completed</option></select><button className="comment-btn" onClick={() => setCommentTask(task)}>Comments ({task.comments?.length || 0})</button></div></article>)}
        <button className="add-inline" onClick={() => { setTaskForm({ ...emptyTask, status: col.id }); setShowTask(true); }}>＋ Add a task</button>
      </div>)}</section></>}
    </main>
    {showTask && <div className="modal-backdrop" onClick={() => setShowTask(false)}><form className="modal" onClick={e => e.stopPropagation()} onSubmit={createTask}><div className="modal-head"><h2>Create task</h2><button type="button" className="icon-btn" onClick={() => setShowTask(false)}>×</button></div><input placeholder="Task title" value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} required/><textarea placeholder="Description" value={taskForm.description} onChange={e => setTaskForm({ ...taskForm, description: e.target.value })}/><div className="two-fields"><label>Status<select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })}><option value="todo">To do</option><option value="progress">In progress</option><option value="done">Completed</option></select></label><label>Priority<select value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label></div><label>Assign to<select value={taskForm.assignee} onChange={e => setTaskForm({ ...taskForm, assignee: e.target.value })}><option value="">Unassigned</option>{active?.members?.map(m => <option key={m._id} value={m._id}>{m.name} ({m.email})</option>)}</select></label><label>Due date<input type="date" value={taskForm.dueDate} onChange={e => setTaskForm({ ...taskForm, dueDate: e.target.value })}/></label><button>Create task</button></form></div>}
    {commentTask && <div className="modal-backdrop" onClick={() => setCommentTask(null)}><section className="modal" onClick={e => e.stopPropagation()}><div className="modal-head"><h2>{commentTask.title}</h2><button className="icon-btn" onClick={() => setCommentTask(null)}>×</button></div><div className="comments-list">{commentTask.comments?.map(c => <div className="comment" key={c._id}><b>{c.author?.name || 'Member'}</b><p>{c.text}</p></div>) || <p className="muted">No comments yet.</p>}</div><form onSubmit={addComment} className="form-stack"><textarea placeholder="Write a comment…" value={comment} onChange={e => setComment(e.target.value)} required/><button>Add comment</button></form></section></div>}
  </div>;
}
