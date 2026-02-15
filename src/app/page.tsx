import { AppLayout } from '@/components/layout/AppLayout'
import { Editor } from '@/components/editor/Editor'

// Force dynamic rendering to prevent better-sqlite3 issues during static generation
export const dynamic = 'force-dynamic'

export default function Home() {
  return (
    <AppLayout>
      <div className="h-full overflow-auto p-6">
        <div className="max-w-3xl mx-auto">
          <Editor />
        </div>
      </div>
    </AppLayout>
  )
}
