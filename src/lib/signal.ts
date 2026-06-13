// Reactive primitives: signal, effect, computed

type Subscriber = () => void

// The currently-executing effect, used for auto-tracking
let currentEffect: Subscriber | null = null

export function signal<T>(init: T): {
  get(): T
  set(v: T): void
  subscribe(fn: () => void): () => void
} {
  let value = init
  const subscribers = new Set<Subscriber>()

  function get(): T {
    if (currentEffect !== null) {
      subscribers.add(currentEffect)
    }
    return value
  }

  function set(v: T): void {
    value = v
    // Snapshot before iterating — guards against re-entrant set() calls
    for (const fn of [...subscribers]) {
      fn()
    }
  }

  function subscribe(fn: () => void): () => void {
    subscribers.add(fn)
    return () => subscribers.delete(fn)
  }

  return { get, set, subscribe }
}

export function effect(fn: () => void): () => void {
  let disposed = false

  function run(): void {
    if (disposed) return
    // Save and restore currentEffect for re-entrancy (nested effects)
    const prev = currentEffect
    currentEffect = run
    try {
      fn()
    } finally {
      currentEffect = prev
    }
  }

  run()

  return () => {
    disposed = true
  }
}

export function computed<T>(fn: () => T): { get(): T } {
  // A backing signal holds the latest derived value so outer effects
  // that call get() will subscribe to changes automatically.
  const backed = signal<T>(undefined as unknown as T)

  // lastValue tracked separately to avoid subscribing to `backed` inside the
  // effect (which would create a cycle).
  let lastValue: T
  let initialized = false

  effect(() => {
    // fn() reads from source signals — tracking happens here.
    const next = fn()
    if (!initialized || next !== lastValue) {
      initialized = true
      lastValue = next
      backed.set(next)
    }
  })

  return { get: () => backed.get() }
}
