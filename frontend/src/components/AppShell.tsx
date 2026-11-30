import type { ReactNode } from 'react'
import styles from './AppShell.module.css'

/** Page chrome shared by every route: header plus the main content area. */
export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <header className={styles.header}>
        <strong>React + FastAPI Boilerplate</strong>
      </header>
      <main className={styles.main}>{children}</main>
    </>
  )
}
