import { Handle, Position } from '@xyflow/react';
import type { DeptNodeData } from '../types';

interface DeptNodeProps {
  data: DeptNodeData;
}

export function DeptNode({ data }: DeptNodeProps) {
  const isRoot = data.nodeType === 'root';

  const getStyles = () => {
    if (isRoot) {
      return {
        bg: 'bg-gradient-to-br from-amber-100 to-orange-100',
        border: 'border-amber-400',
        text: 'text-amber-900',
        badge: 'bg-amber-200/80 text-amber-700',
      };
    }
    switch (data.level) {
      case 1:
        return {
          bg: 'bg-gradient-to-br from-blue-100 to-indigo-100',
          border: 'border-blue-400',
          text: 'text-blue-900',
          badge: 'bg-blue-200/80 text-blue-700',
        };
      case 2:
        return {
          bg: 'bg-gradient-to-br from-indigo-50 to-violet-100',
          border: 'border-indigo-400',
          text: 'text-indigo-900',
          badge: 'bg-indigo-200/80 text-indigo-700',
        };
      case 3:
        return {
          bg: 'bg-gradient-to-br from-purple-50 to-fuchsia-100',
          border: 'border-purple-400',
          text: 'text-purple-900',
          badge: 'bg-purple-200/80 text-purple-700',
        };
      default:
        return {
          bg: 'bg-gradient-to-br from-slate-50 to-gray-100',
          border: 'border-slate-400',
          text: 'text-slate-800',
          badge: 'bg-slate-200/80 text-slate-600',
        };
    }
  };

  const styles = getStyles();
  const hasChildren = data.childCount > 0;

  return (
    <div
      className={`
        px-4 py-2 shadow-md border-2 w-[200px] text-center
        transition-all duration-200 hover:shadow-lg
        ${hasChildren ? 'rounded-t-xl rounded-b-none border-b-0' : 'rounded-xl'}
        ${styles.bg} ${styles.border}
      `}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="w-2 h-2 !bg-slate-400 !border-2 !border-white"
      />

      <div className={`font-bold text-sm ${styles.text}`}>
        {data.name}
      </div>

      {data.childCount > 0 && (
        <div className={`
          inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-medium
          ${styles.badge}
        `}>
          {data.childCount}명
        </div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="w-2 h-2 !bg-slate-400 !border-2 !border-white"
      />
    </div>
  );
}
