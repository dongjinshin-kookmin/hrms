import { useRef } from 'react';
import Papa from 'papaparse';
import type { RawPersonData } from '../types';

interface FileUploadProps {
  onDataLoad: (data: RawPersonData[]) => void;
}

export function FileUpload({ onDataLoad }: FileUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse<RawPersonData>(file, {
      header: true,
      skipEmptyLines: true,
      encoding: 'UTF-8',
      complete: (results) => {
        // 필수 컬럼 검증
        const requiredCols = ['사번', '성명', '직급', '보직/직책', '부서1'];
        const headers = results.meta.fields || [];
        const missingCols = requiredCols.filter(col => !headers.includes(col));

        if (missingCols.length > 0) {
          alert(`필수 컬럼이 누락되었습니다: ${missingCols.join(', ')}`);
          return;
        }

        // 데이터 정제
        const cleanData = results.data
          .filter(row => row.사번 && row.성명 && row.부서1)
          .map(row => ({
            사번: String(row.사번 || '').trim(),
            성명: String(row.성명 || '').trim(),
            직급: String(row.직급 || '').trim(),
            '보직/직책': String(row['보직/직책'] || '').trim(),
            직종: String(row.직종 || '').trim(),
            부서1: String(row.부서1 || '').trim(),
            부서2: String(row.부서2 || '').trim(),
            부서3: String(row.부서3 || '').trim(),
            부서4: String(row.부서4 || '').trim(),
          }));

        if (cleanData.length === 0) {
          alert('유효한 데이터가 없습니다.');
          return;
        }

        onDataLoad(cleanData);

        // 파일 입력 초기화
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      },
      error: (error) => {
        alert(`파일 파싱 오류: ${error.message}`);
      },
    });
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.txt"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        onClick={handleClick}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white text-xs font-medium rounded-lg transition-colors"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
        CSV 업로드
      </button>
    </>
  );
}
