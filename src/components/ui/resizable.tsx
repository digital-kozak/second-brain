"use client"

import { GripVerticalIcon } from "lucide-react"
import * as ResizablePrimitive from "react-resizable-panels"

import { cn } from "@/lib/utils"

const ResizablePanelGroup = ({
  className,
  ...props
}: React.ComponentProps<typeof ResizablePrimitive.Group>) => {
  return (
    <ResizablePrimitive.Group
      className={cn(
        "flex h-full w-full data-[panel-group-direction=vertical]:flex-col",
        className
      )}
      {...props}
    />
  )
}

const ResizablePanel = ResizablePrimitive.Panel

const ResizableHandle = ({
  withHandle,
  className,
  ...props
}: React.ComponentProps<typeof ResizablePrimitive.Separator> & {
  withHandle?: boolean
}) => {
  return (
    <ResizablePrimitive.Separator
      className={cn(
        "relative flex w-8 items-center justify-center bg-transparent touch-none select-none",
        "hover:bg-accent/50 active:bg-accent",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1",
        "data-[panel-group-direction=vertical]:h-8 data-[panel-group-direction=vertical]:w-full",
        className
      )}
      style={{ touchAction: 'none' }}
      {...props}
    >
      <div 
        className={cn(
          "z-10 flex h-20 w-6 items-center justify-center rounded-lg border-2 border-border bg-background shadow-lg",
          "hover:bg-accent hover:border-primary hover:shadow-xl",
          "active:bg-primary/20 active:border-primary active:scale-95",
          "transition-all duration-150 ease-out",
          "cursor-col-resize"
        )}
      >
        <GripVerticalIcon className="h-8 w-8 text-muted-foreground" />
      </div>
    </ResizablePrimitive.Separator>
  )
}

export { ResizablePanelGroup, ResizablePanel, ResizableHandle }
