// Catch tray (navigator #413): the values the tray keeps. tray.ts holds what each one means.
export type Status = 'open' | 'filing' | 'filed'
// `warn`: why the last File didn't file (an unsure match, a failure), shown under the row until the next try;
// on a filed row, the steps GitHub doesn't show done (#481).
// `context`: the reply text around the side note (#670), handed to the filing helper as data.
export type Catch = { name: string; text?: string; tip?: string; context?: string; count: number; status: Status; issue?: number; security?: boolean; warn?: string }
export type Watched = { name: string; text?: string; tip?: string; context?: string; count: number; chats: string[]; status: Status; warn?: string }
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
      // The background helpers filing now (#438), by agent id: which row each one files, and when File was pressed.
      helpers: Record<string, { where: 'here' | 'across'; name: string; at?: number }>
      // Helpers that finished, newest last: their notice is kept out of the chat when it arrives.
      finished: string[]
    }
  }
}
