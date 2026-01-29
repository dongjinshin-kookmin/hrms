import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { rawData as defaultData } from '../data';
import { processData, applyDagreLayout, sortMembersByRank, RANK_OPTIONS } from '../utils/transformData';
import { DeptNode } from './DeptNode';
import { PersonNode } from './PersonNode';
import { PeopleGroupNode } from './PeopleGroupNode';
import { ChangesPanel } from './ChangesPanel';
import { FileUpload } from './FileUpload';
import type {
  CustomNodeData,
  PersonNodeData,
  PeopleGroupNodeData,
  TransferRecord,
  RawPersonData,
  TransferType,
} from '../types';

const nodeTypes = {
  deptNode: DeptNode,
  personNode: PersonNode,
  peopleGroupNode: PeopleGroupNode,
};

export function OrgChart() {
  const [currentData, setCurrentData] = useState<RawPersonData[]>(defaultData);
  const [needsLayout, setNeedsLayout] = useState(false);
  const edgesRef = useRef<Edge[]>([]);

  // 데이터 변환
  const { initialNodes, initialEdges, deptMap } = useMemo(() => {
    const { nodes: rawNodes, edges, deptMap } = processData(currentData);
    const layoutedNodes = applyDagreLayout(rawNodes, edges);
    return { initialNodes: layoutedNodes, initialEdges: edges, deptMap };
  }, [currentData]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [targetDeptForAction, setTargetDeptForAction] = useState<string | null>(null);
  const [targetDeptForRelease, setTargetDeptForRelease] = useState<string | null>(null);
  const [newRole, setNewRole] = useState<string>(''); // 이동 시 새 보직

  // 신규 인원 입력 상태
  const [showNewPersonForm, setShowNewPersonForm] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonRank, setNewPersonRank] = useState('직원(9급)');
  const [newPersonRole, setNewPersonRole] = useState('');
  const [newPersonDept, setNewPersonDept] = useState<string | null>(null);
  const [newPersonEmploymentType, setNewPersonEmploymentType] = useState('정규직');

  // 직급/직책 편집 상태
  const [isEditingMember, setIsEditingMember] = useState(false);
  const [editRank, setEditRank] = useState('');
  const [editRole, setEditRole] = useState('');

  // 선택된 멤버 찾기
  const selectedMember = useMemo(() => {
    for (const node of nodes) {
      if (node.data.nodeType === 'peopleGroup') {
        const groupData = node.data as PeopleGroupNodeData;
        if (groupData.selectedMemberId) {
          const member = groupData.members.find(m => m.id === groupData.selectedMemberId);
          if (member) {
            return {
              ...member,
              groupNodeId: node.id,
              deptId: groupData.deptId,
              deptName: deptMap.get(groupData.deptId) ?? groupData.deptId,
            };
          }
        }
      }
    }
    return null;
  }, [nodes, deptMap]);

  // 선택된 멤버의 겸직 부서 목록 찾기
  const concurrentDepts = useMemo(() => {
    if (!selectedMember) return [];

    const depts: { deptId: string; deptName: string; groupNodeId: string }[] = [];
    nodes.forEach(node => {
      if (node.data.nodeType === 'peopleGroup') {
        const groupData = node.data as PeopleGroupNodeData;
        const member = groupData.members.find(
          m => m.id === selectedMember.id && m.isConcurrent
        );
        if (member) {
          depts.push({
            deptId: groupData.deptId,
            deptName: deptMap.get(groupData.deptId) ?? groupData.deptId,
            groupNodeId: node.id,
          });
        }
      }
    });
    return depts;
  }, [selectedMember, nodes, deptMap]);

  // 이동 가능한 부서 목록 (현재 부서 제외)
  const availableDepts = useMemo(() => {
    if (!selectedMember) return [];
    return Array.from(deptMap.entries())
      .filter(([deptId]) => deptId !== selectedMember.deptId)
      .map(([deptId, deptName]) => ({ deptId, deptName }));
  }, [selectedMember, deptMap]);

  // 모든 부서 목록 (신규 인원용)
  const allDepts = useMemo(() => {
    return Array.from(deptMap.entries())
      .map(([deptId, deptName]) => ({ deptId, deptName }));
  }, [deptMap]);

  // currentData 변경 시 노드/엣지 리셋
  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
    edgesRef.current = initialEdges;
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  // edges 변경 시 ref 업데이트
  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);

  // 레이아웃 리프레시
  useEffect(() => {
    if (needsLayout) {
      const timer = setTimeout(() => {
        // ref를 사용하여 최신 edges 값으로 레이아웃 계산
        setNodes(prevNodes => applyDagreLayout(prevNodes, edgesRef.current));
        setNeedsLayout(false);
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [needsLayout, setNodes]);

  // 데이터 로드 시 초기화
  const handleDataLoad = useCallback((data: RawPersonData[]) => {
    setCurrentData(data);
    setTransfers([]);
    setTargetDeptForAction(null);
    // CSV 로드 후 레이아웃 강제 새로고침
    setTimeout(() => setNeedsLayout(true), 100);
  }, []);

  // 선택된 부서에서만 겸직 해제 처리
  const handleConcurrentRelease = useCallback(() => {
    if (!selectedMember || !targetDeptForRelease) return;

    const { id: personId, name: personName, rank } = selectedMember;
    const releaseDeptName = deptMap.get(targetDeptForRelease) ?? targetDeptForRelease;

    // 복구를 위해 해당 부서의 겸직 멤버 정보 저장
    let removedMember: { groupNodeId: string; member: PersonNodeData } | null = null;
    nodes.forEach(node => {
      if (node.data.nodeType === 'peopleGroup') {
        const groupData = node.data as PeopleGroupNodeData;
        if (groupData.deptId === targetDeptForRelease) {
          const member = groupData.members.find(m => m.id === personId && m.isConcurrent);
          if (member) {
            removedMember = { groupNodeId: node.id, member: { ...member } };
          }
        }
      }
    });

    if (!removedMember) return;

    // 변경 기록 추가
    const releaseRecord: TransferRecord = {
      personId,
      personName,
      rank,
      fromDeptId: targetDeptForRelease,
      fromDeptName: releaseDeptName,
      toDeptId: '',
      toDeptName: '해제',
      timestamp: new Date(),
      type: 'concurrent_release',
      removedNodes: [removedMember] as unknown[],
      removedEdges: [],
    };
    setTransfers(prev => [...prev, releaseRecord]);

    // 해제 후 남은 부서 수 계산 (해당 인원이 속한 모든 부서)
    let remainingDeptCount = 0;
    nodes.forEach(node => {
      if (node.data.nodeType === 'peopleGroup') {
        const groupData = node.data as PeopleGroupNodeData;
        if (groupData.deptId !== targetDeptForRelease) {
          // 해당 인원이 이 부서에 존재하는지 확인 (ghost 제외)
          const existsInDept = groupData.members.some(
            m => m.id === personId && m.status !== 'ghost'
          );
          if (existsInDept) remainingDeptCount++;
        }
      }
    });

    // 해당 부서의 그룹 노드에서 겸직 멤버 제거 + 더 이상 겸직이 아니면 표시 제거
    setNodes(prevNodes =>
      prevNodes.map(node => {
        if (node.data.nodeType === 'peopleGroup') {
          const groupData = node.data as PeopleGroupNodeData;

          // 대상 부서: 멤버 제거
          if (groupData.deptId === targetDeptForRelease) {
            const filteredMembers = groupData.members.filter(
              member => !(member.id === personId && member.isConcurrent)
            );
            return {
              ...node,
              data: {
                ...groupData,
                members: filteredMembers,
                selectedMemberId: groupData.selectedMemberId === personId ? undefined : groupData.selectedMemberId,
              },
            };
          }

          // 다른 부서: 남은 부서가 1개뿐이면 더 이상 겸직이 아님
          if (remainingDeptCount <= 1) {
            const updatedMembers = groupData.members.map(member => {
              if (member.id === personId) {
                return { ...member, isConcurrent: false };
              }
              return member;
            });
            return {
              ...node,
              data: {
                ...groupData,
                members: updatedMembers,
              },
            };
          }
        }
        return node;
      })
    );

    setTargetDeptForRelease(null);
    setNeedsLayout(true);
  }, [selectedMember, targetDeptForRelease, deptMap, nodes, setNodes]);

  // 선택 해제
  const clearSelection = useCallback(() => {
    setNodes(prevNodes =>
      prevNodes.map(node => {
        if (node.data.nodeType === 'peopleGroup') {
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
    setTargetDeptForAction(null);
    setTargetDeptForRelease(null);
    setNewRole('');
  }, [setNodes]);

  // 신규 인원 추가
  const handleAddNewPerson = useCallback(() => {
    if (!newPersonName.trim() || !newPersonDept) return;

    const newPersonId = `NEW-${Date.now()}`;
    const toDeptName = deptMap.get(newPersonDept) ?? newPersonDept;

    // 신규 입사 기록 추가
    const newTransfer: TransferRecord = {
      personId: newPersonId,
      personName: newPersonName.trim(),
      rank: newPersonRank,
      fromDeptId: '',
      fromDeptName: '신규입사',
      toDeptId: newPersonDept,
      toDeptName,
      timestamp: new Date(),
      type: 'new_hire',
    };
    setTransfers(prev => [...prev, newTransfer]);

    // 새 멤버 데이터 생성
    const newMember: PersonNodeData = {
      label: newPersonName.trim(),
      id: newPersonId,
      name: newPersonName.trim(),
      rank: newPersonRank,
      role: newPersonRole,
      employmentType: newPersonEmploymentType,
      nodeType: 'person',
      isLeader: newPersonRole.trim() !== '',
      status: 'new',
    };

    setNodes(prevNodes => {
      // 대상 부서에 그룹 노드가 있는지 확인
      const targetGroupExists = prevNodes.some(
        node => node.data.nodeType === 'peopleGroup' &&
          (node.data as PeopleGroupNodeData).deptId === newPersonDept
      );

      let updatedNodes = prevNodes.map(node => {
        if (targetGroupExists && node.data.nodeType === 'peopleGroup') {
          const groupData = node.data as PeopleGroupNodeData;
          if (groupData.deptId === newPersonDept) {
            const updatedMembers = sortMembersByRank([...groupData.members, newMember]);
            return {
              ...node,
              data: {
                ...groupData,
                members: updatedMembers,
              },
            };
          }
        }
        return node;
      });

      // 대상 부서에 그룹 노드가 없는 경우 새로 생성
      if (!targetGroupExists) {
        const newGroupNodeId = `group-${newPersonDept}`;
        const newGroupData: PeopleGroupNodeData = {
          label: `${newPersonDept}-members`,
          nodeType: 'peopleGroup',
          deptId: newPersonDept,
          members: [newMember],
          originalMemberCount: 0,
        };

        const deptNode = updatedNodes.find(n => n.id === newPersonDept);
        const position = deptNode
          ? { x: deptNode.position.x, y: deptNode.position.y + 50 }
          : { x: 0, y: 0 };

        updatedNodes = updatedNodes.map(node => {
          if (node.id === newPersonDept && (node.data.nodeType === 'dept' || node.data.nodeType === 'root')) {
            return {
              ...node,
              data: {
                ...node.data,
                childCount: 1,
              },
            };
          }
          return node;
        });

        updatedNodes = [
          ...updatedNodes,
          {
            id: newGroupNodeId,
            type: 'peopleGroupNode',
            position,
            data: newGroupData,
            draggable: false,
          },
        ];

        setEdges(prevEdges => [
          ...prevEdges,
          {
            id: `e-${newPersonDept}-${newGroupNodeId}`,
            source: newPersonDept,
            target: newGroupNodeId,
            type: 'smoothstep',
            style: { stroke: 'transparent' },
          },
        ]);
      }

      return updatedNodes;
    });

    // 폼 초기화
    setNewPersonName('');
    setNewPersonRank('담당');
    setNewPersonRole('');
    setNewPersonDept(null);
    setNewPersonEmploymentType('정규직');
    setShowNewPersonForm(false);
    setNeedsLayout(true);
  }, [newPersonName, newPersonRank, newPersonRole, newPersonDept, newPersonEmploymentType, deptMap, setNodes, setEdges]);

  // 퇴직 처리
  const handleRetire = useCallback(() => {
    if (!selectedMember) return;

    // 퇴직 기록 추가
    const retireRecord: TransferRecord = {
      personId: selectedMember.id,
      personName: selectedMember.name,
      rank: selectedMember.rank,
      fromDeptId: selectedMember.deptId,
      fromDeptName: selectedMember.deptName,
      toDeptId: '',
      toDeptName: '퇴직',
      timestamp: new Date(),
      type: 'retire',
    };
    setTransfers(prev => [...prev, retireRecord]);

    // 멤버를 retired 상태로 변경
    setNodes(prevNodes =>
      prevNodes.map(node => {
        if (node.id === selectedMember.groupNodeId && node.data.nodeType === 'peopleGroup') {
          const groupData = node.data as PeopleGroupNodeData;
          const updatedMembers = groupData.members.map(m => {
            if (m.id === selectedMember.id) {
              return { ...m, status: 'retired' as const };
            }
            return m;
          });
          return {
            ...node,
            data: {
              ...groupData,
              members: updatedMembers,
              selectedMemberId: undefined,
            },
          };
        }
        return node;
      })
    );

    setNeedsLayout(true);
  }, [selectedMember, setNodes]);

  // 직급/직책 변경 처리
  const handleUpdateRankRole = useCallback(() => {
    if (!selectedMember) return;

    // 변경할 내용이 있는지 확인
    const hasRankChange = editRank !== selectedMember.rank;
    const hasRoleChange = editRole !== selectedMember.role;

    if (!hasRankChange && !hasRoleChange) {
      setIsEditingMember(false);
      return;
    }

    // 그룹 노드에서 해당 멤버의 직급/직책 업데이트
    setNodes(prevNodes =>
      prevNodes.map(node => {
        if (node.id === selectedMember.groupNodeId && node.data.nodeType === 'peopleGroup') {
          const groupData = node.data as PeopleGroupNodeData;
          const updatedMembers = groupData.members.map(m => {
            if (m.id === selectedMember.id) {
              return {
                ...m,
                rank: editRank,
                role: editRole,
                isLeader: editRole.trim() !== '',
              };
            }
            return m;
          });
          // 직급 변경 시 재정렬
          const sortedMembers = hasRankChange ? sortMembersByRank(updatedMembers) : updatedMembers;
          return {
            ...node,
            data: {
              ...groupData,
              members: sortedMembers,
            },
          };
        }
        return node;
      })
    );

    setIsEditingMember(false);
    setEditRank('');
    setEditRole('');
  }, [selectedMember, editRank, editRole, setNodes]);

  // 편집 시작
  const startEditingMember = useCallback(() => {
    if (!selectedMember) return;
    setEditRank(selectedMember.rank);
    setEditRole(selectedMember.role || '');
    setIsEditingMember(true);
  }, [selectedMember]);

  // 편집 취소
  const cancelEditingMember = useCallback(() => {
    setIsEditingMember(false);
    setEditRank('');
    setEditRole('');
  }, []);

  // 선택된 멤버로 이동/겸직 처리
  const handleMemberAction = useCallback((type: TransferType) => {
    if (!selectedMember || !targetDeptForAction) return;

    const toDeptName = deptMap.get(targetDeptForAction) ?? targetDeptForAction;

    // 전환 기록 추가
    const newTransfer: TransferRecord = {
      personId: selectedMember.id,
      personName: selectedMember.name,
      rank: selectedMember.rank,
      fromDeptId: selectedMember.deptId,
      fromDeptName: selectedMember.deptName,
      toDeptId: targetDeptForAction,
      toDeptName,
      timestamp: new Date(),
      type,
    };

    setTransfers(prev => [...prev, newTransfer]);

    // 소스 그룹에서 멤버 상태 업데이트
    setNodes(prevNodes => {
      // 대상 부서에 그룹 노드가 있는지 확인
      const targetGroupExists = prevNodes.some(
        node => node.data.nodeType === 'peopleGroup' &&
          (node.data as PeopleGroupNodeData).deptId === targetDeptForAction
      );

      // 새 멤버 데이터 생성
      // 이동 시: 기존 보직 제거, 새 보직 적용 (지정한 경우)
      // 겸직 시: 기존 보직 유지
      const newMember: PersonNodeData = {
        ...selectedMember,
        label: selectedMember.name,
        nodeType: 'person',
        status: 'new',
        isConcurrent: type === 'concurrent' ? true : selectedMember.isConcurrent,
        originalDeptId: selectedMember.deptId,
        originalDeptName: selectedMember.deptName,
        // 이동 시 보직 처리: 새 보직이 지정되면 적용, 아니면 빈 문자열
        role: type === 'move' ? newRole : selectedMember.role,
        isLeader: type === 'move' ? newRole.trim() !== '' : selectedMember.isLeader,
      };

      let updatedNodes = prevNodes.map(node => {
        // 소스 그룹 노드 업데이트
        if (node.id === selectedMember.groupNodeId && node.data.nodeType === 'peopleGroup') {
          const groupData = node.data as PeopleGroupNodeData;

          if (type === 'move') {
            // 이동: 멤버를 ghost 상태로 변경
            const updatedMembers = groupData.members.map(m => {
              if (m.id === selectedMember.id) {
                return { ...m, status: 'ghost' as const };
              }
              return m;
            });
            return {
              ...node,
              data: {
                ...groupData,
                members: updatedMembers,
                selectedMemberId: undefined,
              },
            };
          } else {
            // 겸직: 원래 멤버에 isConcurrent 플래그 설정
            const updatedMembers = groupData.members.map(m => {
              if (m.id === selectedMember.id) {
                return { ...m, isConcurrent: true };
              }
              return m;
            });
            return {
              ...node,
              data: {
                ...groupData,
                members: updatedMembers,
                selectedMemberId: undefined,
              },
            };
          }
        }

        // 대상 그룹 노드에 새 멤버 추가 (기존 그룹이 있는 경우)
        if (targetGroupExists && node.data.nodeType === 'peopleGroup') {
          const groupData = node.data as PeopleGroupNodeData;
          if (groupData.deptId === targetDeptForAction) {
            // 새 멤버 추가 후 직급 순으로 정렬
            const updatedMembers = sortMembersByRank([...groupData.members, newMember]);
            return {
              ...node,
              data: {
                ...groupData,
                members: updatedMembers,
              },
            };
          }
        }

        return node;
      });

      // 대상 부서에 그룹 노드가 없는 경우 새로 생성
      if (!targetGroupExists) {
        const newGroupNodeId = `group-${targetDeptForAction}`;
        const newGroupData: PeopleGroupNodeData = {
          label: `${targetDeptForAction}-members`,
          nodeType: 'peopleGroup',
          deptId: targetDeptForAction,
          members: [newMember],
          originalMemberCount: 0, // 원래 인원 0명
        };

        // 부서 노드의 위치를 찾아서 그 아래에 배치
        const deptNode = updatedNodes.find(n => n.id === targetDeptForAction);
        const position = deptNode
          ? { x: deptNode.position.x, y: deptNode.position.y + 50 }
          : { x: 0, y: 0 };

        // 부서 노드의 childCount 업데이트 (0에서 1로)
        updatedNodes = updatedNodes.map(node => {
          if (node.id === targetDeptForAction && (node.data.nodeType === 'dept' || node.data.nodeType === 'root')) {
            return {
              ...node,
              data: {
                ...node.data,
                childCount: 1,
              },
            };
          }
          return node;
        });

        updatedNodes = [
          ...updatedNodes,
          {
            id: newGroupNodeId,
            type: 'peopleGroupNode',
            position,
            data: newGroupData,
            draggable: false,
          },
        ];

        // 부서와 그룹 노드를 연결하는 엣지 추가
        setEdges(prevEdges => [
          ...prevEdges,
          {
            id: `e-${targetDeptForAction}-${newGroupNodeId}`,
            source: targetDeptForAction,
            target: newGroupNodeId,
            type: 'smoothstep',
            style: { stroke: 'transparent' },
          },
        ]);
      }

      return updatedNodes;
    });

    setTargetDeptForAction(null);
    setNewRole(''); // 보직 초기화
    setNeedsLayout(true);
  }, [selectedMember, targetDeptForAction, deptMap, setNodes, setEdges, newRole]);

  // 변경 취소 (그룹 노드 기반)
  const handleUndo = useCallback((index: number) => {
    const transfer = transfers[index];

    // 겸직 해제 복구
    if (transfer.type === 'concurrent_release') {
      // 저장된 멤버 정보 복원
      if (transfer.removedNodes) {
        const removedMembers = transfer.removedNodes as { groupNodeId: string; member: PersonNodeData }[];
        setNodes(prevNodes =>
          prevNodes.map(node => {
            if (node.data.nodeType === 'peopleGroup') {
              const groupData = node.data as PeopleGroupNodeData;
              const membersToRestore = removedMembers
                .filter(rm => rm.groupNodeId === node.id)
                .map(rm => rm.member);
              if (membersToRestore.length > 0) {
                return {
                  ...node,
                  data: {
                    ...groupData,
                    members: [...groupData.members, ...membersToRestore],
                  },
                };
              }
            }
            return node;
          })
        );
      }

      setTransfers(prev => prev.filter((_, i) => i !== index));
      setNeedsLayout(true);
      return;
    }

    // 일반 이동/겸직 취소 (그룹 노드 기반)
    setNodes(prevNodes =>
      prevNodes.map(node => {
        if (node.data.nodeType === 'peopleGroup') {
          const groupData = node.data as PeopleGroupNodeData;

          // 소스 부서: ghost 상태 복원
          if (groupData.deptId === transfer.fromDeptId) {
            const updatedMembers = groupData.members.map(member => {
              if (member.id === transfer.personId && member.status === 'ghost') {
                return { ...member, status: undefined };
              }
              return member;
            });
            return {
              ...node,
              data: { ...groupData, members: updatedMembers },
            };
          }

          // 대상 부서: 추가된 멤버 제거
          if (groupData.deptId === transfer.toDeptId) {
            const filteredMembers = groupData.members.filter(
              member => !(
                member.id === transfer.personId &&
                (member.status === 'new' || (transfer.type === 'concurrent' && member.isConcurrent))
              )
            );
            return {
              ...node,
              data: { ...groupData, members: filteredMembers },
            };
          }
        }
        return node;
      })
    );

    setTransfers(prev => prev.filter((_, i) => i !== index));
    setNeedsLayout(true);
  }, [transfers, setNodes]);

  // 전체 취소
  const handleClearAll = useCallback(() => {
    const { nodes: freshNodes, edges: freshEdges } = processData(currentData);
    const layoutedNodes = applyDagreLayout(freshNodes, freshEdges);
    setNodes(layoutedNodes);
    setEdges(freshEdges);
    setTransfers([]);
  }, [currentData, setNodes, setEdges]);

  return (
    <div className="w-full h-full flex flex-col">
      {/* 헤더 */}
      <div className="h-12 bg-gradient-to-r from-blue-600 to-indigo-600 flex items-center justify-between px-4 shadow-md">
        <h1 className="text-white font-bold text-lg">국민대학교 인사발령 시뮬레이션</h1>
        <div className="flex items-center gap-3">
          <span className="text-blue-100 text-xs">현재 데이터: {currentData.length}명</span>
          <FileUpload onDataLoad={handleDataLoad} />
        </div>
      </div>

      {/* 메인 컨텐츠 */}
      <div className="flex-1 flex">
        {/* 조직도 영역 */}
        <div className="flex-1 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          fitView
          fitViewOptions={{ padding: 0.1 }}
          defaultEdgeOptions={{
            type: 'bezier',
            style: { stroke: '#94a3b8', strokeWidth: 1.5 },
          }}
          minZoom={0.2}
          maxZoom={2}
          nodesDraggable={false}
        >
          <Background color="#e2e8f0" gap={20} />
          <Controls />
          <MiniMap
            nodeColor={(node) => {
              const data = node.data as CustomNodeData;
              if (data.nodeType === 'root') return '#fbbf24';
              if (data.nodeType === 'dept') return '#93c5fd';
              if ('status' in data) {
                if (data.status === 'ghost') return '#fca5a5';
                if (data.status === 'new') return '#60a5fa';
              }
              if ('isConcurrent' in data && data.isConcurrent) return '#c084fc';
              if ('isLeader' in data && data.isLeader) return '#fde047';
              return '#d1d5db';
            }}
            maskColor="rgba(0, 0, 0, 0.1)"
            style={{ height: 100 }}
          />
        </ReactFlow>
      </div>

        {/* 사이드 패널 */}
        <div className="w-64 bg-slate-100 p-3 overflow-y-auto border-l flex flex-col gap-3">
          {/* 신규 인원 추가 버튼/폼 */}
        <div className="bg-white rounded-lg shadow-md p-3">
          {!showNewPersonForm ? (
            <button
              onClick={() => setShowNewPersonForm(true)}
              className="w-full px-3 py-2 text-xs bg-emerald-500 text-white hover:bg-emerald-600 rounded-md transition-colors flex items-center justify-center gap-1"
            >
              <span>➕</span> 신규 인원 추가
            </button>
          ) : (
            <>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-gray-700 text-sm">➕ 신규 인원</h3>
                <button
                  onClick={() => setShowNewPersonForm(false)}
                  className="text-[10px] text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                  placeholder="이름"
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-400"
                />

                <select
                  value={newPersonRank}
                  onChange={(e) => setNewPersonRank(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-400"
                >
                  {RANK_OPTIONS.map(rank => (
                    <option key={rank} value={rank}>{rank}</option>
                  ))}
                </select>

                <input
                  type="text"
                  value={newPersonRole}
                  onChange={(e) => setNewPersonRole(e.target.value)}
                  placeholder="보직/직책 (선택사항)"
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-400"
                />

                <select
                  value={newPersonEmploymentType}
                  onChange={(e) => setNewPersonEmploymentType(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-400"
                >
                  <option value="정규직">정규직</option>
                  <option value="계약직">계약직</option>
                  <option value="임시직">임시직</option>
                  <option value="파견직">파견직</option>
                </select>

                <select
                  value={newPersonDept ?? ''}
                  onChange={(e) => setNewPersonDept(e.target.value || null)}
                  className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-400"
                >
                  <option value="">배치할 부서 선택</option>
                  {allDepts.map(({ deptId, deptName }) => (
                    <option key={deptId} value={deptId}>
                      {deptName}
                    </option>
                  ))}
                </select>

                <button
                  onClick={handleAddNewPerson}
                  disabled={!newPersonName.trim() || !newPersonDept}
                  className="w-full px-3 py-2 text-xs bg-emerald-500 text-white hover:bg-emerald-600 disabled:bg-gray-300 disabled:cursor-not-allowed rounded-md transition-colors"
                >
                  추가
                </button>
              </div>
            </>
          )}
        </div>

        {/* 선택된 멤버 액션 패널 */}
        {selectedMember && (
          <div className="bg-white rounded-lg shadow-md p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-gray-700 text-sm flex items-center gap-1">
                <span>👤</span>
                선택된 인원
              </h3>
              <button
                onClick={clearSelection}
                className="text-[10px] text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <div className="bg-gray-50 rounded p-2 mb-3">
              <div className="font-medium text-gray-800 text-sm">
                {selectedMember.role && (
                  <span className="text-blue-600">{selectedMember.role} </span>
                )}
                {selectedMember.name}
                {selectedMember.isConcurrent && (
                  <span className="text-purple-500 text-xs ml-1">(겸직)</span>
                )}
              </div>
              <div className="text-[10px] text-gray-500 mt-1">
                {selectedMember.rank} · {selectedMember.deptName}
              </div>
            </div>

            {/* 직급/직책 변경 (ghost나 retired가 아닌 경우만) */}
            {selectedMember.status !== 'ghost' && selectedMember.status !== 'retired' && (
              <div className="mb-3 p-2 bg-amber-50 rounded-md border border-amber-200">
                <div className="text-[10px] text-amber-600 mb-1 font-medium">✏️ 직급/직책 변경</div>
                {!isEditingMember ? (
                  <button
                    onClick={startEditingMember}
                    className="w-full px-3 py-1.5 text-xs bg-amber-100 text-amber-700 hover:bg-amber-200 rounded-md transition-colors"
                  >
                    변경하기
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div>
                      <div className="text-[9px] text-gray-500 mb-0.5">직급</div>
                      <select
                        value={editRank}
                        onChange={(e) => setEditRank(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs border border-amber-200 rounded-md focus:outline-none focus:ring-1 focus:ring-amber-400"
                      >
                        {RANK_OPTIONS.map(rank => (
                          <option key={rank} value={rank}>{rank}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="text-[9px] text-gray-500 mb-0.5">직책/보직 (선택사항)</div>
                      <input
                        type="text"
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        placeholder="예: 팀장, 센터장"
                        className="w-full px-2 py-1.5 text-xs border border-amber-200 rounded-md focus:outline-none focus:ring-1 focus:ring-amber-400"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleUpdateRankRole}
                        className="flex-1 px-3 py-1.5 text-xs bg-amber-500 text-white hover:bg-amber-600 rounded-md transition-colors"
                      >
                        적용
                      </button>
                      <button
                        onClick={cancelEditingMember}
                        className="flex-1 px-3 py-1.5 text-xs bg-gray-300 text-gray-700 hover:bg-gray-400 rounded-md transition-colors"
                      >
                        취소
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 겸직 해제 (겸직자인 경우만) */}
            {concurrentDepts.length > 0 && (
              <div className="mb-3 p-2 bg-purple-50 rounded-md border border-purple-200">
                <div className="text-[10px] text-purple-600 mb-1 font-medium">🔓 겸직 해제</div>
                <select
                  value={targetDeptForRelease ?? ''}
                  onChange={(e) => setTargetDeptForRelease(e.target.value || null)}
                  className="w-full mb-2 px-2 py-1.5 text-xs border border-purple-200 rounded-md focus:outline-none focus:ring-1 focus:ring-purple-400"
                >
                  <option value="">해제할 부서 선택</option>
                  {concurrentDepts.map(({ deptId, deptName }) => (
                    <option key={deptId} value={deptId}>
                      {deptName}
                    </option>
                  ))}
                </select>
                {targetDeptForRelease && (
                  <button
                    onClick={handleConcurrentRelease}
                    className="w-full px-3 py-2 text-xs bg-purple-500 text-white hover:bg-purple-600 rounded-md transition-colors"
                  >
                    겸직 해제
                  </button>
                )}
              </div>
            )}

            {/* 이동/겸직 대상 부서 선택 */}
            {selectedMember.status !== 'ghost' && selectedMember.status !== 'retired' && (
              <>
                <div className="text-[10px] text-gray-500 mb-1">대상 부서 선택:</div>
                <select
                  value={targetDeptForAction ?? ''}
                  onChange={(e) => setTargetDeptForAction(e.target.value || null)}
                  className="w-full mb-2 px-2 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400"
                >
                  <option value="">부서를 선택하세요</option>
                  {availableDepts.map(({ deptId, deptName }) => (
                    <option key={deptId} value={deptId}>
                      {deptName}
                    </option>
                  ))}
                </select>

                {targetDeptForAction && (
                  <>
                    {/* 새 보직 지정 (이동 시에만 적용) */}
                    <div className="mb-2">
                      <div className="text-[10px] text-gray-500 mb-1">
                        새 보직/직책 (이동 시 적용, 선택사항):
                      </div>
                      <input
                        type="text"
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value)}
                        placeholder="예: 팀장, 센터장 (미입력 시 일반 팀원)"
                        className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                      {selectedMember.role && (
                        <div className="text-[9px] text-orange-500 mt-1">
                          ※ 이동 시 기존 보직({selectedMember.role})은 자동 해제됩니다
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleMemberAction('move')}
                        className="flex-1 px-3 py-2 text-xs bg-blue-500 text-white hover:bg-blue-600 rounded-md transition-colors"
                      >
                        🚀 이동
                      </button>
                      <button
                        onClick={() => handleMemberAction('concurrent')}
                        className="flex-1 px-3 py-2 text-xs bg-purple-500 text-white hover:bg-purple-600 rounded-md transition-colors"
                      >
                        👥 겸직
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {/* ghost 상태인 경우 안내 메시지 */}
            {selectedMember.status === 'ghost' && (
              <div className="text-[10px] text-gray-400 text-center py-2">
                이미 이동된 인원입니다
              </div>
            )}

            {/* retired 상태인 경우 안내 메시지 */}
            {selectedMember.status === 'retired' && (
              <div className="text-[10px] text-gray-400 text-center py-2">
                퇴직 처리된 인원입니다
              </div>
            )}

            {/* 퇴직 버튼 (ghost나 retired가 아닌 경우만) */}
            {selectedMember.status !== 'ghost' && selectedMember.status !== 'retired' && (
              <div className="mt-3 pt-3 border-t border-gray-200">
                <button
                  onClick={handleRetire}
                  className="w-full px-3 py-2 text-xs bg-red-500 text-white hover:bg-red-600 rounded-md transition-colors"
                >
                  🚪 퇴직 처리
                </button>
              </div>
            )}
          </div>
        )}

          <ChangesPanel
            transfers={transfers}
            onUndo={handleUndo}
            onClearAll={handleClearAll}
          />
        </div>
      </div>
    </div>
  );
}
