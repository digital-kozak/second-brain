import { GraphView } from '@/components/graph/GraphView'
import { AppLayout } from '@/components/layout/AppLayout'

export const metadata = {
  title: 'Knowledge Graph | Second Brain',
  description: 'Visualize connections between your notes',
}

export default function GraphPage() {
  return (
    <AppLayout>
      <div className="h-full w-full">
        <GraphView />
      </div>
    </AppLayout>
  )
}
