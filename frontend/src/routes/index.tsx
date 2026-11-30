import { createFileRoute } from '@tanstack/react-router'
import { fetchHealth } from '@/api/health'

export const Route = createFileRoute('/')({
  // Runs on the server during SSR (so the status is in the HTML) and in the browser on client navigation.
  // A backend outage renders "unreachable" instead of an error page.
  loader: () => fetchHealth().catch(() => ({ status: 'unreachable' })),
  component: HomePage,
})

function HomePage() {
  const { status } = Route.useLoaderData()

  return (
    <section>
      <h1>Hello</h1>
      <p>
        Backend status: <strong data-testid="api-status">{status}</strong>
      </p>
    </section>
  )
}
