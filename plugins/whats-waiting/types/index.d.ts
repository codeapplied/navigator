// What's waiting (navigator #553): the values the Check button keeps. report.ts holds what each one means.
export type Report = { text: string; at: number }

declare module 'claude-code' {
  interface PluginState {
    'whats-waiting': {
      // The background helper running the report now (its agent id and when Check was pressed), or null.
      helper: { id: string; at: number } | null
      // Helpers that finished, newest last: their notice is kept out of the chat when it arrives.
      finished: string[]
      // The counts line was pressed open: the full report shows under it.
      open: boolean
      // Why the last Check gave no report, shown until the next try.
      warn: string | null
      // What the band's 📋 piece shows, read by parking-band, which draws the one band line (#1319):
      // the last report's waiting total and when it was taken, or null before any report.
      summary: { total: number; at: number } | null
    }
  }
}
