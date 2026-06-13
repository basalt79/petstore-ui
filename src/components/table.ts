export interface Column<T> {
  key: string
  header: string
  render?: (row: T) => string
}

export function buildTable<T extends Record<string, unknown>>(
  columns: Column<T>[],
  rows: T[],
  options?: {
    emptyMessage?: string
  },
): string {
  const headers = columns
    .map(
      (col) =>
        `<th class="bg-white/15 px-4 py-3 text-left text-xs font-semibold text-white/60 uppercase tracking-wider first:rounded-tl-xl last:rounded-tr-xl">${col.header}</th>`,
    )
    .join('')

  let tbody: string
  if (rows.length === 0) {
    tbody = `<tbody><tr><td colspan="${columns.length}" class="px-4 py-12 text-center text-white/40">${options?.emptyMessage ?? 'No items found'}</td></tr></tbody>`
  } else {
    const bodyRows = rows
      .map((row) => {
        const cells = columns
          .map((col) => {
            const content = col.render
              ? col.render(row)
              : String(row[col.key] ?? '')
            return `<td class="px-4 py-3">${content}</td>`
          })
          .join('')
        return `<tr class="bg-white/5 hover:bg-white/10 transition-colors border-t border-white/5">${cells}</tr>`
      })
      .join('')
    tbody = `<tbody>${bodyRows}</tbody>`
  }

  return `<div class="overflow-x-auto rounded-xl"><table class="w-full text-sm text-white/80"><thead><tr>${headers}</tr></thead>${tbody}</table></div>`
}

export function buildTableSkeleton(columns: number, rows?: number): string {
  const rowCount = rows ?? 5
  const skeletonCell = `<td class="px-4 py-3"><div class="h-4 bg-white/10 rounded animate-pulse w-3/4"></div></td>`
  const skeletonRow = `<tr class="bg-white/5 border-t border-white/5">${skeletonCell.repeat(columns)}</tr>`

  const headers = Array.from({ length: columns })
    .map(
      () =>
        `<th class="bg-white/15 px-4 py-3 text-left text-xs font-semibold text-white/60 uppercase tracking-wider first:rounded-tl-xl last:rounded-tr-xl"><div class="h-3 bg-white/10 rounded animate-pulse w-1/2"></div></th>`,
    )
    .join('')

  return `<div class="overflow-x-auto rounded-xl"><table class="w-full text-sm text-white/80"><thead><tr>${headers}</tr></thead><tbody>${skeletonRow.repeat(rowCount)}</tbody></table></div>`
}

export function buildCardList<T extends Record<string, unknown>>(
  columns: Column<T>[],
  rows: T[],
  options?: { emptyMessage?: string },
): string {
  if (rows.length === 0) {
    return `<div class="flex flex-col gap-3"><div class="bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-4 text-center text-white/40">${options?.emptyMessage ?? 'No items found'}</div></div>`
  }

  const cards = rows
    .map((row) => {
      const fields = columns
        .map((col) => {
          const content = col.render ? col.render(row) : String(row[col.key] ?? '')
          return `<div class="flex justify-between items-start"><span class="text-white/50 text-xs">${col.header}</span><span class="text-white text-sm">${content}</span></div>`
        })
        .join('')
      return `<div class="bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-4 flex flex-col gap-2">${fields}</div>`
    })
    .join('')

  return `<div class="flex flex-col gap-3">${cards}</div>`
}
