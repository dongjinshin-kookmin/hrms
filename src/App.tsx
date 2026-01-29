import { OrgChart } from './components/OrgChart';

function App() {
  return (
    <div className="w-screen h-screen flex flex-col bg-slate-100">
      {/* 헤더 */}
      <header className="bg-white shadow-sm px-4 py-2 flex-shrink-0">
        <h1 className="text-lg font-bold text-gray-800">
          국민대학교 인사발령 시뮬레이션
        </h1>
        <p className="text-xs text-gray-500">
          직원을 드래그하여 부서 이동 또는 겸직 발령을 시뮬레이션하세요
        </p>
      </header>

      {/* 범례 */}
      <div className="bg-white shadow-sm px-4 py-1.5 flex gap-4 items-center flex-shrink-0 border-t text-[10px]">
        <span className="font-medium text-gray-500">범례:</span>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-amber-200 border border-amber-500"></span>
          <span className="text-gray-500">본부</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-blue-200 border border-blue-400"></span>
          <span className="text-gray-500">부서</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-yellow-100 border border-yellow-400"></span>
          <span className="text-gray-500">👑리더</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-white border border-gray-300"></span>
          <span className="text-gray-500">직원</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-gray-200 opacity-50"></span>
          <span className="text-red-400">전출</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-blue-100 border-2 border-blue-500"></span>
          <span className="text-blue-500">NEW</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-purple-100 border-2 border-purple-400"></span>
          <span className="text-purple-500">겸직</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-4 border-t border-dashed border-red-400"></span>
          <span className="text-gray-500">이동</span>
        </div>
      </div>

      {/* 조직도 */}
      <main className="flex-1 overflow-hidden">
        <OrgChart />
      </main>
    </div>
  );
}

export default App;
