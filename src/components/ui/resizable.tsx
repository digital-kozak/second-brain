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
        "relative flex w-4 -ml-1 items-center justify-center bg-transparent",
        "after:absolute after:inset-y-0 after:left-1/2 after:w-8 after:-translate-x-1/2",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1",
        "data-[panel-group-direction=vertical]:h-4 data-[panel-group-direction=vertical]:w-full data-[panel-group-direction=vertical]:-mt-1",
        "data-[panel-group-direction=vertical]:after:left-0 data-[panel-group-direction=vertical]:after:h-8 data-[panel-group-direction=vertical]:after:w-full",
        "data-[panel-group-direction=vertical]:after:-translate-x-0 data-[panel-group-direction=vertical]:after:-translate-y-1/2",
        "data-[panel-group-direction=vertical]:after:left-0",
        "cursor-ew-resize data-[panel-group-direction=vertical]:cursor-ns-resize",
        className
      )}
      {...props}
    >
      <div 
        className={cn(
          "z-10 flex h-16 w-5 items-center justify-center rounded-md border-2 border-border bg-background shadow-md",
          "hover:bg-accent hover:border-primary transition-colors duration-150",
          "active:bg-primary/20 active:border-primary",
          "cursor-ew-resize"
        )}
      >
        <GripVerticalIcon className="h-6 w-6 text-muted-foreground" />
      </div>
    </ResizablePrimitive.Separator>
  )
}

export { ResizablePanelGroup, ResizablePanel, ResizableHandle }
