import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'

type TaskStatus = 'todo' | 'in_progress' | 'done'
type Priority = 'P1' | 'P2' | 'P3'

type Task = {
  id: string
  client: string
  module: string
  action: string
  item: string
  priority: Priority
  status: TaskStatus
  due: string
  notes: string
  created: string
}

type FormData = Omit<Task, 'id' | 'created'>

const STORAGE_KEY = 'erp_tracker_v2'
const MODULE_OPTIONS = ['HR', 'Accounts', 'Payroll', 'Stock', 'Buying', 'Selling', 'Projects']
const ACTION_OPTIONS = ['Configure', 'Setup', 'Fix', 'Debug', 'Customize', 'Import', 'Train', 'Document']

function isoDate(daysOffset = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + daysOffset)
  return date.toISOString().split('T')[0]
}

function getSampleData(): Task[] {
  return [
    { id: '1', client: 'NWSC', module: 'Payroll', action: 'Fix', item: 'Overtime not included in net pay', priority: 'P1', status: 'in_progress', due: isoDate(-2), notes: 'Tax computation fails when OT > 20', created: isoDate(-5) },
    { id: '2', client: 'NWSC', module: 'HR', action: 'Configure', item: 'Salary structures for all grades', priority: 'P2', status: 'in_progress', due: isoDate(3), notes: 'Bands E, F, G', created: isoDate(-3) },
    { id: '3', client: 'REA', module: 'Accounts', action: 'Import', item: 'Opening balances from legacy system', priority: 'P1', status: 'todo', due: isoDate(5), notes: 'Waiting for client template', created: isoDate(-1) },
  ]
}

function isOverdue(task: Task): boolean {
  if (!task.due || task.status === 'done') return false
  return new Date(task.due) < new Date(isoDate())
}

function taskLabel(task: Pick<Task, 'client' | 'module' | 'action' | 'item'>): string {
  return `[${task.client}] - ${task.module} - ${task.action} - ${task.item}`
}

const emptyForm: FormData = {
  client: '',
  module: '',
  action: '',
  item: '',
  priority: 'P2',
  status: 'todo',
  due: '',
  notes: '',
}

function App() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [view, setView] = useState<'dashboard' | 'tasks'>('dashboard')
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus | 'overdue'>('all')
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all')
  const [query, setQuery] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState<FormData>(emptyForm)

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      setTasks(getSampleData())
      return
    }
    try {
      const parsed = JSON.parse(raw) as Task[]
      setTasks(parsed)
    } catch {
      setTasks(getSampleData())
    }
  }, [])

  useEffect(() => {
    if (tasks.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
  }, [tasks])

  const metrics = useMemo(() => {
    const total = tasks.length
    const done = tasks.filter((t) => t.status === 'done').length
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length
    const overdue = tasks.filter(isOverdue).length
    const p1Open = tasks.filter((t) => t.priority === 'P1' && t.status !== 'done').length
    return { total, done, inProgress, overdue, p1Open }
  }, [tasks])

  const visibleTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        if (statusFilter === 'overdue') return isOverdue(task)
        if (statusFilter !== 'all') return task.status === statusFilter
        return true
      })
      .filter((task) => (priorityFilter === 'all' ? true : task.priority === priorityFilter))
      .filter((task) => {
        if (!query.trim()) return true
        const hay = `${task.client} ${task.module} ${task.action} ${task.item} ${task.notes}`.toLowerCase()
        return hay.includes(query.toLowerCase())
      })
      .sort((a, b) => (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31'))
  }, [tasks, statusFilter, priorityFilter, query])

  function openCreateModal(): void {
    setEditingId(null)
    setFormData(emptyForm)
    setIsModalOpen(true)
  }

  function openEditModal(task: Task): void {
    setEditingId(task.id)
    setFormData({
      client: task.client,
      module: task.module,
      action: task.action,
      item: task.item,
      priority: task.priority,
      status: task.status,
      due: task.due,
      notes: task.notes,
    })
    setIsModalOpen(true)
  }

  function saveTask(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const payload: FormData = {
      ...formData,
      client: formData.client.trim().toUpperCase(),
      item: formData.item.trim(),
      notes: formData.notes.trim(),
    }
    if (!payload.client || !payload.module || !payload.action || !payload.item) return

    if (editingId) {
      setTasks((prev) => prev.map((task) => (task.id === editingId ? { ...task, ...payload } : task)))
    } else {
      setTasks((prev) => [{ id: crypto.randomUUID(), created: isoDate(), ...payload }, ...prev])
    }
    setIsModalOpen(false)
  }

  function removeTask(id: string): void {
    setTasks((prev) => prev.filter((task) => task.id !== id))
  }

  function toggleDone(id: string): void {
    setTasks((prev) =>
      prev.map((task) => (task.id === id ? { ...task, status: task.status === 'done' ? 'todo' : 'done' } : task)),
    )
  }

  return (
    <div className="tracker-shell">
      <aside className="sidebar">
        <h1>ERP Tracker</h1>
        <button className={view === 'dashboard' ? 'nav active' : 'nav'} onClick={() => setView('dashboard')}>
          Dashboard
        </button>
        <button className={view === 'tasks' ? 'nav active' : 'nav'} onClick={() => setView('tasks')}>
          Tasks
        </button>
      </aside>

      <main className="main">
        <header className="topbar">
          <h2>{view === 'dashboard' ? 'Dashboard' : 'All Tasks'}</h2>
          <button className="primary" onClick={openCreateModal}>
            + New Task
          </button>
        </header>

        {view === 'dashboard' && (
          <section className="cards">
            <article className="card"><span>Overdue</span><strong>{metrics.overdue}</strong></article>
            <article className="card"><span>P1 Open</span><strong>{metrics.p1Open}</strong></article>
            <article className="card"><span>In Progress</span><strong>{metrics.inProgress}</strong></article>
            <article className="card"><span>Completed</span><strong>{metrics.done}/{metrics.total}</strong></article>
          </section>
        )}

        <section className="panel">
          <div className="filters">
            <input
              placeholder="Search tasks..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | TaskStatus | 'overdue')}>
              <option value="all">All Statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
              <option value="overdue">Overdue</option>
            </select>
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as 'all' | Priority)}>
              <option value="all">All Priorities</option>
              <option value="P1">P1</option>
              <option value="P2">P2</option>
              <option value="P3">P3</option>
            </select>
          </div>

          <table>
            <thead>
              <tr>
                <th>Done</th>
                <th>Task</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Due</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleTasks.length === 0 ? (
                <tr><td colSpan={6}>No tasks found.</td></tr>
              ) : (
                visibleTasks.map((task) => (
                  <tr key={task.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={task.status === 'done'}
                        onChange={() => toggleDone(task.id)}
                      />
                    </td>
                    <td>{taskLabel(task)}</td>
                    <td>{task.priority}</td>
                    <td>{isOverdue(task) ? 'overdue' : task.status}</td>
                    <td>{task.due || '-'}</td>
                    <td className="actions">
                      <button onClick={() => openEditModal(task)}>Edit</button>
                      <button onClick={() => removeTask(task.id)}>Delete</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </main>

      {isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <form
            className="modal"
            onSubmit={saveTask}
            onClick={(event) => event.stopPropagation()}
          >
            <h3>{editingId ? 'Edit Task' : 'New Task'}</h3>
            <p className="preview">{taskLabel({ ...formData, client: formData.client || 'CLIENT' })}</p>
            <div className="grid">
              <input placeholder="Client *" value={formData.client} onChange={(e) => setFormData((p) => ({ ...p, client: e.target.value }))} />
              <select value={formData.module} onChange={(e) => setFormData((p) => ({ ...p, module: e.target.value }))}>
                <option value="">Module *</option>
                {MODULE_OPTIONS.map((moduleName) => <option key={moduleName}>{moduleName}</option>)}
              </select>
              <select value={formData.action} onChange={(e) => setFormData((p) => ({ ...p, action: e.target.value }))}>
                <option value="">Action *</option>
                {ACTION_OPTIONS.map((action) => <option key={action}>{action}</option>)}
              </select>
              <input placeholder="Specific Item *" value={formData.item} onChange={(e) => setFormData((p) => ({ ...p, item: e.target.value }))} />
              <select value={formData.priority} onChange={(e) => setFormData((p) => ({ ...p, priority: e.target.value as Priority }))}>
                <option value="P1">P1 - Critical</option>
                <option value="P2">P2 - Important</option>
                <option value="P3">P3 - Normal</option>
              </select>
              <select value={formData.status} onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value as TaskStatus }))}>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
              <input type="date" value={formData.due} onChange={(e) => setFormData((p) => ({ ...p, due: e.target.value }))} />
            </div>
            <textarea
              placeholder="Notes"
              value={formData.notes}
              onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
            />
            <div className="modal-actions">
              <button type="button" onClick={() => setIsModalOpen(false)}>Cancel</button>
              <button type="submit" className="primary">Save Task</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default App
