import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react'
import { UserRound, LogOut, ShieldCheck } from 'lucide-react'
import { Backups } from './History.tsx'
import { EnrollmentQr } from './EnrollmentQr.tsx'
import { Modal, download, api } from './ui.tsx'
import { clearWizardRecoveryAfterSignOut } from './wizardRecoveryStore.ts'
import './accounts.css'

export type Account = {
  id: string
  username: string
  role: 'Admin' | 'Manager' | 'User'
  create: boolean
  edit: boolean
}
type Person = Account & { disabled: boolean; projects: string[] }
type Ticket = { ticket: string; secret: string; uri?: string }
type Kit = { owner: string; rescue: string; codes: string[] }
type Session = { setup: boolean; user: Account | null; cookies: boolean }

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
    throw Error(
      location.protocol === 'https:'
        ? 'Office service unavailable. Reconnect to use projects.'
        : 'Local service unavailable. Start Studio and try again.',
    )
  })
  if (!response.ok)
    throw Error(
      response.status === 412
        ? 'Allow cookies for this local Studio workspace, then check again.'
        : response.status === 428
          ? 'Sign out and sign back in to manage accounts.'
        : path === 'factor'
          ? 'That code did not work. Try a new code or restart sign-in.'
          : path === 'recover'
            ? 'Recovery failed. Check the key, proof and new password.'
            : response.status === 429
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
  const [ticket, challenge] = useState<Ticket>()
  const [kit, showKit] = useState<Kit>()
  const [reset, recover] = useState(false)
  const [message, notice] = useState('')
  const [session, set] = useState<Session>()
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const [retry, refresh] = useState(0)
  const [checking, setChecking] = useState(false)
  const checkingRef = useRef(false)
  useEffect(() => {
    let active = true
    async function check() {
      if (checkingRef.current) return
      checkingRef.current = true
      setChecking(true)
      try {
        let value: Session = await accountRequest('session')
        if (!value.cookies) value = await accountRequest('session')
        if (active) showKit((old) => (old?.owner === value.user?.id ? old : undefined))
        if (active)
          set((old) =>
            old?.user?.id === value.user?.id &&
            old?.setup === value.setup &&
            old?.cookies === value.cookies
              ? old
              : value,
          )
      } catch (e) {
        if (active) fail((e as Error).message)
      } finally {
        checkingRef.current = false
        if (active) setChecking(false)
      }
    }
    void check()
    const timer = window.setInterval(check, 30000)
    const channel = new BroadcastChannel('studio-account')
    channel.onmessage = check
    window.addEventListener('focus', check)
    return () => {
      active = false
      checkingRef.current = false
      window.clearInterval(timer)
      channel.close()
      window.removeEventListener('focus', check)
    }
  }, [retry])
  if (kit && session?.user?.id === kit.owner)
    return (
      <main className="signin">
        <section>
          <h1>Save your recovery kit</h1>
          <p>
            Keep the recovery key separate from your password and authenticator. You need the key and
            either your password or a fresh authenticator code to recover access.
          </p>
          <p>
            Your kit also includes 24 single-use sign-in codes. Store it offline. It will only appear
            once.
          </p>
          <button
            className="box wide"
            onClick={() =>
              download(
                'Studio-recovery.txt',
                ['Studio recovery key', kit.rescue, 'Single-use codes', ...kit.codes].join('\n'),
                'text/plain',
              )
            }
          >
            Download recovery kit
          </button>
          <details>
            <summary>View recovery kit</summary>
            <pre className="kit">
              {kit.rescue}
              {'\n'}
              {kit.codes.join('\n')}
            </pre>
          </details>
          <button className="primary wide" onClick={() => showKit(undefined)}>
            I saved my kit
          </button>
        </section>
      </main>
    )
  if (session?.user) return children(session.user)
  if (session && !session.cookies)
    return (
      <main className="signin">
        <section>
          <div className="accountBrand">
            <img src="/mark.svg" width="34" height="34" alt="" />
            Fire Alarm Design Studio
          </div>
          <h1>Allow cookies to continue</h1>
          <p>
            Studio uses a local cookie to keep this workspace signed in. Allow cookies for this site
            in your browser settings:
          </p>
          <code className="kit">{location.origin}</code>
          <p>Then check again. You do not need to reinstall Studio or erase the workspace.</p>
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <button
            className="primary wide"
            disabled={checking}
            onClick={() => {
              fail('')
              refresh((value) => value + 1)
            }}
          >
            {checking ? 'Checking…' : 'Check again'}
          </button>
          <footer>
            <ShieldCheck />
            {location.protocol === 'https:' ? 'Office development' : 'Local development'} · Test data only
          </footer>
        </section>
      </main>
    )
  const setup = session?.setup
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const data = new FormData(e.currentTarget)
    wait(true)
    fail('')
    try {
      notice('')
      if (reset) {
        await accountRequest('recover', {
          ...credentials(data),
          rescue: data.get('rescue'),
          proof: data.get('proof'),
        })
        recover(false)
        notice('Sign in with your new password to set up a new authenticator.')
        return
      }
      if (!ticket) {
        const next = await accountRequest(setup ? 'setup' : 'login', {
          ...credentials(data),
          ...(setup ? { code: data.get('code') } : {}),
        })
        if (next?.user) {
          // The service has the authenticator check temporarily disabled; a session was issued directly.
          const confirmed: Session = await accountRequest('session')
          if (!confirmed.user || confirmed.user.id !== next.user.id)
            throw Error('Sign-in requires session cookies. Allow cookies for this workspace.')
          set(confirmed)
          notify()
          return
        }
        challenge(next)
        return
      }
      const result = await accountRequest('factor', {
        ticket: ticket.ticket,
        factor: data.get('factor'),
      })
      challenge(undefined)
      showKit(result.kit ? { ...result.kit, owner: result.user.id } : undefined)
      const confirmed: Session = await accountRequest('session')
      if (!confirmed.user || confirmed.user.id !== result.user.id)
        throw Error('Sign-in requires session cookies. Allow cookies for this workspace.')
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
        <h1>
          {ticket
            ? ticket.secret
              ? 'Set up authenticator'
              : 'Verify sign-in'
            : reset
              ? 'Recover account'
              : !session
                ? 'Studio workspace'
                : setup
                  ? 'Create administrator'
                  : 'Sign in'}
        </h1>
        {session && (
          <form key={ticket ? 'factor' : reset ? 'reset' : 'password'} onSubmit={submit}>
            {message && <p role="status">{message}</p>}
            {ticket ? (
              <>
                {ticket.secret ? (
                  <>
                    <p>Scan with your authenticator app, then enter its six-digit code below.</p>
                    {ticket.uri && <EnrollmentQr uri={ticket.uri} />}
                    <details className="manualEnrollment">
                      <summary>Can’t scan the QR code?</summary>
                      <p>Enter this setup key manually in your authenticator app.</p>
                      <code className="kit">{ticket.secret}</code>
                    </details>
                  </>
                ) : (
                  <p>Enter a six-digit authenticator code or one unused backup code.</p>
                )}
                <label>
                  Verification code
                  <input name="factor" required autoComplete="one-time-code" autoFocus maxLength={24} />
                </label>
              </>
            ) : reset ? (
              <>
                <p>
                  Choose a new password below. Recovery signs out all sessions and replaces your
                  authenticator.
                </p>
                <Credentials creating />
                <label>
                  Recovery key
                  <input name="rescue" type="password" required maxLength={64} />
                </label>
                <label>
                  Current password or fresh authenticator code
                  <input name="proof" type="password" required maxLength={128} />
                </label>
              </>
            ) : (
              <>
                <p>
                  {setup
                    ? 'Use the one-time code shown in the Studio launcher or local terminal. This account manages all workspace projects.'
                    : 'Use your Studio account for this local workspace. If administrator setup was interrupted, sign in with the username and password you created to continue authenticator enrollment.'}
                </p>
                {setup && (
                  <label>
                    Setup code
                    <input required autoComplete="off" name="code" maxLength={64} />
                  </label>
                )}
                <Credentials creating={!!setup} />
              </>
            )}
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? 'Please wait...'
                : ticket
                  ? 'Verify'
                  : reset
                    ? 'Reset password'
                    : setup
                      ? 'Create administrator'
                      : 'Sign in'}
            </button>
            {(!setup || ticket) && (
              <button
                type="button"
                className="box"
                disabled={busy}
                onClick={() => {
                  fail('')
                  notice('')
                  if (ticket) {
                    challenge(undefined)
                    void accountRequest('session')
                      .then(set)
                      .catch(() => location.reload())
                  } else recover(!reset)
                }}
              >
                {ticket || reset ? 'Back to sign in' : 'Recover account'}
              </button>
            )}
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
          {location.protocol === 'https:' ? 'Office development' : 'Local development'} · Test data only
        </footer>
      </section>
    </main>
  )
}
export function AccountButton({ user, dirty }: { user: Account; dirty: boolean }) {
  const [open, show] = useState(false)
  const [adding, add] = useState(false)
  const [backups, openBackups] = useState(false)
  const [warning, warn] = useState(false)
  useEffect(() => {
    if (user.role !== 'Admin') return
    const refresh = () =>
      void accountRequest('backups')
        .then((data) => warn(!!data.failure))
        .catch(() => warn(true))
    refresh()
    const timer = setInterval(refresh, 60000)
    return () => clearInterval(timer)
  }, [user.id])
  const [people, list] = useState<Person[]>([])
  const [person, manage] = useState<Person>()
  const [projects, options] = useState<{ id: string; name: string }[]>([])
  const [activity, inspect] = useState<{
    sessions: { id: string; username: string; expires: number }[]
    events: { at: number; username: string; event: string; subject: string; detail: string }[]
  }>()
  async function security() {
    try {
      inspect(await accountRequest('activity'))
    } catch (e) {
      fail((e as Error).message)
    }
  }
  async function access(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!person) return
    wait(true)
    fail('')
    try {
      const { username, ...payload } = person
      await accountRequest('access', payload)
      manage(undefined)
      await load()
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const [edit, allowEdit] = useState(false)
  const [create, allowCreate] = useState(false)
  const [role, choose] = useState('User')
  function close() {
    if (!busy) {
      show(false)
      openBackups(false)
      manage(undefined)
      inspect(undefined)
      add(false)
      fail('')
    }
  }
  async function load() {
    show(true)
    if (user.role === 'Admin')
      try {
        list(await accountRequest('accounts'))
        options(await api())
      } catch (e) {
        fail((e as Error).message)
      }
  }
  async function signOut() {
    if (dirty && !confirm('Discard your unsaved changes and sign out?')) return
    wait(true)
    try {
      await clearWizardRecoveryAfterSignOut(user.id, () => accountRequest('logout', {}))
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
      list((old) => [...old, { ...account, projects: [], disabled: false }])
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
        {warning && (
          <span title="Check backup status" className="backupWarning">
            !
          </span>
        )}
      </button>
      {open && (
        <Modal
          title={
            backups
              ? 'Project backups'
              : activity
                ? 'Security activity'
                : person
                  ? 'Manage ' + person.username
                  : adding
                    ? 'Add account'
                    : 'My account'
          }
          close={close}
        >
          {backups ? (
            <Backups back={() => openBackups(false)} />
          ) : activity ? (
            <>
              <button className="box" onClick={() => inspect(undefined)}>
                Back
              </button>
              <h3>Sessions</h3>
              {activity.sessions.map((s) => (
                <div className="accountRow" key={s.id}>
                  <span>
                    {s.username} expires {new Date(s.expires).toLocaleTimeString()}
                  </span>
                  <button
                    className="box"
                    onClick={async () => {
                      try {
                        await accountRequest('revoke', { id: s.id })
                        notify()
                        await security()
                      } catch (e) {
                        fail((e as Error).message)
                      }
                    }}
                  >
                    Revoke
                  </button>
                </div>
              ))}
              <h3>Recent activity</h3>
              {activity.events.map((row, i) => (
                <div className="event" key={i}>
                  <strong>{row.event}</strong> {row.username}
                  <br />
                  <small>
                    {new Date(row.at).toLocaleString()} {row.subject}
                  </small>
                  {row.detail && (
                    <details>
                      <summary>Changes</summary>
                      <pre className="kit">{JSON.stringify(JSON.parse(row.detail), null, 2)}</pre>
                    </details>
                  )}
                </div>
              ))}
            </>
          ) : person ? (
            <form onSubmit={access}>
              <label>
                Role
                <select
                  value={person.role}
                  onChange={(e) => manage({ ...person, role: e.target.value as Person['role'] })}
                >
                  <option>User</option>
                  <option>Manager</option>
                </select>
              </label>
              {(['create', 'edit', 'disabled'] as const).map((k) => (
                <label key={k} className="layer">
                  <input
                    type="checkbox"
                    checked={person[k]}
                    onChange={(e) => manage({ ...person, [k]: e.target.checked })}
                  />
                  {
                    {
                      create: 'Create projects',
                      edit: 'Edit shared projects',
                      disabled: 'Disable account',
                    }[k]
                  }
                </label>
              ))}
              <h3>Shared projects</h3>
              <p>
                Selected projects can be viewed and exported. Saving signs this account out of all
                sessions.
              </p>
              {projects.map((p) => (
                <label key={p.id} className="layer">
                  <input
                    type="checkbox"
                    checked={person.projects.includes(p.id)}
                    onChange={(e) =>
                      manage({
                        ...person,
                        projects: e.target.checked
                          ? [...person.projects, p.id]
                          : person.projects.filter((id) => id !== p.id),
                      })
                    }
                  />
                  {p.name}
                </label>
              ))}
              <button className="primary" disabled={busy}>
                Save access
              </button>
              <button type="button" className="box" onClick={() => manage(undefined)}>
                Cancel
              </button>
            </form>
          ) : adding ? (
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
              <p>
                Use Manage after creation to share specific projects. Each person will need an
                authenticator app.
              </p>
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
                  <h3>Accounts</h3>
                  <div className="accountList">
                    {people.map((person) => (
                      <div className="accountRow" key={person.id}>
                        <strong>{person.username}</strong>
                        {person.role !== 'Admin' && (
                          <button
                            className="box"
                            aria-label={'Manage ' + person.username}
                            onClick={() => manage(person)}
                          >
                            Manage
                          </button>
                        )}
                        <small>
                          {person.disabled ? 'Disabled' : person.role} · {person.edit ? 'Edit' : 'View'}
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
                  <button className="box wide" onClick={() => openBackups(true)}>
                    {warning ? 'Check backups' : 'Project backups'}
                  </button>
                  <button className="box wide" onClick={security}>
                    Security activity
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
