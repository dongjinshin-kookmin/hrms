import type { PendingTransfer, TransferType } from '../types';

interface TransferModalProps {
  transfer: PendingTransfer;
  onSelect: (type: TransferType) => void;
  onCancel: () => void;
}

export function TransferModal({ transfer, onSelect, onCancel }: TransferModalProps) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl p-6 w-96 max-w-[90vw]">
        <h3 className="text-lg font-bold text-gray-800 mb-4">인사발령 유형 선택</h3>

        <div className="bg-gray-50 rounded-lg p-4 mb-4">
          <div className="text-sm text-gray-600 mb-2">
            <span className="font-medium">{transfer.personData.name}</span>
            <span className="text-gray-400 ml-1">({transfer.personData.rank})</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-red-500 bg-red-50 px-2 py-1 rounded font-medium">
              {transfer.fromDeptName}
            </span>
            <span className="text-gray-400">→</span>
            <span className="text-blue-600 bg-blue-50 px-2 py-1 rounded font-medium">
              {transfer.toDeptName}
            </span>
          </div>
        </div>

        <div className="space-y-3 mb-6">
          <button
            onClick={() => onSelect('move')}
            className="w-full p-4 border-2 border-gray-200 rounded-lg hover:border-blue-400 hover:bg-blue-50 transition-all text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-xl group-hover:bg-blue-200">
                🚀
              </div>
              <div>
                <div className="font-bold text-gray-800">부서 이동</div>
                <div className="text-xs text-gray-500">기존 부서에서 완전히 이동합니다</div>
              </div>
            </div>
          </button>

          <button
            onClick={() => onSelect('concurrent')}
            className="w-full p-4 border-2 border-gray-200 rounded-lg hover:border-purple-400 hover:bg-purple-50 transition-all text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center text-xl group-hover:bg-purple-200">
                👥
              </div>
              <div>
                <div className="font-bold text-gray-800">겸직 발령</div>
                <div className="text-xs text-gray-500">기존 부서에 유지하며 신규 부서에도 소속됩니다</div>
              </div>
            </div>
          </button>
        </div>

        <button
          onClick={onCancel}
          className="w-full py-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors text-sm"
        >
          취소
        </button>
      </div>
    </div>
  );
}
