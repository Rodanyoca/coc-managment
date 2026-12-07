"use client"

import { createContext, useContext, type ReactNode } from "react"
import type { AuthorizationBlock } from "@/lib/users/types"

type AccessMap = Partial<Record<`${AuthorizationBlock}:${"READ" | "WRITE"}`, boolean>>

const AccessContext = createContext<AccessMap>({})

export function DashboardAccessProvider({ access, children }: { access: AccessMap; children: ReactNode }) {
  return <AccessContext.Provider value={access}>{children}</AccessContext.Provider>
}

export function useCanRead(block: AuthorizationBlock) {
  return useContext(AccessContext)[`${block}:READ`] === true
}

export function useCanWrite(block: AuthorizationBlock) {
  return useContext(AccessContext)[`${block}:WRITE`] === true
}
