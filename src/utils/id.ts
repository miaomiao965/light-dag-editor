let counter = 0

/**
 * 生成一个简短的唯一 id，例如 n_lx3k9a01。
 * 同一毫秒内靠自增序号区分，不同毫秒靠时间戳区分。
 */
export function createId(prefix: string): string {
  counter = (counter + 1) % 1296 // 36 * 36，两位 36 进制
  const time = Date.now().toString(36)
  const seq = counter.toString(36).padStart(2, '0')
  return `${prefix}_${time}${seq}`
}
