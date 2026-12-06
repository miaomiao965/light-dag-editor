/**
 * 根据节点类型生成一个固定的颜色：同一个类型永远得到同一个颜色，
 * 不同类型大概率不同色。用于节点图标和小地图。
 */
export function getTypeColor(type: string): string {
  let hash = 7
  for (let index = 0; index < type.length; index++) {
    hash = (hash * 31 + type.charCodeAt(index)) >>> 0
  }
  const hue = hash % 360
  const saturation = 30 + (hash % 35) // 30% ~ 64%，避免颜色过艳
  return `hsl(${hue} ${saturation}% 42%)`
}
