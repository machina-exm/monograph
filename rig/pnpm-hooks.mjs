// Resolve hook for the rig's Playwright run (registered by pnpm-loader.mjs).
//
// Hermes' e2e helpers import each other across the checkout, and some of them
// name packages (`@playwright/test`) from folders that have no node_modules of
// their own. In a hoisted install <repo>/node_modules answers; in a pnpm
// install only apps/desktop has them. When Node cannot find a package for a
// file inside the checkout, look where resolve.mjs looks. Nothing else changes:
// a specifier Node resolves by itself never reaches the fallback.
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { resolveFromHermes } from './resolve.mjs'

const repo = process.env.MG_RIG_HERMES_REPO ? path.resolve(process.env.MG_RIG_HERMES_REPO) : null
const desktop = repo ? pathToFileURL(path.join(repo, 'apps', 'desktop', 'package.json')).href : null
const bare = specifier => !/^(?:[./]|[a-z][a-z0-9+.-]*:)/i.test(specifier)

const inRepo = url => {
  try {
    return Boolean(repo) && url?.startsWith('file:') && fileURLToPath(url).startsWith(repo + path.sep)
  } catch {
    return false
  }
}

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context)
  } catch (error) {
    if (error?.code !== 'ERR_MODULE_NOT_FOUND' || !bare(specifier) || !inRepo(context.parentURL)) {
      throw error
    }

    // As apps/desktop would resolve it: keeps "exports" and import conditions.
    try {
      return await nextResolve(specifier, { ...context, parentURL: desktop })
    } catch {
      // Not a dependency of the desktop app either: the store, by path.
    }

    const file = resolveFromHermes(repo, specifier)

    if (!file) {
      throw error
    }

    return nextResolve(pathToFileURL(file).href, context)
  }
}
