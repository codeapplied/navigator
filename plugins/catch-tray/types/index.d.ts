// Catch tray (navigator #413): the values the tray keeps. tray.ts holds what each one means.
export type Status = 'open' | 'filing' | 'filed'
export type Catch = { name: string; from?: string; tip?: string; count: number; status: Status; issue?: number; security?: boolean }
export type Watched = { name: string; from?: string; tip?: string; count: number; chats: string[]; status: Status }
export type DropNote = { name: string; note: string }

declare module 'claude-code' {
  interface PluginState {
    'catch-tray': {
      // This chat's catches and the watched names it caught: the chat's own, nothing passed on.
      here: Catch[]
      seen: string[]
      // The note box of each row, by `<where>:<name key>`, until File or Drop takes it.
      drafts: Record<string, string>
      // Across chats, as last read from $.store, so the pane redraws when it changes.
      shared: { watched: Watched[]; quiet: string[]; notes: DropNote[] }
      // The Drop notes went to Claude with this chat's first prompt.
      told: boolean
      // /catches printed the phone list: the next `file 2` / `drop 1` / `watch 3` acts on it.
      armed: boolean
      // The catch names counted since the last prompt: a reply repeated whole counts each once.
      counted: string[]
      // The row whose note box is open (`<where>:<name key>`), and the tab shown.
      editing: string | null
      tab: 'new' | 'watching' | 'filed' | 'muted'
      // `+n more` was pressed: the tab shows every catch until the tab changes (#429).
      more: boolean
      // The turn running is one File started: if it ends with no 🪤 filed line, its row reopens.
      fileTurn: boolean
    }
  }
}
