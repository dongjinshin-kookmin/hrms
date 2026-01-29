import { Handle, Position, useReactFlow } from '@xyflow/react';
import type { PersonNodeData, PeopleGroupNodeData } from '../types';
import { isTemporaryEmployee, sortMembersByRank } from '../utils/transformData';

interface PeopleGroupNodeProps {
  data: PeopleGroupNodeData;
  id: string;
}

export function PeopleGroupNode({ data, id }: PeopleGroupNodeProps) {
  const { setNodes } = useReactFlow();

  if (data.members.length === 0) {
    return null;
  }

  // 실제 인원 계산 (ghost, retired 제외)
  const actualCount = data.members.filter(m => m.status !== 'ghost' && m.status !== 'retired').length;
  const originalCount = data.originalMemberCount;
  const diff = actualCount - originalCount;

  // 정규직과 비정규직 분리 후 각각 직급순 정렬
  const regularMembers = sortMembersByRank(
    data.members.filter(m => !isTemporaryEmployee(m.employmentType || '정규직'))
  );
  const temporaryMembers = sortMembersByRank(
    data.members.filter(m => isTemporaryEmployee(m.employmentType || '정규직'))
  );

  // 멤버 클릭 핸들러 - 선택 상태 토글
  const handleMemberClick = (member: PersonNodeData, e: React.MouseEvent) => {
    e.stopPropagation();

    // 선택 상태를 노드 데이터에 저장
    setNodes(nodes =>
      nodes.map(node => {
        if (node.id === id && node.data.nodeType === 'peopleGroup') {
          const groupData = node.data as PeopleGroupNodeData;
          return {
            ...node,
            data: {
              ...groupData,
              selectedMemberId: groupData.selectedMemberId === member.id ? undefined : member.id,
            },
          };
        }
        // 다른 그룹의 선택 해제
        if (node.data.nodeType === 'peopleGroup' && node.id !== id) {
          return {
            ...node,
            data: {
              ...node.data,
              selectedMemberId: undefined,
            },
          };
        }
        return node;
      })
    );
  };

  // 멤버 아이템 렌더링
  const renderMemberItem = (member: PersonNodeData, index: number, isTemporary: boolean = false) => {
    const displayName = member.role
      ? `${member.role} ${member.name}`
      : member.name;
    const isGhost = member.status === 'ghost';
    const isNew = member.status === 'new';
    const isRetired = member.status === 'retired';
    const isConcurrent = member.isConcurrent;
    const isSelected = data.selectedMemberId === member.id;

    return (
      <div
        key={`${id}-${member.id}-${index}`}
        data-person-id={member.id}
        data-is-concurrent={isConcurrent}
        onClick={(e) => handleMemberClick(member, e)}
        className={`
          px-2.5 py-2 rounded-lg border text-xs cursor-pointer
          transition-all duration-150 hover:shadow-md
          ${isSelected
            ? 'ring-2 ring-blue-500 border-blue-500 bg-gradient-to-r from-blue-50 to-blue-100 shadow-md'
            : isGhost
            ? 'bg-gray-100 border-gray-300 opacity-50'
            : isRetired
            ? 'bg-red-50 border-red-300 opacity-60'
            : isNew
            ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-400 shadow-sm'
            : isConcurrent
            ? 'bg-gradient-to-r from-purple-50 to-pink-50 border-purple-400 shadow-sm'
            : member.isLeader
            ? 'bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-400 shadow-sm'
            : isTemporary
            ? 'bg-slate-50 border-slate-300 border-dashed'
            : 'bg-white border-gray-200 hover:border-blue-400 hover:bg-blue-50/30'
          }
        `}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {/* 상태 배지 */}
            {isGhost && (
              <span className="shrink-0 px-1.5 py-0.5 text-[9px] font-semibold bg-red-100 text-red-600 rounded">
                전출
              </span>
            )}
            {isRetired && (
              <span className="shrink-0 px-1.5 py-0.5 text-[9px] font-semibold bg-red-100 text-red-600 rounded">
                퇴직
              </span>
            )}
            {isNew && (
              <span className="shrink-0 px-1.5 py-0.5 text-[9px] font-semibold bg-blue-100 text-blue-600 rounded">
                NEW
              </span>
            )}
            {isConcurrent && !isGhost && !isRetired && (
              <span className="shrink-0 px-1.5 py-0.5 text-[9px] font-semibold bg-purple-100 text-purple-600 rounded">
                겸직
              </span>
            )}

            {/* 이름 */}
            <span className={`font-medium truncate ${isGhost || isRetired ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
              {displayName}
            </span>
          </div>

          {/* 직급 */}
          <span className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded ${
            isGhost || isRetired
              ? 'text-gray-300 bg-gray-100'
              : member.isLeader
              ? 'text-amber-700 bg-amber-100/50'
              : 'text-gray-500 bg-gray-100'
          }`}>
            {member.rank}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-t-none rounded-b-xl shadow-lg border border-t-0 border-gray-200 w-[200px] overflow-hidden">
      <Handle
        type="target"
        position={Position.Top}
        className="!opacity-0 !w-0 !h-0"
      />

      {/* 인원 변동 표시 */}
      {diff !== 0 && (
        <div className="px-3 py-1.5 bg-gradient-to-r from-gray-50 to-slate-100 border-b border-gray-200 text-[11px] flex items-center justify-between">
          <span className="text-gray-500 font-medium">{originalCount}명</span>
          <span className="text-gray-300 mx-2">→</span>
          <span className={`font-semibold ${diff > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
            {actualCount}명
            <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] ${
              diff > 0 ? 'bg-emerald-100' : 'bg-red-100'
            }`}>
              {diff > 0 ? '+' : ''}{diff}
            </span>
          </span>
        </div>
      )}

      {/* 정규직 멤버 */}
      {regularMembers.length > 0 && (
        <div className="p-2 space-y-1.5">
          {regularMembers.map((member, index) => renderMemberItem(member, index, false))}
        </div>
      )}

      {/* 구분선 (텍스트 없이 선만) */}
      {temporaryMembers.length > 0 && regularMembers.length > 0 && (
        <div className="px-3 py-1">
          <div className="h-px bg-slate-300" />
        </div>
      )}

      {/* 비정규직 멤버 */}
      {temporaryMembers.length > 0 && (
        <div className={`p-2 space-y-1.5 ${regularMembers.length > 0 ? 'bg-slate-50/30' : ''}`}>
          {temporaryMembers.map((member, index) => renderMemberItem(member, index + regularMembers.length, true))}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="w-2 h-2 !bg-gray-400"
      />
    </div>
  );
}
