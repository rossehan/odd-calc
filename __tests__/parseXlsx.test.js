import { parseDateFromFilename, aggregateOrders } from '@/lib/parseXlsx'

describe('parseDateFromFilename', () => {
  test('YY.MM.DD format', () => {
    expect(parseDateFromFilename('26.01.05 한아원 발주서.xlsx')).toEqual({ year: 2026, month: 1, day: 5 })
  })

  test('MM.DD format (no year)', () => {
    expect(parseDateFromFilename('12.29 한아원 발주서.xlsx')).toEqual({ year: 2025, month: 12, day: 29 })
  })

  test('추가 file', () => {
    const result = parseDateFromFilename('26.02.02 한아원 추가 발주서.xlsx')
    expect(result).toEqual({ year: 2026, month: 2, day: 2, modifier: 'add' })
  })

  test('수정 file', () => {
    const result = parseDateFromFilename('26.02.06 한아원 발주서_수정.xlsx')
    expect(result).toEqual({ year: 2026, month: 2, day: 6, modifier: 'replace' })
  })

  test('(1) suffix ignored', () => {
    const result = parseDateFromFilename('26.04.21 한아원 발주서 (1).xlsx')
    expect(result).toEqual({ year: 2026, month: 4, day: 21 })
  })

  test('사무실용 suffix ignored', () => {
    const result = parseDateFromFilename('26.01.30 한아원 발주서_사무실용.xlsx')
    expect(result).toEqual({ year: 2026, month: 1, day: 30 })
  })

  test('returns null for unrecognized format', () => {
    expect(parseDateFromFilename('random-file.xlsx')).toBeNull()
  })
})

describe('aggregateOrders', () => {
  test('counts rows per month', () => {
    const files = [
      { filename: '26.01.05 한아원 발주서.xlsx', rowCount: 3 },
      { filename: '26.01.08 한아원 발주서.xlsx', rowCount: 5 },
      { filename: '26.02.10 한아원 발주서.xlsx', rowCount: 2 },
    ]
    const result = aggregateOrders(files)
    expect(result['2026-01']).toBe(8)
    expect(result['2026-02']).toBe(2)
  })

  test('수정 replaces same-day count', () => {
    const files = [
      { filename: '26.02.06 한아원 발주서.xlsx', rowCount: 3 },
      { filename: '26.02.06 한아원 발주서_수정.xlsx', rowCount: 5 },
    ]
    const result = aggregateOrders(files)
    expect(result['2026-02']).toBe(5)
  })

  test('추가 adds to same-day count', () => {
    const files = [
      { filename: '26.02.02 한아원 발주서.xlsx', rowCount: 3 },
      { filename: '26.02.02 한아원 추가 발주서.xlsx', rowCount: 2 },
    ]
    const result = aggregateOrders(files)
    expect(result['2026-02']).toBe(5)
  })
})
