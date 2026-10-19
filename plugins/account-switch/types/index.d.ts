// Account switch (navigator #478, #486): the values the account pane draws from. account.ts holds what each means.
export type Row = { label: string; bar: string; pct: string; when: string }
export type Card = { name: string; active: boolean; plan: string; rows: Row[]; detail: string }

declare module 'claude-code' {
  interface PluginState {
    'account-switch': {
      // One card per saved account, as last built (on /account and after a switch).
      cards: Card[]
      // The account a Switch press is moving to, until claude-account answers.
      busy: string | null
      // The last switch's answer or error, shown under the cards.
      note: string | null
    }
  }
}
