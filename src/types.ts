export type NodeType = 'root' | 'dept' | 'person';
export type TransferStatus = 'ghost' | 'new' | 'concurrent' | 'retired' | undefined;
export type TransferType = 'move' | 'concurrent' | 'concurrent_release' | 'new_hire' | 'retire'; // 이동, 겸직, 겸직해제, 신규입사, 퇴직
export type EmploymentType = '정규직' | '임시직' | '계약직' | '파견직' | string; // 직종

// CSV 원본 데이터 타입
export interface RawPersonData {
  사번: string;
  성명: string;
  직급: string;
  '보직/직책': string;
  직종?: string; // 정규직, 임시직, 계약직 등
  부서1: string;
  부서2: string;
  부서3: string;
  부서4: string;
}

// 처리된 직원 데이터
export interface PersonData {
  id: string;
  name: string;
  rank: string;
  role: string;
  employmentType: EmploymentType; // 직종: 정규직, 임시직 등
  departmentPath: string[];
  isLeader: boolean;
  isConcurrent?: boolean; // 겸직 여부
}

// 부서 노드 데이터
export interface DeptNodeData extends Record<string, unknown> {
  label: string;
  name: string;
  nodeType: 'root' | 'dept';
  level: number;
  childCount: number;
}

// 직원 노드 데이터
export interface PersonNodeData extends Record<string, unknown> {
  label: string;
  id: string;
  name: string;
  rank: string;
  role: string;
  employmentType: EmploymentType; // 직종: 정규직, 임시직 등
  nodeType: 'person';
  isLeader: boolean;
  status?: TransferStatus;
  originalDeptId?: string;
  originalDeptName?: string;
  isConcurrent?: boolean; // 겸직 여부
}

// 부서원 그룹 노드 데이터
export interface PeopleGroupNodeData extends Record<string, unknown> {
  label: string;
  nodeType: 'peopleGroup';
  deptId: string;
  members: PersonNodeData[];
  selectedMemberId?: string; // 선택된 멤버 ID
  originalMemberCount: number; // 원래 인원 수
}

// 통합 노드 데이터 타입
export type CustomNodeData = DeptNodeData | PersonNodeData | PeopleGroupNodeData;

// 인사 이동 기록
export interface TransferRecord {
  personId: string;
  personName: string;
  rank: string;
  fromDeptId: string;
  fromDeptName: string;
  toDeptId: string;
  toDeptName: string;
  timestamp: Date;
  type: TransferType; // 이동, 겸직, 겸직해제
  // 겸직 해제 시 복구를 위한 데이터
  removedNodes?: unknown[];
  removedEdges?: unknown[];
}

// 드래그 드롭 후 선택을 위한 정보
export interface PendingTransfer {
  nodeId: string;
  personData: PersonNodeData;
  fromDeptId: string;
  fromDeptName: string;
  toDeptId: string;
  toDeptName: string;
  position: { x: number; y: number };
}
