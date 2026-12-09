import { createContext } from 'react'

// Lets a node's own Remove button reach the page state without putting a callback in node data.
export const RemoveStepContext = createContext<(id: string) => void>(() => {})
