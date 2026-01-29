import type { Node, Edge } from '@xyflow/react';
import dagre from 'dagre';
import type { RawPersonData, CustomNodeData, DeptNodeData, PersonNodeData, PersonData, PeopleGroupNodeData } from '../types';

// 노드 크기 정의 (부서와 그룹 노드 너비 동일)
const NODE_WIDTH = 200; // 부서와 그룹 노드 공통 너비 (겸직 배지 등을 위해 넉넉하게)
const DEPT_NODE_WIDTH = NODE_WIDTH;
const DEPT_NODE_HEIGHT = 55;
const PERSON_NODE_WIDTH = 100;
const PERSON_NODE_HEIGHT = 40;
const GROUP_NODE_WIDTH = NODE_WIDTH;
const GROUP_NODE_BASE_HEIGHT = 20;
const GROUP_NODE_MEMBER_HEIGHT = 42; // 카드 높이 + 간격
const GROUP_NODE_SEPARATOR_HEIGHT = 16; // 구분선 높이

// 직급 순서 (높은 순)
const RANK_ORDER: Record<string, number> = {
  '선임실장': 1,
  '실장': 2,
  '부장': 3,
  '차장': 4,
  '과장': 5,
  '대리': 6,
  '직원(8급)': 7,
  '직원(9급)': 8,
};

// 직급 목록 (UI 선택용)
export const RANK_OPTIONS = [
  '선임실장',
  '실장',
  '부장',
  '차장',
  '과장',
  '대리',
  '직원(8급)',
  '직원(9급)',
];

// 직종 순서 (정규직 우선, 임시직/계약직 등은 하단)
const EMPLOYMENT_TYPE_ORDER: Record<string, number> = {
  '정규직': 1,
  '무기계약직': 2,
  '계약직': 3,
  '파견직': 4,
  '임시직': 5,
};

// 임시직 여부 확인 (정규직이 아닌 경우)
export function isTemporaryEmployee(employmentType: string): boolean {
  const type = employmentType?.trim() || '정규직';
  return type !== '정규직' && type !== '';
}

// 부서 경로 생성
function getDepartmentPath(row: RawPersonData): string[] {
  const path: string[] = [];
  if (row.부서1) path.push(row.부서1);
  if (row.부서2) path.push(row.부서2);
  if (row.부서3) path.push(row.부서3);
  if (row.부서4) path.push(row.부서4);
  return path;
}

// 부서 ID 생성 (경로 기반)
function getDeptId(path: string[]): string {
  return path.join('_').replace(/\s+/g, '-');
}

// 직원 정렬 함수 (정규직 우선, 리더 우선, 직급 순, 가나다순, 임시직 하단)
export function sortPersonnel(personnel: PersonData[]): PersonData[] {
  return [...personnel].sort((a, b) => {
    // 1. 직종 순 (정규직 우선, 임시직/계약직 등은 하단)
    const empTypeA = EMPLOYMENT_TYPE_ORDER[a.employmentType] ?? 99;
    const empTypeB = EMPLOYMENT_TYPE_ORDER[b.employmentType] ?? 99;
    if (empTypeA !== empTypeB) return empTypeA - empTypeB;

    // 2. 리더 우선
    if (a.isLeader && !b.isLeader) return -1;
    if (!a.isLeader && b.isLeader) return 1;

    // 3. 직급 순
    const rankA = RANK_ORDER[a.rank] ?? 99;
    const rankB = RANK_ORDER[b.rank] ?? 99;
    if (rankA !== rankB) return rankA - rankB;

    // 4. 이름 가나다순
    return a.name.localeCompare(b.name, 'ko');
  });
}

// PersonNodeData 정렬 함수
export function sortPersonNodes(nodes: Node<PersonNodeData>[]): Node<PersonNodeData>[] {
  return [...nodes].sort((a, b) => {
    const dataA = a.data;
    const dataB = b.data;

    // 1. 리더 우선
    if (dataA.isLeader && !dataB.isLeader) return -1;
    if (!dataA.isLeader && dataB.isLeader) return 1;

    // 2. 직급 순
    const rankA = RANK_ORDER[dataA.rank] ?? 99;
    const rankB = RANK_ORDER[dataB.rank] ?? 99;
    if (rankA !== rankB) return rankA - rankB;

    // 3. 이름 가나다순
    return dataA.name.localeCompare(dataB.name, 'ko');
  });
}

// PersonNodeData 배열 정렬 함수 (그룹 노드 멤버 정렬용)
export function sortMembersByRank(members: PersonNodeData[]): PersonNodeData[] {
  return [...members].sort((a, b) => {
    // 1. ghost/retired 상태는 맨 뒤로
    const aIsInactive = a.status === 'ghost' || a.status === 'retired';
    const bIsInactive = b.status === 'ghost' || b.status === 'retired';
    if (aIsInactive && !bIsInactive) return 1;
    if (!aIsInactive && bIsInactive) return -1;

    // 2. 리더 우선
    if (a.isLeader && !b.isLeader) return -1;
    if (!a.isLeader && b.isLeader) return 1;

    // 3. 직급 순
    const rankA = RANK_ORDER[a.rank] ?? 99;
    const rankB = RANK_ORDER[b.rank] ?? 99;
    if (rankA !== rankB) return rankA - rankB;

    // 4. 이름 가나다순
    return a.name.localeCompare(b.name, 'ko');
  });
}

// CSV 데이터를 React Flow 노드와 엣지로 변환
export function processData(rawData: RawPersonData[]): {
  nodes: Node<CustomNodeData>[];
  edges: Edge[];
  deptMap: Map<string, string>; // deptId -> deptName
} {
  const nodes: Node<CustomNodeData>[] = [];
  const edges: Edge[] = [];
  const deptSet = new Map<string, { name: string; parentId: string | null; level: number }>();
  const deptPersonnel = new Map<string, PersonData[]>();
  const deptMap = new Map<string, string>();

  // 동일 인물이 여러 부서에 있는지 확인하기 위한 맵
  const personDeptCount = new Map<string, string[]>(); // 사번 -> 부서ID 배열

  // 1. 모든 부서 경로와 직원 정보 수집 (1차 패스: 부서 카운트)
  rawData.forEach((row) => {
    const path = getDepartmentPath(row);
    const leafDeptId = getDeptId(path);

    if (!personDeptCount.has(row.사번)) {
      personDeptCount.set(row.사번, []);
    }
    personDeptCount.get(row.사번)!.push(leafDeptId);
  });

  // 2. 모든 부서 경로와 직원 정보 수집 (2차 패스: 실제 데이터 구성)
  rawData.forEach((row) => {
    const path = getDepartmentPath(row);

    // 부서 계층 등록
    for (let i = 0; i < path.length; i++) {
      const currentPath = path.slice(0, i + 1);
      const deptId = getDeptId(currentPath);
      const parentPath = i > 0 ? path.slice(0, i) : null;
      const parentId = parentPath ? getDeptId(parentPath) : null;

      if (!deptSet.has(deptId)) {
        deptSet.set(deptId, {
          name: path[i],
          parentId,
          level: i,
        });
        deptMap.set(deptId, path[i]);
      }
    }

    // 직원을 가장 하위 부서에 배치
    const leafDeptId = getDeptId(path);
    const deptList = personDeptCount.get(row.사번) ?? [];
    const isConcurrent = deptList.length > 1; // 여러 부서에 소속된 경우 겸직

    const person: PersonData = {
      id: row.사번,
      name: row.성명,
      rank: row.직급,
      role: row['보직/직책'],
      employmentType: row.직종?.trim() || '정규직', // 직종 (없으면 정규직으로 기본값)
      departmentPath: path,
      isLeader: row['보직/직책'].trim() !== '',
      isConcurrent,
    };

    if (!deptPersonnel.has(leafDeptId)) {
      deptPersonnel.set(leafDeptId, []);
    }
    deptPersonnel.get(leafDeptId)!.push(person);
  });

  // 2. 부서 노드 생성
  deptSet.forEach((dept, deptId) => {
    const childCount = deptPersonnel.get(deptId)?.length ?? 0;

    const nodeData: DeptNodeData = {
      label: dept.name,
      name: dept.name,
      nodeType: dept.level === 0 ? 'root' : 'dept',
      level: dept.level,
      childCount,
    };

    nodes.push({
      id: deptId,
      type: 'deptNode',
      position: { x: 0, y: 0 },
      data: nodeData,
    });

    // 부서 간 엣지 (단일 곡선으로 깔끔하게)
    // 부모 부서에 인원이 있으면 그룹 노드에서 연결선이 나감
    if (dept.parentId) {
      const parentHasPeople = (deptPersonnel.get(dept.parentId)?.length ?? 0) > 0;
      const edgeSource = parentHasPeople ? `group-${dept.parentId}` : dept.parentId;

      edges.push({
        id: `e-${dept.parentId}-${deptId}`,
        source: edgeSource,
        target: deptId,
        type: 'bezier',
        style: { stroke: '#94a3b8', strokeWidth: 1.5 },
      });
    }
  });

  // 3. 부서별 직원 그룹 노드 생성
  deptPersonnel.forEach((personnel, deptId) => {
    if (personnel.length === 0) return;

    const sorted = sortPersonnel(personnel);
    const groupNodeId = `group-${deptId}`;

    // 멤버 데이터 생성
    const members: PersonNodeData[] = sorted.map(person => ({
      label: person.name,
      id: person.id,
      name: person.name,
      rank: person.rank,
      role: person.role,
      employmentType: person.employmentType,
      nodeType: 'person' as const,
      isLeader: person.isLeader,
      status: undefined,
      isConcurrent: person.isConcurrent,
    }));

    const groupNodeData: PeopleGroupNodeData = {
      label: `${deptId}-members`,
      nodeType: 'peopleGroup',
      deptId,
      members,
      originalMemberCount: members.length,
    };

    nodes.push({
      id: groupNodeId,
      type: 'peopleGroupNode',
      position: { x: 0, y: 0 },
      data: groupNodeData,
      draggable: false,
    });

    // 부서 -> 그룹 노드 연결 (레이아웃용, 보이지 않음)
    edges.push({
      id: `e-${deptId}-${groupNodeId}`,
      source: deptId,
      target: groupNodeId,
      type: 'smoothstep',
      style: { stroke: 'transparent' },
    });
  });

  return { nodes, edges, deptMap };
}

// 노드 크기 계산
function getNodeSize(node: Node<CustomNodeData>): { width: number; height: number } {
  if (node.data.nodeType === 'person') {
    return { width: PERSON_NODE_WIDTH, height: PERSON_NODE_HEIGHT };
  }
  if (node.data.nodeType === 'peopleGroup') {
    const groupData = node.data as PeopleGroupNodeData;
    const memberCount = groupData.members.length;

    // 정규직/비정규직 구분이 있으면 구분선 높이 추가
    const hasRegular = groupData.members.some(m => !isTemporaryEmployee(m.employmentType || '정규직'));
    const hasTemporary = groupData.members.some(m => isTemporaryEmployee(m.employmentType || '정규직'));
    const separatorHeight = (hasRegular && hasTemporary) ? GROUP_NODE_SEPARATOR_HEIGHT : 0;

    return {
      width: GROUP_NODE_WIDTH,
      height: GROUP_NODE_BASE_HEIGHT + memberCount * GROUP_NODE_MEMBER_HEIGHT + separatorHeight,
    };
  }
  return { width: DEPT_NODE_WIDTH, height: DEPT_NODE_HEIGHT };
}

// 서브트리에 속한 모든 노드 ID 찾기
function getSubtreeNodeIds(rootId: string, edges: Edge[]): Set<string> {
  const nodeIds = new Set<string>([rootId]);
  const queue = [rootId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    edges.forEach(edge => {
      if (edge.source === currentId && !nodeIds.has(edge.target)) {
        nodeIds.add(edge.target);
        queue.push(edge.target);
      }
    });
  }

  return nodeIds;
}

// 부모-자식 관계 맵 생성
function buildParentChildMap(edges: Edge[]): Map<string, string[]> {
  const childrenMap = new Map<string, string[]>();
  edges.forEach(edge => {
    if (!childrenMap.has(edge.source)) {
      childrenMap.set(edge.source, []);
    }
    childrenMap.get(edge.source)!.push(edge.target);
  });
  return childrenMap;
}

// Dagre를 사용하여 TB 레이아웃 적용 (최상위 조직은 세로 배치, 단일 자식은 부모 아래 정렬)
export function applyDagreLayout(
  nodes: Node<CustomNodeData>[],
  edges: Edge[]
): Node<CustomNodeData>[] {
  // 최상위 노드 찾기 (level 0 = root, 부모가 없는 노드)
  const rootNodes = nodes.filter(n => {
    if (n.data.nodeType === 'root') return true;
    if (n.data.nodeType === 'dept') {
      const deptData = n.data as DeptNodeData;
      // level 0이거나, 부모 엣지가 없는 부서
      if (deptData.level === 0) return true;
    }
    return false;
  });

  // 각 최상위 노드의 서브트리를 개별적으로 레이아웃
  const nodePositions = new Map<string, { x: number; y: number; width: number; height: number }>();
  let currentY = 0;
  const SUBTREE_GAP = 60; // 서브트리 간 간격
  const VERTICAL_GAP = 60; // 부모-자식 간 세로 간격 (통일, 기존 40에서 50% 증가)

  rootNodes.forEach((rootNode) => {
    // 이 루트에 속한 노드들 찾기
    const subtreeNodeIds = getSubtreeNodeIds(rootNode.id, edges);
    const subtreeNodes = nodes.filter(n => subtreeNodeIds.has(n.id));
    const subtreeEdges = edges.filter(e =>
      subtreeNodeIds.has(e.source) && subtreeNodeIds.has(e.target)
    );

    // 부서 노드만 필터링 (그룹 노드 제외)
    const deptOnlyNodes = subtreeNodes.filter(n => n.data.nodeType !== 'peopleGroup');

    // 부서 간 엣지만 필터링 (그룹->부서 엣지는 부서->부서로 변환)
    const deptOnlyEdges: Edge[] = [];
    subtreeEdges.forEach(e => {
      // 그룹 노드로 가는 엣지는 제외 (부서-그룹 연결용)
      if (e.target.startsWith('group-')) return;

      // 그룹 노드에서 나오는 엣지는 원래 부서 ID로 변환
      const source = e.source.startsWith('group-')
        ? e.source.replace('group-', '')
        : e.source;

      deptOnlyEdges.push({
        ...e,
        id: `dagre-${source}-${e.target}`,
        source,
      });
    });

    // 부모-자식 관계 맵 생성
    const childrenMap = buildParentChildMap(deptOnlyEdges);

    // 서브트리용 dagre 그래프 생성 (부서 노드만)
    const dagreGraph = new dagre.graphlib.Graph();
    dagreGraph.setDefaultEdgeLabel(() => ({}));
    dagreGraph.setGraph({
      rankdir: 'TB',
      nodesep: 30, // 노드 간 가로 간격
      ranksep: 15, // 레벨 간 세로 간격
      marginx: 20,
      marginy: 20,
    });

    // 부서 노드 추가 (인원이 있는 경우 그룹 노드 높이도 포함)
    deptOnlyNodes.forEach((node) => {
      const { width, height } = getNodeSize(node);

      // 해당 부서의 그룹 노드 찾기
      const groupNode = subtreeNodes.find(
        n => n.data.nodeType === 'peopleGroup' &&
          (n.data as PeopleGroupNodeData).deptId === node.id
      );

      // 그룹 노드가 있으면 높이에 추가
      let totalHeight = height;
      if (groupNode) {
        const groupSize = getNodeSize(groupNode);
        totalHeight += groupSize.height;
      }

      dagreGraph.setNode(node.id, { width, height: totalHeight });
    });

    // 부서 엣지만 추가
    deptOnlyEdges.forEach((edge) => {
      const isExcluded =
        edge.id.startsWith('e-transfer-') ||
        edge.id.startsWith('e-link-');
      if (!isExcluded) {
        dagreGraph.setEdge(edge.source, edge.target);
      }
    });

    // 레이아웃 계산
    dagre.layout(dagreGraph);

    // 서브트리의 바운딩 박스 계산
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    deptOnlyNodes.forEach((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);
      if (!nodeWithPosition) return;
      const { width, height } = getNodeSize(node);
      const x = nodeWithPosition.x - width / 2;
      const y = nodeWithPosition.y - height / 2;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x + width);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y + height);
    });

    // 부서별 그룹 노드 높이 맵 생성
    const groupHeightMap = new Map<string, number>();
    subtreeNodes.forEach((node) => {
      if (node.data.nodeType === 'peopleGroup') {
        const groupData = node.data as PeopleGroupNodeData;
        const groupSize = getNodeSize(node);
        groupHeightMap.set(groupData.deptId, groupSize.height);
      }
    });

    // 서브트리 노드 위치 저장 (Y 오프셋 적용)
    const yOffset = currentY - minY;
    deptOnlyNodes.forEach((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);
      if (!nodeWithPosition) return;
      const { width, height } = getNodeSize(node);

      // 그룹 노드 높이 포함한 전체 높이 계산
      const groupHeight = groupHeightMap.get(node.id) || 0;
      const totalHeight = height + groupHeight;

      nodePositions.set(node.id, {
        x: nodeWithPosition.x - width / 2,
        y: nodeWithPosition.y - totalHeight / 2 + yOffset, // 전체 높이 기준으로 중앙 정렬
        width,
        height, // 부서 노드 자체 높이만 저장
      });
    });

    // 부서별 전체 높이 (부서 + 그룹) 계산 함수
    const getTotalHeight = (deptId: string): number => {
      const pos = nodePositions.get(deptId);
      if (!pos) return 0;
      const groupHeight = groupHeightMap.get(deptId) || 0;
      return pos.height + groupHeight;
    };

    // 서브트리 너비 계산 함수 (하위 노드들의 총 너비)
    const SIBLING_GAP = 20; // 형제 노드 간 간격
    const subtreeWidthCache = new Map<string, number>();

    const getSubtreeWidth = (nodeId: string): number => {
      if (subtreeWidthCache.has(nodeId)) {
        return subtreeWidthCache.get(nodeId)!;
      }

      const nodePos = nodePositions.get(nodeId);
      if (!nodePos) return 0;

      const children = childrenMap.get(nodeId) || [];
      if (children.length === 0) {
        // 리프 노드: 자신의 너비만 반환
        subtreeWidthCache.set(nodeId, nodePos.width);
        return nodePos.width;
      }

      // 자식들의 서브트리 너비 합계
      const childrenTotalWidth = children.reduce((sum, childId) => {
        return sum + getSubtreeWidth(childId);
      }, 0) + SIBLING_GAP * (children.length - 1);

      // 자신의 너비와 자식들의 총 너비 중 큰 값
      const width = Math.max(nodePos.width, childrenTotalWidth);
      subtreeWidthCache.set(nodeId, width);
      return width;
    };

    // 자식 노드들을 부모 바로 아래로 정렬 (재귀적으로) - 서브트리 너비 고려
    const alignChildren = (parentId: string) => {
      const children = childrenMap.get(parentId) || [];
      const parentPos = nodePositions.get(parentId);

      if (!parentPos || children.length === 0) return;

      // 부모의 전체 높이 (부서 + 그룹)
      const parentTotalHeight = getTotalHeight(parentId);
      // 최상위 부서는 더 넓은 간격 적용
      const gap = VERTICAL_GAP;
      const childY = parentPos.y + parentTotalHeight + gap;

      if (children.length === 1) {
        // 단일 자식: 부모 중앙에 정렬
        const childId = children[0];
        const childPos = nodePositions.get(childId);
        if (childPos) {
          const newX = parentPos.x + (parentPos.width - childPos.width) / 2;
          nodePositions.set(childId, {
            ...childPos,
            x: newX,
            y: childY,
          });
        }
      } else {
        // 복수 자식: 서브트리 너비를 고려하여 배치
        const childSubtreeWidths = children.map(id => getSubtreeWidth(id));
        const totalWidth = childSubtreeWidths.reduce((sum, w) => sum + w, 0) + SIBLING_GAP * (children.length - 1);

        // 부모 중앙을 기준으로 시작 X 좌표 계산
        const parentCenterX = parentPos.x + parentPos.width / 2;
        let currentX = parentCenterX - totalWidth / 2;

        children.forEach((childId, index) => {
          const childPos = nodePositions.get(childId);
          const subtreeWidth = childSubtreeWidths[index];
          if (childPos) {
            // 서브트리 영역의 중앙에 노드 배치
            const nodeX = currentX + (subtreeWidth - childPos.width) / 2;
            nodePositions.set(childId, {
              ...childPos,
              x: nodeX,
              y: childY,
            });
            currentX += subtreeWidth + SIBLING_GAP;
          }
        });
      }

      // 자식들에 대해 재귀 호출 (자식은 isRoot가 false)
      children.forEach(childId => alignChildren(childId));
    };

    // 루트부터 시작하여 자식 정렬 (루트는 isRoot가 true)
    alignChildren(rootNode.id);

    // 그룹 노드 위치 계산
    subtreeNodes.forEach((node) => {
      if (node.data.nodeType === 'peopleGroup') {
        const groupData = node.data as PeopleGroupNodeData;
        const parentDeptId = groupData.deptId;
        const parentPos = nodePositions.get(parentDeptId);

        if (parentPos) {
          const { width, height } = getNodeSize(node);
          nodePositions.set(node.id, {
            x: parentPos.x + (parentPos.width - width) / 2, // 중앙 정렬
            y: parentPos.y + parentPos.height, // 부서 바로 아래
            width,
            height,
          });
        }
      }
    });

    // 바운딩 박스 재계산 (그룹 노드 포함)
    minY = Infinity;
    maxY = -Infinity;
    subtreeNodes.forEach((node) => {
      const pos = nodePositions.get(node.id);
      if (!pos) return;
      minY = Math.min(minY, pos.y);
      maxY = Math.max(maxY, pos.y + pos.height);
    });

    // 다음 서브트리 시작 위치
    currentY = maxY + SUBTREE_GAP;
  });

  // 계산된 위치를 노드에 적용
  return nodes.map((node) => {
    const pos = nodePositions.get(node.id);
    return {
      ...node,
      position: pos ? { x: pos.x, y: pos.y } : { x: 0, y: 0 },
    };
  });
}

// 부서 노드인지 확인
export function isDeptNode(node: Node<CustomNodeData>): boolean {
  return node.data.nodeType === 'root' || node.data.nodeType === 'dept';
}

// 직원 노드인지 확인
export function isPersonNode(node: Node<CustomNodeData>): boolean {
  return node.data.nodeType === 'person';
}
