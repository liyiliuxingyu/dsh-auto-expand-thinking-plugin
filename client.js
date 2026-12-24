/**
 * Client half of dsh-auto-expand-thinking.
 *
 * Chat renders each Think block (`data-variant="think"`), program source row
 * (`data-variant="code"`, labelled "Source code" / "源代码") and run-command row
 * (`data-variant="bash"`, labelled "Run command" / "运行命令") as a disclosure row
 * that starts collapsed. This plugin watches the page and activates the
 * disclosure row of every loaded collapsed row of those kinds, including rows
 * from history and new rows while a reply is streaming. A row the reader
 * collapses is left collapsed for the rest of the page visit: the plugin only
 * opens rows it has not been told to leave alone.
 *
 * Rows open one at a time on a short timer so the page can paint between
 * openings.
 */
window.__ModuleLoader__.load({
  id: 'dsh-auto-expand-thinking',
  factory() {
    'use strict'

    const AUTO_OPEN_ROW_SELECTOR = '[data-variant="think"], [data-variant="code"], [data-variant="bash"], [data-program-call]'
    const DISCLOSURE_ROW_SELECTOR = '[data-disclosure-row]'
    const RETRY_DELAY_MS = 250
    const EXPAND_INTERVAL_MS = 50
    const MAX_ATTEMPTS = 20

    function isElement(value) {
      return value !== null && typeof value === 'object' && value.nodeType === 1
    }

    function apply(ctx) {
      const suppressed = new WeakSet()
      const pending = new WeakSet()
      const attempts = new WeakMap()
      const queued = new WeakSet()
      const queue = []
      let scheduled = false
      let disposed = false
      let autoClicking = false
      let pumpTimer = null

      function isOpen(row) {
        if (row.hasAttribute('data-expanded')) return true
        const control = row.querySelector(DISCLOSURE_ROW_SELECTOR)
        return control !== null && control.getAttribute('aria-expanded') === 'true'
      }

      function canOpen(row) {
        return row.isConnected
          && !isOpen(row)
          && !suppressed.has(row)
      }

      function schedule() {
        if (disposed || scheduled) return
        scheduled = true
        queueMicrotask(() => {
          scheduled = false
          if (!disposed) scan()
        })
      }

      function enqueue(row, front) {
        if (disposed || queued.has(row) || pending.has(row)) return
        if (!canOpen(row)) return
        if ((attempts.get(row) || 0) >= MAX_ATTEMPTS) return
        const control = row.querySelector(DISCLOSURE_ROW_SELECTOR)
        if (control === null || control.getAttribute('aria-expanded') !== 'false') return
        queued.add(row)
        if (front === true) queue.unshift(row)
        else queue.push(row)
        pump()
      }

      function pump() {
        if (disposed || pumpTimer !== null) return
        let row = null
        while (queue.length > 0) {
          const candidate = queue.shift()
          queued.delete(candidate)
          if (!canOpen(candidate)) continue
          row = candidate
          break
        }
        if (row === null) return
        attempt(row)
        if (queue.length > 0) {
          pumpTimer = window.setTimeout(() => {
            pumpTimer = null
            pump()
          }, EXPAND_INTERVAL_MS)
        }
      }

      function attempt(row) {
        if (disposed || pending.has(row) || suppressed.has(row) || !canOpen(row)) return
        const control = row.querySelector(DISCLOSURE_ROW_SELECTOR)
        if (control === null || control.getAttribute('aria-expanded') !== 'false') return
        const tried = attempts.get(row) || 0
        if (tried >= MAX_ATTEMPTS) return
        attempts.set(row, tried + 1)
        pending.add(row)
        autoClicking = true
        try {
          control.click()
        } catch (error) {
          // A failed click is retried below until the attempt cap.
        } finally {
          autoClicking = false
        }
        window.setTimeout(() => {
          if (disposed) return
          pending.delete(row)
          if (!row.isConnected || suppressed.has(row)) return
          if (!isOpen(row)) enqueue(row)
        }, RETRY_DELAY_MS)
      }

      function scan() {
        if (disposed) return
        const rows = document.querySelectorAll(AUTO_OPEN_ROW_SELECTOR)
        for (const row of rows) {
          if (isOpen(row)) {
            pending.delete(row)
            attempts.delete(row)
            continue
          }
          if (suppressed.has(row)) continue
          enqueue(row, row.getAttribute('data-state') === 'running')
        }
      }

      function onUserToggle(event) {
        if (autoClicking) return
        const target = event.target
        if (!isElement(target) || typeof target.closest !== 'function') return
        const control = target.closest(DISCLOSURE_ROW_SELECTOR)
        if (control === null) return
        const row = control.closest(AUTO_OPEN_ROW_SELECTOR)
        if (row === null) return
        // The click or key press toggles the row after this capture listener runs.
        // Remember a reader's close so the scan does not reopen that row.
        if (control.getAttribute('aria-expanded') === 'true') suppressed.add(row)
        else suppressed.delete(row)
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
          attributeFilter: ['data-expanded', 'data-state', 'aria-expanded'],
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

      ctx.effect(start, 'auto-expand-thinking: open Think, source and command disclosures')
    }

    return { inject: [], apply }
  },
})