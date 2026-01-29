import { Handle, Position } from '@xyflow/react';
import type { PersonNodeData } from '../types';

interface PersonNodeProps {
  data: PersonNodeData;
}

export function PersonNode({ data }: PersonNodeProps) {
  const isGhost = data.status === 'ghost';
  const isNew = data.status === 'new';
  const isConcurrent = data.isConcurrent;

  const getContainerStyle = () => {
    if (isGhost) {
      return 'bg-gray-100 border-gray-300 opacity-50';
    }
    if (isNew) {
      return 'bg-blue-50 border-blue-500 border-2';
    }
    if (isConcurrent) {
      return 'bg-purple-50 border-purple-400 border-2';
    }
    if (data.isLeader) {
      return 'bg-yellow-50 border-yellow-400';
    }
    return 'bg-white border-gray-300';
  };

  const getTextStyle = () => {
    if (isGhost) return 'text-gray-400 line-through';
    return 'text-gray-800';
  };

  // 직책 + 이름 조합 (컴팩트) + 겸직 표시
  const baseName = data.role ? `${data.role} ${data.name}` : data.name;
  const displayName = isConcurrent ? `${baseName}(겸직)` : baseName;

  return (
    <div
      className={`
        px-2 py-1 rounded-md shadow-sm border min-w-[80px] cursor-grab active:cursor-grabbing
        ${getContainerStyle()}
      `}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="w-1.5 h-1.5 !bg-gray-400"
      />

      {/* 상태 배지 (전출/NEW) */}
      {(isGhost || isNew) && (
        <div className="text-[9px] font-bold text-center mb-0.5">
          {isGhost && <span className="text-red-500">전출</span>}
          {isNew && <span className="text-blue-600">NEW</span>}
        </div>
      )}

      {/* 직책 + 이름 (한 줄) + 겸직 표시 */}
      <div className={`text-xs font-medium text-center truncate ${getTextStyle()}`}>
        {displayName}
      </div>

      {/* 직급 (작게) */}
      <div className={`text-[9px] text-center ${isGhost ? 'text-gray-300' : 'text-gray-400'} truncate`}>
        {data.rank}
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="w-1.5 h-1.5 !bg-gray-400"
      />
    </div>
  );
}
