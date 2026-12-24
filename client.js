/**
 * Client half of dsh-auto-expand-thinking.
 *
 * The Chat transcript renders every expandable label as a DisclosureRow
 * (`[data-disclosure-row]`): Think, Source code, Run command, read/search/edit,
 * questions, plans, context, system prompt, and other tool or chat rows. This
 * plugin watches the Chat flow and opens every loaded collapsed disclosure row,
 * including rows from history and new rows while a reply is streaming. A row the
 * reader collapses is left collapsed for the rest of the page visit: the plugin
 * only opens rows it has not been told to leave alone.
 *
 * Rows open one at a time on a short timer so the page can paint between
 * openings.
 */
window.__ModuleLoader__.load({
  id: 'dsh-auto-expand-thinking',
  factory() {
    'use strict'

    const CHAT_FLOW_SELECTOR = '[data-slot="conversation.chat.flow"]'
    const DISCLOSURE_ROW_SELECTOR = '[data-disclosure-row]'
    const RETRY_DELAY_MS = 250
    const EXPAND_INTERVAL_MS = 50
    const MAX_ATTEMPTS = 20

    function isElement(value) {
      return value !== null && typeof value === 'object' && value.nodeType === 1
    }

    function apply(ctx) {
      const suppressed = new WeakSet()
      const userAction = new WeakMap()
      const pending = new WeakSet()
      const attempts = new WeakMap()
      const queued = new WeakSet()
      const queue = []
      let scheduled = false
      let disposed = false
      let autoClicking = false
      let pumpTimer = null

      // A disclosure row either owns aria-expanded (clicking the whole row toggles
      // it) or uses a leading toggle button that carries aria-expanded.
      function disclosureTarget(control) {
        if (control.hasAttribute('aria-expanded')) return control
        for (const child of control.children) {
          if (child.tagName === 'BUTTON' && child.hasAttribute('aria-expanded')) return child
        }
        return null
      }

      function stateOf(control) {
        const target = disclosureTarget(control)
        return target === null ? null : target.getAttribute('aria-expanded')
      }

      function canOpen(control) {
        return control.isConnected
          && stateOf(control) === 'false'
          && !suppressed.has(control)
          && !userAction.has(control)
      }

      function schedule() {
        if (disposed || scheduled) return
        scheduled = true
        queueMicrotask(() => {
          scheduled = false
          if (!disposed) scan()
        })
      }

      function enqueue(control, front) {
        if (disposed || queued.has(control) || pending.has(control)) return
        if (!canOpen(control)) return
        if ((attempts.get(control) || 0) >= MAX_ATTEMPTS) return
        queued.add(control)
        if (front === true) queue.unshift(control)
        else queue.push(control)
        pump()
      }

      function pump() {
        if (disposed || pumpTimer !== null) return
        let control = null
        while (queue.length > 0) {
          const candidate = queue.shift()
          queued.delete(candidate)
          if (!canOpen(candidate)) continue
          control = candidate
          break
        }
        if (control === null) return
        attempt(control)
        if (queue.length > 0) {
          pumpTimer = window.setTimeout(() => {
            pumpTimer = null
            pump()
          }, EXPAND_INTERVAL_MS)
        }
      }

      function attempt(control) {
        if (disposed || pending.has(control) || suppressed.has(control) || !canOpen(control)) return
        const target = disclosureTarget(control)
        if (target === null || target.getAttribute('aria-expanded') !== 'false') return
        const tried = attempts.get(control) || 0
        if (tried >= MAX_ATTEMPTS) return
        attempts.set(control, tried + 1)
        pending.add(control)
        autoClicking = true
        try {
          target.click()
        } catch (error) {
          // A failed click is retried below until the attempt cap.
        } finally {
          autoClicking = false
        }
        window.setTimeout(() => {
          if (disposed) return
          pending.delete(control)
          if (!control.isConnected || suppressed.has(control) || userAction.has(control)) return
          if (stateOf(control) !== 'true') enqueue(control)
        }, RETRY_DELAY_MS)
      }

      function scan() {
        if (disposed) return
        const controls = document.querySelectorAll(CHAT_FLOW_SELECTOR + ' ' + DISCLOSURE_ROW_SELECTOR)
        for (const control of controls) {
          const state = stateOf(control)
          if (state === 'true') {
            pending.delete(control)
            attempts.delete(control)
            continue
          }
          if (state !== 'false') continue
          if (suppressed.has(control) || userAction.has(control)) continue
          enqueue(control, control.closest('[data-state="running"]') !== null)
        }
      }

      function onUserToggle(event) {
        if (autoClicking) return
        const target = event.target
        if (!isElement(target) || typeof target.closest !== 'function') return
        const control = target.closest(DISCLOSURE_ROW_SELECTOR)
        if (control === null || control.closest(CHAT_FLOW_SELECTOR) === null) return
        const state = stateOf(control)
        if (state !== 'true' && state !== 'false') return
        // Wait for the app's handler, then remember only an actual state change:
        // clicking a link or action inside an open row must not count as collapsing it.
        userAction.set(control, state)
        window.setTimeout(() => {
          if (disposed || userAction.get(control) === undefined) return
          userAction.delete(control)
          const now = stateOf(control)
          if (now === state) { schedule(); return }
          if (now === 'false') suppressed.add(control)
          else if (now === 'true') suppressed.delete(control)
          schedule()
        }, 0)
      }

      function onUserKeydown(event) {
        if (event.key !== 'Enter' && event.key !== ' ') return
        onUserToggle(event)
      }

      function start() {
        const observer = new MutationObserver(schedule)
        observer.observe(document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['aria-expanded', 'data-state'],
        })
        document.addEventListener('click', onUserToggle, true)
        document.addEventListener('keydown', onUserKeydown, true)
        scan()
        return () => {
          disposed = true
          if (pumpTimer !== null) { window.clearTimeout(pumpTimer); pumpTimer = null }
          queue.length = 0
          observer.disconnect()
          document.removeEventListener('click', onUserToggle, true)
          document.removeEventListener('keydown', onUserKeydown, true)
        }
      }

      ctx.effect(start, 'auto-expand-thinking: open Chat disclosure labels')
    }

    return { inject: [], apply }
  },
})