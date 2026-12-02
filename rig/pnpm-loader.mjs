// Preloaded into the rig's Playwright run (NODE_OPTIONS --import, set by
// run.mjs): registers pnpm-hooks.mjs, which finds the Hermes checkout's
// packages when the checkout was installed with pnpm.
import { register } from 'node:module'

register('./pnpm-hooks.mjs', import.meta.url)
