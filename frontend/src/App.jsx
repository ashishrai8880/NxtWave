import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'

const ROLES = ['ADMIN', 'MANAGER', 'MEMBER']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH']
const STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'BLOCKED']
const NEXT_STATUS = {
  TODO: ['IN_PROGRESS', 'BLOCKED'],
  IN_PROGRESS: ['IN_REVIEW', 'BLOCKED'],
  IN_REVIEW: ['DONE', 'BLOCKED'],
  DONE: [],
  BLOCKED: [],
}

const emptyTaskForm = {
  title: '',
  description: '',
  priority: 'MEDIUM',
  assignee: '',
  project: '',
  due_date: '',
}

function Icon({ name }) {
  const paths = {
    board: 'M4 5h7v14H4zM13 5h7v8h-7zM13 15h7v4h-7z',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    plus: 'M12 5v14M5 12h14',
    refresh: 'M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8M18 3v5h-5M6 21v-5h5',
    logout: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3',
    users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    folder: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    chart: 'M3 3v18h18M7 16v-5M12 16V7M17 16v-9',
    check: 'M20 6 9 17l-5-5',
    edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
    trash: 'M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15',
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path d={paths[name]} />
    </svg>
  )
}

function readStoredSession() {
  try {
    return JSON.parse(localStorage.getItem('nxtwave-session')) || null
  } catch {
    return null
  }
}

function storeSession(session) {
  if (!session) {
    localStorage.removeItem('nxtwave-session')
    return
  }
  localStorage.setItem('nxtwave-session', JSON.stringify(session))
}

function formatDate(value) {
  if (!value) return 'No due date'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

function getErrorMessage(error) {
  return error?.message || 'Something went wrong'
}

function App() {
  const [session, setSession] = useState(readStoredSession)
  const [authMode, setAuthMode] = useState('login')
  const [toast, setToast] = useState('')

  function updateSession(nextSession) {
    setSession(nextSession)
    storeSession(nextSession)
  }

  async function api(path, options = {}, retry = true) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    }

    if (session?.tokens?.accessToken) {
      headers.Authorization = `Bearer ${session.tokens.accessToken}`
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    })

    if (response.status === 401 && retry && session?.tokens?.refreshToken) {
      const refreshResponse = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: session.tokens.refreshToken }),
      })

      if (refreshResponse.ok) {
        const refreshed = await refreshResponse.json()
        const nextSession = { ...session, tokens: refreshed.tokens }
        updateSession(nextSession)
        return api(path, options, false)
      }

      updateSession(null)
    }

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}))
      throw new Error(payload.message || `Request failed with ${response.status}`)
    }

    if (response.status === 204) return null
    return response.json()
  }

  async function handleAuth(payload) {
    const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register'
    const result = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!result.ok) {
      const error = await result.json().catch(() => ({}))
      throw new Error(error.message || 'Authentication failed')
    }

    const nextSession = await result.json()
    updateSession(nextSession)
  }

  async function logout() {
    try {
      if (session?.tokens?.refreshToken) {
        await api('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: session.tokens.refreshToken }),
        })
      }
    } finally {
      updateSession(null)
    }
  }

  if (!session) {
    return (
      <AuthScreen
        mode={authMode}
        setMode={setAuthMode}
        onSubmit={handleAuth}
        apiBaseUrl={API_BASE_URL}
      />
    )
  }

  return (
    <Workspace
      api={api}
      session={session}
      logout={logout}
      toast={toast}
      setToast={setToast}
    />
  )
}

function AuthScreen({ mode, setMode, onSubmit, apiBaseUrl }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    organizationName: '',
    organizationId: '',
    joinExisting: false,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')

    try {
      if (mode === 'login') {
        await onSubmit({ email: form.email, password: form.password })
      } else {
        const payload = {
          name: form.name,
          email: form.email,
          password: form.password,
          ...(form.joinExisting
            ? { organizationId: form.organizationId }
            : { organizationName: form.organizationName }),
        }
        await onSubmit(payload)
      }
    } catch (authError) {
      setError(getErrorMessage(authError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <div className="brand-mark">NW</div>
        <h1>Team Task Tracker</h1>
        <p className="muted">
          A role-aware workspace for planning projects, assigning tasks, and moving work through review.
        </p>

        <div className="segmented" role="tablist" aria-label="Authentication mode">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
            Login
          </button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>
            Register
          </button>
        </div>

        <form className="stack" onSubmit={submit}>
          {mode === 'register' && (
            <>
              <label>
                Name
                <input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Admin User"
                  required
                />
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={form.joinExisting}
                  onChange={(event) => setForm({ ...form, joinExisting: event.target.checked })}
                />
                Join an existing organization
              </label>
              {form.joinExisting ? (
                <label>
                  Organization ID
                  <input
                    value={form.organizationId}
                    onChange={(event) => setForm({ ...form, organizationId: event.target.value })}
                    placeholder="MongoDB organization id"
                    required
                  />
                </label>
              ) : (
                <label>
                  Organization name
                  <input
                    value={form.organizationName}
                    onChange={(event) => setForm({ ...form, organizationName: event.target.value })}
                    placeholder="NxtWave"
                    required
                  />
                </label>
              )}
            </>
          )}

          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              placeholder="you@example.com"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder="Minimum 8 characters"
              required
            />
          </label>

          {error && <div className="alert error">{error}</div>}

          <button className="primary full" type="submit" disabled={busy}>
            {busy ? 'Please wait' : mode === 'login' ? 'Login' : 'Create workspace'}
          </button>
        </form>

        <p className="tiny">API target: {apiBaseUrl}</p>
      </section>
    </main>
  )
}

function Workspace({ api, session, logout, toast, setToast }) {
  const [view, setView] = useState('tasks')
  const [tasks, setTasks] = useState([])
  const [projects, setProjects] = useState([])
  const [users, setUsers] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [filters, setFilters] = useState({ page: 1, limit: 10, status: '', priority: '', assignee: '' })
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 })
  const [cacheState, setCacheState] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [taskForm, setTaskForm] = useState(emptyTaskForm)
  const [editingTask, setEditingTask] = useState(null)
  const [projectForm, setProjectForm] = useState({ name: '', description: '' })

  const user = session.user
  const canManageWork = user.role === 'ADMIN' || user.role === 'MANAGER'
  const canManageUsers = user.role === 'ADMIN'
  const taskStats = useMemo(() => {
    return STATUSES.map((status) => ({
      status,
      count: tasks.filter((task) => task.status === status).length,
    }))
  }, [tasks])

  async function loadData(nextFilters = filters) {
    setLoading(true)
    setError('')
    try {
      const query = new URLSearchParams()
      Object.entries(nextFilters).forEach(([key, value]) => {
        if (value) query.set(key, value)
      })

      const [taskResult, projectResult, userResult, analyticsResult] = await Promise.all([
        api(`/tasks?${query.toString()}`),
        api('/projects'),
        canManageWork ? api('/users') : Promise.resolve({ data: [] }),
        canManageWork ? api('/tasks/analytics') : Promise.resolve({ data: null }),
      ])

      setTasks(taskResult.data || [])
      setPagination(taskResult.pagination || pagination)
      setCacheState(taskResult.cache || '')
      setProjects(projectResult.data || [])
      setUsers(userResult.data || [])
      setAnalytics(analyticsResult.data)
    } catch (loadError) {
      setError(getErrorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    // The first load should run once for the active session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function submitTask(event) {
    event.preventDefault()
    const payload = {
      title: taskForm.title,
      description: taskForm.description || undefined,
      priority: taskForm.priority,
      assignee: taskForm.assignee,
      project: taskForm.project || undefined,
      due_date: taskForm.due_date ? new Date(taskForm.due_date).toISOString() : undefined,
    }

    try {
      if (editingTask) {
        await api(`/tasks/${editingTask._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        setToast('Task updated')
      } else {
        await api('/tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setToast('Task created')
      }

      setTaskForm(emptyTaskForm)
      setEditingTask(null)
      await loadData()
    } catch (submitError) {
      setToast(getErrorMessage(submitError))
    }
  }

  function startEdit(task) {
    setEditingTask(task)
    setTaskForm({
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'MEDIUM',
      assignee: task.assignee?._id || task.assignee || '',
      project: task.project?._id || task.project || '',
      due_date: task.due_date ? task.due_date.slice(0, 16) : '',
    })
    setView('tasks')
  }

  async function updateStatus(task, status) {
    try {
      await api(`/tasks/${task._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setToast(`Moved to ${status.replaceAll('_', ' ')}`)
      await loadData()
    } catch (statusError) {
      setToast(getErrorMessage(statusError))
    }
  }

  async function deleteTask(task) {
    if (!confirm(`Delete "${task.title}"?`)) return
    try {
      await api(`/tasks/${task._id}`, { method: 'DELETE' })
      setToast('Task deleted')
      await loadData()
    } catch (deleteError) {
      setToast(getErrorMessage(deleteError))
    }
  }

  async function submitProject(event) {
    event.preventDefault()
    try {
      await api('/projects', {
        method: 'POST',
        body: JSON.stringify(projectForm),
      })
      setProjectForm({ name: '', description: '' })
      setToast('Project created')
      await loadData()
    } catch (projectError) {
      setToast(getErrorMessage(projectError))
    }
  }

  async function updateRole(id, role) {
    try {
      await api(`/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      })
      setToast('Role updated')
      await loadData()
    } catch (roleError) {
      setToast(getErrorMessage(roleError))
    }
  }

  function applyFilters(nextFilters) {
    const merged = { ...filters, ...nextFilters, page: nextFilters.page || 1 }
    setFilters(merged)
    loadData(merged)
  }

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(timer)
  }, [toast, setToast])

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-row">
          <div className="brand-mark small">NW</div>
          <div>
            <strong>Task Tracker</strong>
            <span>{user.role}</span>
          </div>
        </div>

        <nav className="nav-list" aria-label="Workspace navigation">
          <button className={view === 'tasks' ? 'active' : ''} onClick={() => setView('tasks')}>
            <Icon name="board" /> Tasks
          </button>
          <button className={view === 'projects' ? 'active' : ''} onClick={() => setView('projects')}>
            <Icon name="folder" /> Projects
          </button>
          {canManageWork && (
            <button className={view === 'analytics' ? 'active' : ''} onClick={() => setView('analytics')}>
              <Icon name="chart" /> Analytics
            </button>
          )}
          {canManageUsers && (
            <button className={view === 'users' ? 'active' : ''} onClick={() => setView('users')}>
              <Icon name="users" /> Users
            </button>
          )}
        </nav>

        <div className="profile-box">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
          <span className="tiny">Org: {user.organization}</span>
          <button className="ghost full" onClick={logout}>
            <Icon name="logout" /> Logout
          </button>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Organization workspace</p>
            <h1>{view === 'tasks' ? 'Tasks' : view[0].toUpperCase() + view.slice(1)}</h1>
          </div>
          <div className="top-actions">
            <span className="cache-pill">Cache: {cacheState || 'N/A'}</span>
            <button className="icon-btn" title="Refresh" onClick={() => loadData()}>
              <Icon name="refresh" />
            </button>
          </div>
        </header>

        {toast && <div className="toast">{toast}</div>}
        {error && <div className="alert error">{error}</div>}

        {view === 'tasks' && (
          <TasksView
            tasks={tasks}
            users={users}
            projects={projects}
            filters={filters}
            pagination={pagination}
            loading={loading}
            canManageWork={canManageWork}
            currentUser={user}
            taskStats={taskStats}
            taskForm={taskForm}
            setTaskForm={setTaskForm}
            editingTask={editingTask}
            setEditingTask={setEditingTask}
            submitTask={submitTask}
            applyFilters={applyFilters}
            startEdit={startEdit}
            deleteTask={deleteTask}
            updateStatus={updateStatus}
          />
        )}

        {view === 'projects' && (
          <ProjectsView
            projects={projects}
            canManageWork={canManageWork}
            projectForm={projectForm}
            setProjectForm={setProjectForm}
            submitProject={submitProject}
          />
        )}

        {view === 'analytics' && canManageWork && <AnalyticsView analytics={analytics} />}

        {view === 'users' && canManageUsers && (
          <UsersView users={users} currentUser={user} updateRole={updateRole} />
        )}
      </section>
    </main>
  )
}

function TasksView(props) {
  const {
    tasks,
    users,
    projects,
    filters,
    pagination,
    loading,
    canManageWork,
    currentUser,
    taskStats,
    taskForm,
    setTaskForm,
    editingTask,
    setEditingTask,
    submitTask,
    applyFilters,
    startEdit,
    deleteTask,
    updateStatus,
  } = props

  return (
    <div className="content-grid">
      <section className="main-column">
        <div className="stats-row">
          {taskStats.map((item) => (
            <div className="stat" key={item.status}>
              <span>{item.status.replaceAll('_', ' ')}</span>
              <strong>{item.count}</strong>
            </div>
          ))}
        </div>

        <div className="filters">
          <select value={filters.status} onChange={(event) => applyFilters({ status: event.target.value })}>
            <option value="">All statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
            ))}
          </select>
          <select value={filters.priority} onChange={(event) => applyFilters({ priority: event.target.value })}>
            <option value="">All priorities</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>{priority}</option>
            ))}
          </select>
          {canManageWork && (
            <select value={filters.assignee} onChange={(event) => applyFilters({ assignee: event.target.value })}>
              <option value="">All assignees</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>{user.name}</option>
              ))}
            </select>
          )}
        </div>

        {loading ? (
          <div className="empty-state">Loading tasks...</div>
        ) : tasks.length === 0 ? (
          <div className="empty-state">No tasks found for the selected filters.</div>
        ) : (
          <div className="task-board">
            {STATUSES.map((status) => (
              <section className="lane" key={status}>
                <header>{status.replaceAll('_', ' ')}</header>
                {tasks.filter((task) => task.status === status).map((task) => (
                  <TaskCard
                    key={task._id}
                    task={task}
                    canManageWork={canManageWork}
                    currentUser={currentUser}
                    startEdit={startEdit}
                    deleteTask={deleteTask}
                    updateStatus={updateStatus}
                  />
                ))}
              </section>
            ))}
          </div>
        )}

        <div className="pagination">
          <button disabled={pagination.page <= 1} onClick={() => applyFilters({ page: pagination.page - 1 })}>
            Previous
          </button>
          <span>
            Page {pagination.page || 1} of {pagination.pages || 1} ({pagination.total || 0} tasks)
          </span>
          <button
            disabled={pagination.page >= pagination.pages}
            onClick={() => applyFilters({ page: pagination.page + 1 })}
          >
            Next
          </button>
        </div>
      </section>

      {canManageWork && (
        <aside className="side-panel">
          <h2>{editingTask ? 'Edit task' : 'Create task'}</h2>
          <form className="stack" onSubmit={submitTask}>
            <label>
              Title
              <input
                value={taskForm.title}
                onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })}
                required
              />
            </label>
            <label>
              Description
              <textarea
                value={taskForm.description}
                onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })}
                rows="4"
              />
            </label>
            <label>
              Priority
              <select
                value={taskForm.priority}
                onChange={(event) => setTaskForm({ ...taskForm, priority: event.target.value })}
              >
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>{priority}</option>
                ))}
              </select>
            </label>
            <label>
              Assignee
              <select
                value={taskForm.assignee}
                onChange={(event) => setTaskForm({ ...taskForm, assignee: event.target.value })}
                required
              >
                <option value="">Select user</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>{user.name} ({user.role})</option>
                ))}
              </select>
            </label>
            <label>
              Project
              <select
                value={taskForm.project}
                onChange={(event) => setTaskForm({ ...taskForm, project: event.target.value })}
              >
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project._id} value={project._id}>{project.name}</option>
                ))}
              </select>
            </label>
            <label>
              Due date
              <input
                type="datetime-local"
                value={taskForm.due_date}
                onChange={(event) => setTaskForm({ ...taskForm, due_date: event.target.value })}
              />
            </label>
            <button className="primary full" type="submit">
              <Icon name={editingTask ? 'check' : 'plus'} />
              {editingTask ? 'Save task' : 'Create task'}
            </button>
            {editingTask && (
              <button
                className="ghost full"
                type="button"
                onClick={() => {
                  setEditingTask(null)
                  setTaskForm(emptyTaskForm)
                }}
              >
                Cancel edit
              </button>
            )}
          </form>
        </aside>
      )}
    </div>
  )
}

function TaskCard({ task, canManageWork, currentUser, startEdit, deleteTask, updateStatus }) {
  const isAssignee = (task.assignee?._id || task.assignee) === currentUser.id
  const canMove = canManageWork || isAssignee

  return (
    <article className="task-card">
      <div className="task-card-head">
        <strong>{task.title}</strong>
        <span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span>
      </div>
      {task.description && <p>{task.description}</p>}
      <dl>
        <div>
          <dt>Assignee</dt>
          <dd>{task.assignee?.name || 'Unknown'}</dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd>{formatDate(task.due_date)}</dd>
        </div>
        <div>
          <dt>Project</dt>
          <dd>{task.project?.name || 'No project'}</dd>
        </div>
      </dl>
      <div className="task-actions">
        {canMove && NEXT_STATUS[task.status].map((status) => (
          <button key={status} className="mini" onClick={() => updateStatus(task, status)}>
            {status.replaceAll('_', ' ')}
          </button>
        ))}
        {canManageWork && (
          <>
            <button className="icon-btn small-btn" title="Edit task" onClick={() => startEdit(task)}>
              <Icon name="edit" />
            </button>
            <button className="icon-btn danger small-btn" title="Delete task" onClick={() => deleteTask(task)}>
              <Icon name="trash" />
            </button>
          </>
        )}
      </div>
    </article>
  )
}

function ProjectsView({ projects, canManageWork, projectForm, setProjectForm, submitProject }) {
  return (
    <div className="content-grid">
      <section className="main-column table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Description</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project._id}>
                <td>{project.name}</td>
                <td>{project.description || 'No description'}</td>
                <td>{formatDate(project.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {projects.length === 0 && <div className="empty-state">No projects created yet.</div>}
      </section>

      {canManageWork && (
        <aside className="side-panel">
          <h2>Create project</h2>
          <form className="stack" onSubmit={submitProject}>
            <label>
              Name
              <input
                value={projectForm.name}
                onChange={(event) => setProjectForm({ ...projectForm, name: event.target.value })}
                required
              />
            </label>
            <label>
              Description
              <textarea
                rows="4"
                value={projectForm.description}
                onChange={(event) => setProjectForm({ ...projectForm, description: event.target.value })}
              />
            </label>
            <button className="primary full" type="submit">
              <Icon name="plus" /> Create project
            </button>
          </form>
        </aside>
      )}
    </div>
  )
}

function UsersView({ users, currentUser, updateRole }) {
  return (
    <section className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Joined</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.name}</td>
              <td>{user.email}</td>
              <td>
                <select
                  value={user.role}
                  disabled={user.id === currentUser.id}
                  onChange={(event) => updateRole(user.id, event.target.value)}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </td>
              <td>{formatDate(user.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function AnalyticsView({ analytics }) {
  const overdue = analytics?.overdueCounts || []
  const completion = analytics?.completionStats || []

  return (
    <div className="analytics-grid">
      <section className="metric-panel">
        <h2>Overdue tasks by user</h2>
        {overdue.length === 0 ? (
          <div className="empty-state">No overdue tasks.</div>
        ) : (
          overdue.map((item) => (
            <div className="metric-row" key={item.userId}>
              <span>{item.name}</span>
              <strong>{item.overdueTasks}</strong>
            </div>
          ))
        )}
      </section>
      <section className="metric-panel">
        <h2>Average completion time</h2>
        {completion.length === 0 ? (
          <div className="empty-state">No completed tasks yet.</div>
        ) : (
          completion.map((item) => (
            <div className="metric-row" key={item._id}>
              <span>{item._id}</span>
              <strong>{Math.round(item.avgCompletionHours)}h</strong>
            </div>
          ))
        )}
      </section>
    </div>
  )
}

export default App
