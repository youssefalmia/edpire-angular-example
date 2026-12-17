import { Injectable } from '@angular/core'
import type { EdpireSdk } from './edpire-sdk.types'
import { EDPIRE_WORKSPACE } from './edpire.config'

/**
 * Loads the Edpire CDN bundle, once, on demand.
 *
 * WHY A SCRIPT TAG AND NOT `npm install`
 * The npm package is built for React and declares react and react-dom as peer
 * dependencies. The CDN bundle carries its own React sealed inside a closure,
 * so it needs no npm, no bundler configuration and no React in your project.
 * It does not touch `window.React` either, so it cannot collide with anything.
 * For Angular this is the supported path, not a fallback.
 *
 * WHY LAZILY AND NOT IN angular.json's `scripts` ARRAY
 * The bundle is around 700 KB gzipped, because it carries React, a maths
 * renderer and a rich-text engine. Listed in angular.json it lands in the
 * initial bundle and every page pays for it, including the ones with no
 * assessment on them. Loaded here it costs nothing until a learner opens an
 * assessment, and the browser caches it from there.
 */
@Injectable({ providedIn: 'root' })
export class EdpireSdkService {
  /**
   * The script URL that updates itself. edpire.com answers with a short
   * redirect to the exact 1.x file on jsDelivr, so a fix reaches your learners
   * on their next page load and nobody edits this line again. A change you
   * would have to act on comes as SDK 2.0 on `v2.js`, never here.
   *
   * With a Content-Security-Policy, allow both `https://edpire.com/sdk/` and
   * `https://cdn.jsdelivr.net` in `script-src`: the first answers the tag, the
   * second serves the file.
   *
   * To test every version yourself before your learners get it, pin one
   * instead (https://cdn.jsdelivr.net/npm/@edpire/sdk@1.0.0/dist/umd/index.global.js)
   * and bump it on purpose.
   */
  private static readonly SRC = EDPIRE_WORKSPACE
    ? `https://edpire.com/sdk/v1.js?w=${encodeURIComponent(EDPIRE_WORKSPACE)}`
    : 'https://edpire.com/sdk/v1.js'

  /**
   * Cached so that two components mounting at once share one network request
   * and one script tag, rather than racing to append two.
   */
  private loading: Promise<EdpireSdk> | null = null

  load(): Promise<EdpireSdk> {
    if (window.EdpireSDK) return Promise.resolve(window.EdpireSDK)
    if (this.loading) return this.loading

    this.loading = new Promise<EdpireSdk>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = EdpireSdkService.SRC
      script.async = true

      script.onload = () => {
        const sdk = window.EdpireSDK
        if (sdk) {
          resolve(sdk)
        } else {
          // The file arrived but defined no global. Almost always a Content
          // Security Policy that allowed the fetch and blocked the execution.
          this.loading = null
          reject(new Error('Edpire SDK loaded but window.EdpireSDK is undefined. Check your CSP script-src.'))
        }
      }

      script.onerror = () => {
        // Clear the cache so a later attempt can retry rather than being
        // handed back the rejected promise forever.
        this.loading = null
        reject(new Error(
          `Could not load the Edpire SDK from ${EdpireSdkService.SRC}. Offline, or a Content-Security-Policy ` +
          'without both https://edpire.com/sdk/ and https://cdn.jsdelivr.net in script-src.',
        ))
      }

      document.head.appendChild(script)
    })

    return this.loading
  }
}
