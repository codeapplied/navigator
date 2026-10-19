// Account switch (navigator #478, #486, #491): the values the account pane draws from. account.ts holds what each means.
export type Level = 'ok' | 'warn' | 'high' | 'none'
export type Row = { label: string; fill: number; level: Level; pct: string; when: string }
export type Card = { name: string; active: boolean; plan: string; rows: Row[]; room: boolean; context?: string; renews: string; detail: string }
export type Switch = { at: number; from: string; to: string }

declare module 'claude-code' {
  interface PluginState {
    'account-switch': {
      // One card per saved account, as last built (on /account and after a switch).
      cards: Card[]
      // The account a Switch press is moving to, until claude-account answers.
      busy: string | null
      // The last switch's answer or error, shown under the cards.
      note: string | null
      // The last switches, newest first, as last read from $.store (kept across chats).
      log: Switch[]
    }
  }
}
