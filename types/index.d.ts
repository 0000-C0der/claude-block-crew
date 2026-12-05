export type Worker = { name: string; task?: string; jobId?: string; done?: string; failed?: boolean }

declare module 'claude-code' {
  interface PluginState {
    'block-crew': { crew: Shaped<Worker[]> }
  }
}
