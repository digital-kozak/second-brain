import { Editor } from '@/components/editor/Editor'

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-3xl mx-auto px-4">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Second Brain</h1>
        <p className="text-gray-500 mb-8">
          Type <code className="bg-gray-100 px-1 rounded">[[</code> to create a wiki-link
        </p>
        <Editor />
      </div>
    </main>
  )
}
