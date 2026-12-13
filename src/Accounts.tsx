import { useEffect, useState, type ReactNode, type FormEvent } from 'react'
import { UserRound, LogOut, ShieldCheck } from 'lucide-react'
import { Modal } from './ui.tsx'
import './accounts.css'

export type Account = {
  id: string
  username: string
  role: 'Admin' | 'Manager' | 'User'
  create: boolean
  edit: boolean
}
type Session = { setup: boolean; user: Account | null }

async function accountRequest(path: string, body?: unknown) {
  const response = await fetch(
    '/api/v1/' + path,
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        },
  ).catch(() => {
    throw Error('Local service unavailable. Start Studio and try again.')
  })
  if (!response.ok)
    throw Error(
      response.status === 429
        ? 'Too many attempts. Wait one minute and try again.'
        : response.status === 409
          ? 'This account already exists. Check the username.'
          : path === 'setup'
            ? 'Check your setup code in the Studio window and try again.'
            : path === 'login'
              ? 'Check your username and password.'
              : 'Account operation failed. Check your access and try again.',
    )
  return response.json()
}
function Credentials({ creating }: { creating: boolean }) {
  return (
    <>
      <label>
        Username
        <input
          required
          name="username"
          autoComplete="username"
          pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,39}"
          maxLength={40}
          title="Use 3 to 40 letters, digits, dots, underscores or hyphens. Begin with a letter or digit."
        />
      </label>
      <label>
        Password
        <input
          required
          name="password"
          type="password"
          autoComplete={creating ? 'new-password' : 'current-password'}
          minLength={15}
          maxLength={128}
        />
      </label>
      {creating && (
        <>
          <small>Use 15 to 128 characters. Use a unique test password.</small>
          <label>
            Confirm password
            <input required name="repeat" type="password" autoComplete="new-password" />
          </label>
        </>
      )}
    </>
  )
}
function credentials(data: FormData) {
  const password = String(data.get('password'))
  if (data.has('repeat') && password !== data.get('repeat')) throw Error('The passwords do not match.')
  if (password.trim().length < 15)
    throw Error('Use at least 15 characters excluding leading and trailing spaces.')
  return { username: data.get('username'), password }
}
function notify() {
  const channel = new BroadcastChannel('studio-account')
  channel.postMessage('changed')
  channel.close()
}
export function Gate({ children }: { children: (user: Account) => ReactNode }) {
  const [session, set] = useState<Session>()
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  useEffect(() => {
    let active = true
    async function check() {
      try {
        const value: Session = await accountRequest('session')
        if (active)
          set((old) => (old?.user?.id === value.user?.id && old?.setup === value.setup ? old : value))
      } catch (e) {
        if (active) fail((e as Error).message)
      }
    }
    void check()
    const timer = window.setInterval(check, 30000)
    const channel = new BroadcastChannel('studio-account')
    channel.onmessage = check
    window.addEventListener('focus', check)
    return () => {
      active = false
      window.clearInterval(timer)
      channel.close()
      window.removeEventListener('focus', check)
    }
  }, [])
  if (session?.user) return children(session.user)
  const setup = session?.setup
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const data = new FormData(e.currentTarget)
    wait(true)
    fail('')
    try {
      const result = await accountRequest(setup ? 'setup' : 'login', {
        ...credentials(data),
        ...(setup ? { code: data.get('code') } : {}),
      })
      const confirmed: Session = await accountRequest('session')
      if (!confirmed.user || confirmed.user.id !== result.user.id)
        throw Error('Sign-in requires session cookies. Allow cookies for this local workspace.')
      set(confirmed)
      notify()
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <main className="signin">
      <section>
        <div className="accountBrand">
          <img src="/mark.svg" width="34" height="34" alt="" />
          Fire Alarm Design Studio
        </div>
        <h1>{!session ? 'Local workspace' : setup ? 'Create administrator' : 'Sign in'}</h1>
        {session && (
          <form onSubmit={submit}>
            <p>
              {setup
                ? 'Use the one-time code shown in the Studio launcher or local terminal. This account manages the projects on this PC.'
                : 'Use your Studio account for this local workspace.'}
            </p>
            {setup && (
              <label>
                Setup code
                <input required autoComplete="off" name="code" maxLength={64} />
              </label>
            )}
            <Credentials creating={!!setup} />
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            <button className="primary" disabled={busy}>
              {busy ? 'Please wait…' : setup ? 'Create administrator' : 'Sign in'}
            </button>
          </form>
        )}
        {!session &&
          (error ? (
            <>
              <p role="alert">{error}</p>
              <button className="box" onClick={() => location.reload()}>
                Retry
              </button>
            </>
          ) : (
            <p>Connecting to Studio…</p>
          ))}
        <footer>
          <ShieldCheck />
          Local development · Test data only
        </footer>
      </section>
    </main>
  )
}
export function AccountButton({ user, dirty }: { user: Account; dirty: boolean }) {
  const [open, show] = useState(false)
  const [adding, add] = useState(false)
  const [people, list] = useState<Account[]>([])
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const [edit, allowEdit] = useState(false)
  const [create, allowCreate] = useState(false)
  const [role, choose] = useState('User')
  function close() {
    if (!busy) {
      show(false)
      add(false)
      fail('')
    }
  }
  async function load() {
    show(true)
    if (user.role === 'Admin')
      try {
        list(await accountRequest('accounts'))
      } catch (e) {
        fail((e as Error).message)
      }
  }
  async function signOut() {
    if (dirty && !confirm('Discard your unsaved changes and sign out?')) return
    wait(true)
    try {
      await accountRequest('logout', {})
      notify()
      history.replaceState(null, '', location.pathname)
      show(false)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  async function createUser(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    wait(true)
    fail('')
    try {
      const account = await accountRequest('accounts', {
        ...credentials(new FormData(e.currentTarget)),
        role,
        edit,
        create,
      })
      list((old) => [...old, account])
      add(false)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <button title="My account" aria-label="My account" onClick={load}>
        <UserRound />
      </button>
      {open && (
        <Modal title={adding ? 'Add account' : 'My account'} close={close}>
          {adding ? (
            <form onSubmit={createUser}>
              <Credentials creating />
              <label>
                Role
                <select
                  value={role}
                  onChange={(e) => {
                    const manager = e.target.value === 'Manager'
                    choose(e.target.value)
                    allowEdit(manager)
                    allowCreate(manager)
                  }}
                >
                  <option>User</option>
                  <option>Manager</option>
                </select>
              </label>
              <p>All accounts can read and export every project in this local workspace.</p>
              <label className="layer">
                <input type="checkbox" checked={edit} onChange={(e) => allowEdit(e.target.checked)} />
                Edit projects
              </label>
              <label className="layer">
                <input
                  type="checkbox"
                  checked={create}
                  onChange={(e) => allowCreate(e.target.checked)}
                />
                Create projects and restore copies
              </label>
              <button className="primary" disabled={busy}>
                Create account
              </button>
            </form>
          ) : (
            <>
              <p className="accountRow">
                <strong>{user.username}</strong>
                {user.role}
              </p>
              {user.role === 'Admin' && (
                <>
                  <h3>Local accounts</h3>
                  <div className="accountList">
                    {people.map((person) => (
                      <div className="accountRow" key={person.id}>
                        <strong>{person.username}</strong>
                        <small>
                          {person.role} · {person.edit ? 'Edit' : 'View'}
                          {person.create ? ' + create' : ''}
                        </small>
                      </div>
                    ))}
                  </div>
                  <button
                    className="box wide"
                    onClick={() => {
                      choose('User')
                      allowCreate(false)
                      allowEdit(false)
                      add(true)
                    }}
                  >
                    Add account
                  </button>
                </>
              )}
              <p>
                Sign out closes this workspace in all tabs of this browser. Save your work in each tab
                first.
              </p>
              <button className="box wide" disabled={busy} onClick={signOut}>
                <LogOut />
                Sign out
              </button>
            </>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </Modal>
      )}
    </>
  )
}
