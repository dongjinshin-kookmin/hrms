import type { TransferRecord } from '../types';

interface ChangesPanelProps {
  transfers: TransferRecord[];
  onUndo: (index: number) => void;
  onClearAll: () => void;
}

export function ChangesPanel({ transfers, onUndo, onClearAll }: ChangesPanelProps) {
  const moveCount = transfers.filter(t => t.type === 'move').length;
  const concurrentCount = transfers.filter(t => t.type === 'concurrent').length;
  const releaseCount = transfers.filter(t => t.type === 'concurrent_release').length;

  if (transfers.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-md p-4">
        <h3 className="font-bold text-gray-700 mb-3 flex items-center gap-2 text-sm">
          <span>📋</span>
          변경 사항
        </h3>
        <div className="text-xs text-gray-400 text-center py-4">
          직원을 드래그하여<br/>다른 부서로 이동해보세요
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-3 max-h-[500px] overflow-y-auto">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-gray-700 flex items-center gap-2 text-sm">
          <span>📋</span>
          변경 사항
        </h3>
        <button
          onClick={onClearAll}
          className="text-[10px] text-red-500 hover:text-red-700 hover:bg-red-50 px-2 py-1 rounded"
        >
          전체 초기화
        </button>
      </div>

      {/* 요약 */}
      <div className="flex gap-2 mb-3 text-[10px] flex-wrap">
        {moveCount > 0 && (
          <span className="bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full">
            이동 {moveCount}건
          </span>
        )}
        {concurrentCount > 0 && (
          <span className="bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full">
            겸직 {concurrentCount}건
          </span>
        )}
        {releaseCount > 0 && (
          <span className="bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full">
            해제 {releaseCount}건
          </span>
        )}
      </div>

      <div className="space-y-2">
        {transfers.map((transfer, index) => (
          <div
            key={`${transfer.personId}-${transfer.timestamp.getTime()}`}
            className={`border rounded-lg p-2 text-xs ${
              transfer.type === 'concurrent'
                ? 'border-purple-200 bg-purple-50'
                : transfer.type === 'concurrent_release'
                ? 'border-orange-200 bg-orange-50'
                : 'border-gray-200 bg-gray-50'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="font-medium text-gray-800 flex items-center gap-1">
                {transfer.type === 'concurrent' && (
                  <span className="text-purple-500">👥</span>
                )}
                {transfer.type === 'move' && (
                  <span className="text-blue-500">🚀</span>
                )}
                {transfer.type === 'concurrent_release' && (
                  <span className="text-orange-500">🔓</span>
                )}
                {transfer.personName}
                {transfer.rank && (
                  <span className="text-[10px] text-gray-400">
                    ({transfer.rank})
                  </span>
                )}
              </div>
              <button
                onClick={() => onUndo(index)}
                className="text-[10px] text-gray-400 hover:text-red-500 px-1"
              >
                취소
              </button>
            </div>
            {transfer.type === 'concurrent_release' ? (
              <div className="text-[10px] text-orange-600">
                겸직 해제
              </div>
            ) : (
              <div className="flex items-center gap-1 text-[10px]">
                <span className="text-red-500 bg-red-50 px-1.5 py-0.5 rounded truncate max-w-[80px]">
                  {transfer.fromDeptName}
                </span>
                <span className="text-gray-400">→</span>
                <span className="text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded truncate max-w-[80px]">
                  {transfer.toDeptName}
                </span>
                {transfer.type === 'concurrent' && (
                  <span className="text-purple-500 text-[9px]">(겸직)</span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
