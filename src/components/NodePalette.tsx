import { type CSSProperties, type DragEvent } from 'react'
import { listNodeDefinitions } from '../nodes/registry'
import { getTypeColor } from '../utils/color'
import { DRAG_MIME_TYPE } from './constants'

export interface NodePaletteProps {
  /** 点击某个节点类型时触发 */
  onAdd?: (nodeType: string) => void
}

/**
 * 节点面板：列出所有已注册的节点类型。
 * 点击直接添加到画布中间；也可以拖拽到画布上的指定位置。
 */
export function NodePalette({ onAdd }: NodePaletteProps) {
  const definitions = listNodeDefinitions()

  const handleDragStart = (event: DragEvent<HTMLButtonElement>, nodeType: string) => {
    event.dataTransfer.setData(DRAG_MIME_TYPE, nodeType)
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <aside className="dag-palette">
      <div className="dag-palette__title">节点</div>
      <div className="dag-palette__hint">点击添加，或拖到画布上</div>

      <div className="dag-palette__list">
        {definitions.map((definition) => (
          <button
            key={definition.type}
            type="button"
            className="dag-palette__item"
            style={{ '--dag-accent': getTypeColor(definition.type) } as CSSProperties}
            draggable
            onDragStart={(event) => handleDragStart(event, definition.type)}
            onClick={() => onAdd?.(definition.type)}
          >
            <span className="dag-palette__badge">{definition.label.slice(0, 1).toUpperCase()}</span>
            <span className="dag-palette__body">
              <span className="dag-palette__name">{definition.label}</span>
              <span className="dag-palette__desc">{definition.description ?? definition.type}</span>
            </span>
          </button>
        ))}
      </div>

      {definitions.length === 0 && <div className="dag-palette__empty">还没有注册任何节点类型</div>}
    </aside>
  )
}
