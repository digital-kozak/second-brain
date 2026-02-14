import { AppLayout } from '@/components/layout/AppLayout'
import { Editor } from '@/components/editor/Editor'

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
