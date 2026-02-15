'use client'

import { useMemo } from 'react'
import { UserAwareness } from './useYjs'
import { Users } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface CollabAwarenessProps {
  users: UserAwareness[]
  currentUserName: string
  isConnected: boolean
}

export function CollabAwareness({
  users,
  currentUserName,
  isConnected,
}: CollabAwarenessProps) {
  const displayUsers = useMemo(() => {
    // Show current user + up to 3 other users
    const others = users.slice(0, 3)
    return others
  }, [users])

  const remainingCount = Math.max(0, users.length - 3)

  return (
    <TooltipProvider>
      <div className="flex items-center gap-2">
        {!isConnected && (
          <span className="text-xs text-muted-foreground">
            Offline
          </span>
        )}
        
        <div className="flex -space-x-2">
          {displayUsers.map((user) => (
            <Tooltip key={user.id}>
              <TooltipTrigger asChild>
                <div
                  className="w-7 h-7 rounded-full border-2 border-background flex items-center justify-center text-xs font-medium text-white shadow-sm"
                  style={{
                    backgroundColor: user.color,
                    zIndex: 10,
                  }}
                >
                  {user.name.charAt(0).toUpperCase()}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>{user.name}</p>
              </TooltipContent>
            </Tooltip>
          ))}
          
          {remainingCount > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="w-7 h-7 rounded-full border-2 border-background bg-muted flex items-center justify-center text-xs font-medium shadow-sm">
                  +{remainingCount}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>{remainingCount} more user{remainingCount > 1 ? 's' : ''}</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {users.length === 0 && isConnected && (
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Users className="w-3 h-3" />
            Only you
          </span>
        )}
      </div>
    </TooltipProvider>
  )
}
