/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  Background,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  EdgeProps,
  getSmoothStepPath,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
  useStore,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ChevronRight, Maximize2, Minimize2, X } from "lucide-react";
import { LandscapeData, Tool } from "../types";
import { ArchNode, ArchSide, categoryIdsOf, e2eModel, leavesOf } from "../lib/architectureModel";
import { cn } from "../lib/utils";

const LOD_BOXES = 0.85;
const LOD_SYSTEMS = 2.4;

const SIDE_POSITION: Record<ArchSide, Position> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left,
};

interface MapContextValue {
  toolsOf: (leaf: ArchNode) => Tool[];
  tagId: string;
  selectedBlockId: string | null;
  selectedLeafId: string | null;
  selectLeaf: (blockId: string, leafId: string, el?: HTMLElement) => void;
}

const MapContext = createContext<MapContextValue | null>(null);

interface Anchor {
  id: string;
  type: "source" | "target";
  side: ArchSide;
  pos: number;
}

const anchorsByBlock: Record<string, Anchor[]> = {};
e2eModel.relations.forEach((r, i) => {
  (anchorsByBlock[r.from] ||= []).push({ id: `s${i}`, type: "source", side: r.fromSide, pos: r.fromPos ?? 50 });
  (anchorsByBlock[r.to] ||= []).push({ id: `t${i}`, type: "target", side: r.toSide, pos: r.toPos ?? 50 });
});

const blockOfLeaf: Record<string, string> = {};
e2eModel.blocks.forEach((b) => leavesOf(b).forEach((l) => (blockOfLeaf[l.id] = b.id)));

const hueOf = (id: string) => e2eModel.blocks.find((b) => b.id === id)?.hue ?? 220;

const FlowEdge: React.FC<EdgeProps> = ({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, markerStart, label, data }) => {
  const [path, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 14 });
  const { hue, active, dimmed, both } = data as { hue: number; active: boolean; dimmed: boolean; both: boolean };
  const color = `hsl(${hue} 75% 42%)`;
  return (
    <g style={{ opacity: dimmed ? 0.12 : 1, transition: "opacity 300ms" }}>
      <path d={path} fill="none" stroke={color} strokeWidth={active ? 9 : 6} strokeOpacity={active ? 0.22 : 0.1} strokeLinecap="round" />
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        markerStart={markerStart}
        style={{ stroke: color, strokeWidth: active ? 2.2 : 1.4, strokeDasharray: "6 5" }}
      />
      {[0, 0.5].map((offset) => (
        <circle key={offset} r={active ? 3.2 : 2.4} fill={color}>
          <animateMotion
            dur={active ? "2.2s" : "4.5s"}
            begin={`-${offset * (active ? 2.2 : 4.5)}s`}
            repeatCount="indefinite"
            path={path}
            keyPoints={both && offset ? "1;0" : "0;1"}
            keyTimes="0;1"
            calcMode="linear"
          />
        </circle>
      ))}
      {label && (
        <EdgeLabelRenderer>
          <div
            className="absolute z-10 pointer-events-none rounded-full bg-white border px-2 py-[2px] text-[8px] font-bold whitespace-nowrap shadow-sm transition-opacity duration-300"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              color: `hsl(${hue} 70% 30%)`,
              borderColor: `hsl(${hue} 60% 80%)`,
              opacity: dimmed ? 0.12 : 1,
            }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
};

const edgeTypes = { flow: FlowEdge };

const gridSpan = (n: ArchNode): React.CSSProperties => ({
  gridColumn: n.span ? `span ${n.span}` : undefined,
  gridRow: n.rows ? `span ${n.rows}` : undefined,
});

const Leaf: React.FC<{ node: ArchNode; blockId: string; lod: number }> = ({ node, blockId, lod }) => {
  const ctx = useContext(MapContext)!;
  const tools = ctx.toolsOf(node);
  const linked = categoryIdsOf(node).length > 0;
  const selected = ctx.selectedLeafId === node.id;
  const filtering = !!ctx.tagId;
  return (
    <div
      style={gridSpan(node)}
      title={node.label}
      onClick={(e) => {
        e.stopPropagation();
        ctx.selectLeaf(blockId, node.id);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        ctx.selectLeaf(blockId, node.id, e.currentTarget);
      }}
      className={cn(
        "relative min-h-0 min-w-0 overflow-hidden rounded-[5px] border flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200",
        linked
          ? "bg-[hsl(var(--h)_80%_95%)] border-[hsl(var(--h)_60%_82%)]"
          : "bg-white/70 border-[hsl(var(--h)_40%_82%)] border-dashed",
        filtering && tools.length > 0 && "bg-amber-200 border-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]",
        filtering && tools.length === 0 && "opacity-35",
        selected && "ring-2 ring-[hsl(var(--h)_75%_45%)] ring-offset-1",
        "hover:bg-[hsl(var(--h)_85%_90%)] hover:shadow-sm"
      )}
    >
      {lod >= 1 && (
        <span className={cn("px-0.5 font-bold uppercase leading-[1.1] text-slate-800", lod === 2 && tools.length > 0 ? "text-[5px] pt-px" : "text-[7.5px]")}>
          {node.label}
        </span>
      )}
      {lod === 1 && tools.length > 0 && (
        <span className="absolute top-[1.5px] right-[1.5px] bg-[hsl(var(--h)_72%_44%)] text-white text-[5px] font-bold leading-none px-[3px] py-[1.5px] rounded-full">
          {tools.length}
        </span>
      )}
      {lod === 2 && tools.length > 0 && (
        <div className="flex-1 min-h-0 w-full overflow-hidden">
          <div className="flex flex-wrap content-start gap-1 p-1" style={{ transform: "scale(0.3)", transformOrigin: "0 0", width: "333.33%" }}>
            {tools.map((t) => (
              <span key={t.id} className="px-2 py-0.5 rounded-full bg-white border border-[hsl(var(--h)_55%_78%)] text-[10px] font-semibold text-slate-800 whitespace-nowrap shadow-sm">
                {t.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const Grid: React.FC<{ node: ArchNode; blockId: string; lod: number }> = ({ node, blockId, lod }) => (
  <div
    className="grid flex-1 min-h-0 min-w-0 gap-[4px]"
    style={{
      gridTemplateColumns: `repeat(${node.cols || 1}, minmax(0, 1fr))`,
      gridAutoRows: "minmax(0, 1fr)",
      gridAutoFlow: "dense",
    }}
  >
    {(node.children || []).map((child) =>
      child.children ? (
        <div key={child.id} style={gridSpan(child)} className="min-h-0 min-w-0 flex flex-col rounded-[6px] border border-[hsl(var(--h)_55%_84%)] bg-[hsl(var(--h)_70%_98%)] p-[3px] gap-[2px]">
          {lod >= 1 && <span className="text-[6.5px] font-bold uppercase leading-none text-[hsl(var(--h)_60%_32%)] truncate">{child.label}</span>}
          <Grid node={child} blockId={blockId} lod={lod} />
        </div>
      ) : (
        <Leaf key={child.id} node={child} blockId={blockId} lod={lod} />
      )
    )}
  </div>
);

const BlockNode: React.FC<{ data: { node: ArchNode } }> = ({ data }) => {
  const node = data.node;
  const ctx = useContext(MapContext)!;
  const lod = useStore((s) => (s.transform[2] < LOD_BOXES ? 0 : s.transform[2] < LOD_SYSTEMS ? 1 : 2));
  const leaves = useMemo(() => leavesOf(node), [node]);
  const systemCount = new Set(leaves.flatMap((l) => ctx.toolsOf(l).map((t) => t.id))).size;
  const [, , w, h] = node.box!;
  const vertical = w * 4 < h;
  const selected = ctx.selectedBlockId === node.id;
  const dimmed = !!ctx.selectedBlockId && !selected;
  return (
    <div
      style={{ "--h": node.hue ?? 220 } as React.CSSProperties}
      className={cn(
        "relative w-full h-full flex flex-col gap-[4px] p-[6px] rounded-[10px] cursor-pointer overflow-hidden transition-all duration-300",
        "bg-gradient-to-b from-white to-[hsl(var(--h)_80%_97%)] border border-[hsl(var(--h)_55%_80%)] border-t-[3px] border-t-[hsl(var(--h)_75%_48%)]",
        "shadow-[0_12px_28px_-12px_hsl(var(--h)_60%_40%/0.45),0_2px_5px_rgba(15,23,42,0.06)]",
        "hover:shadow-[0_16px_34px_-10px_hsl(var(--h)_65%_40%/0.6),0_2px_5px_rgba(15,23,42,0.08)]",
        selected && "ring-2 ring-[hsl(var(--h)_75%_48%)] ring-offset-2",
        dimmed && "opacity-40 saturate-50"
      )}
    >
      {(anchorsByBlock[node.id] || []).map((a) => (
        <Handle
          key={a.id}
          id={a.id}
          type={a.type}
          position={SIDE_POSITION[a.side]}
          isConnectable={false}
          style={{
            opacity: 0,
            ...(a.side === "top" || a.side === "bottom" ? { left: `${a.pos}%` } : { top: `${a.pos}%` }),
          }}
        />
      ))}
      <div className={cn("flex items-center gap-[4px] transition-opacity duration-300", lod === 0 && "opacity-0", vertical && "hidden")}>
        <span className="w-[6px] h-[6px] rounded-full shrink-0 bg-[hsl(var(--h)_75%_48%)]" />
        <span className="flex-1 text-[8.5px] font-black uppercase tracking-wide leading-none text-slate-900">{node.label}</span>
        {systemCount > 0 && (
          <span className="rounded-full bg-[hsl(var(--h)_72%_44%)] text-white text-[7px] font-black leading-none px-[5px] py-[2px]" title={`${systemCount} sistemas`}>
            {systemCount}
          </span>
        )}
      </div>
      <div className={cn("flex flex-1 min-h-0 min-w-0 transition-opacity duration-300", lod === 0 && "pointer-events-none opacity-80", vertical && "opacity-0")}>
        <Grid node={node} blockId={node.id} lod={lod} />
      </div>
      <div
        className={cn(
          "absolute inset-0 flex items-center justify-center p-1 text-center pointer-events-none transition-opacity duration-300",
          vertical ? "bg-[hsl(var(--h)_80%_97%)]" : "bg-white/55",
          lod === 0 || vertical ? "opacity-100" : "opacity-0"
        )}
      >
        <div style={vertical ? { writingMode: "vertical-rl", transform: "rotate(180deg)" } : undefined}>
          <div className={cn("font-black uppercase leading-tight tracking-wide text-slate-900", vertical ? "text-[13px]" : "text-[15px]")}>{node.label}</div>
          {!vertical && (
            <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[hsl(var(--h)_72%_44%)] text-white text-[9px] font-bold px-2 py-[2px]">
              {leaves.length} componentes{systemCount > 0 && ` · ${systemCount} sistemas`}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const nodeTypes = { block: BlockNode };

const initialNodes = e2eModel.blocks.map((b) => ({
  id: b.id,
  type: "block",
  position: { x: b.box![0], y: b.box![1] },
  width: b.box![2],
  height: b.box![3],
  data: { node: b },
  draggable: false,
}));

const MapInner: React.FC<{ data: LandscapeData }> = ({ data }) => {
  const rf = useReactFlow();
  const [nodes, , onNodesChange] = useNodesState(initialNodes as any);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selectedLeafId, setSelectedLeafId] = useState<string | null>(null);
  const [tagId, setTagId] = useState("");
  const [fullscreen, setFullscreen] = useState(false);

  const toolsByCategory = useMemo(() => {
    const map = new Map<string, Tool[]>();
    data.tools.forEach((t) => {
      if (tagId && !(t.tagIds || []).includes(tagId)) return;
      map.set(t.categoryId, [...(map.get(t.categoryId) || []), t]);
    });
    return map;
  }, [data.tools, tagId]);

  const toolsOf = useCallback(
    (leaf: ArchNode) => categoryIdsOf(leaf).flatMap((id) => toolsByCategory.get(id) || []),
    [toolsByCategory]
  );

  const focusBlock = useCallback(
    (blockId: string) => {
      const b = e2eModel.blocks.find((x) => x.id === blockId);
      if (!b?.box) return;
      const [x, y, width, height] = b.box;
      // largura extra para o painel lateral não cobrir a camada
      rf.fitBounds({ x, y, width: width * 1.45, height }, { padding: 0.12, duration: 500 });
    },
    [rf]
  );

  const selectLeaf = useCallback(
    (blockId: string, leafId: string, el?: HTMLElement) => {
      setSelectedBlockId(blockId);
      setSelectedLeafId(leafId);
      if (el) {
        const r = el.getBoundingClientRect();
        const a = rf.screenToFlowPosition({ x: r.left, y: r.top });
        const b = rf.screenToFlowPosition({ x: r.right, y: r.bottom });
        rf.fitBounds({ x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y }, { padding: 0.6, duration: 500 });
      }
    },
    [rf]
  );

  const goHome = useCallback(() => {
    setSelectedBlockId(null);
    setSelectedLeafId(null);
    rf.fitView({ duration: 500 });
  }, [rf]);

  const goUp = useCallback(() => {
    if (selectedLeafId && selectedBlockId) {
      setSelectedLeafId(null);
      focusBlock(selectedBlockId);
    } else if (selectedBlockId) {
      goHome();
    } else {
      setFullscreen(false);
    }
  }, [selectedLeafId, selectedBlockId, focusBlock, goHome]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && goUp();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goUp]);

  useEffect(() => {
    const t = setTimeout(() => rf.fitView({ duration: 300 }), 50);
    return () => clearTimeout(t);
  }, [fullscreen, rf]);

  const edges = useMemo(
    () =>
      e2eModel.relations.map((r, i) => {
        const active = !!selectedBlockId && (r.from === selectedBlockId || r.to === selectedBlockId);
        const dimmed = !!selectedBlockId && !active;
        const hue = hueOf(r.from);
        const marker = { type: MarkerType.ArrowClosed, color: `hsl(${hue} 75% 42%)`, width: 14, height: 14 };
        return {
          id: `r${i}`,
          source: r.from,
          target: r.to,
          sourceHandle: `s${i}`,
          targetHandle: `t${i}`,
          type: "flow",
          label: r.label,
          markerEnd: marker,
          markerStart: r.both ? marker : undefined,
          data: { hue, active, dimmed, both: !!r.both },
        };
      }),
    [selectedBlockId]
  );

  const ctx = useMemo<MapContextValue>(
    () => ({ toolsOf, tagId, selectedBlockId, selectedLeafId, selectLeaf }),
    [toolsOf, tagId, selectedBlockId, selectedLeafId, selectLeaf]
  );

  const block = e2eModel.blocks.find((b) => b.id === selectedBlockId) || null;
  const leaf = block && selectedLeafId ? leavesOf(block).find((l) => l.id === selectedLeafId) || null : null;
  const blockLabel = (id: string) => e2eModel.blocks.find((b) => b.id === id)?.label || id;
  const group = block?.group ? data.groups.find((g) => g.id === block.group) : undefined;
  const leafCategories = leaf ? data.categories.filter((c) => categoryIdsOf(leaf).includes(c.id)) : [];
  const tagName = (id: string) => data.tags.find((t) => t.id === id)?.name || id;

  return (
    <MapContext.Provider value={ctx}>
      <div className={cn("flex flex-col bg-gradient-to-br from-[#f6f8fc] to-[#e9eef8] w-full", fullscreen ? "fixed inset-0 z-[60]" : "relative h-[72vh] min-h-[480px] rounded-2xl border border-slate-200 overflow-hidden shadow-sm")}>
        <div className="relative z-10 flex flex-wrap items-center gap-2 mx-3 mt-3 px-4 py-2 rounded-2xl bg-white/90 backdrop-blur border border-slate-200 shadow-[0_8px_20px_-10px_rgba(15,23,42,0.3)] text-xs">
          <nav className="flex items-center gap-1 font-bold text-slate-600 min-w-0">
            <button onClick={goHome} className="hover:text-indigo-600">E2E</button>
            {block && (
              <>
                <ChevronRight size={12} className="shrink-0" />
                <button
                  onClick={() => {
                    setSelectedLeafId(null);
                    focusBlock(block.id);
                  }}
                  className={cn("truncate hover:text-indigo-600", !leaf && "text-indigo-600")}
                >
                  {block.label}
                </button>
              </>
            )}
            {leaf && (
              <>
                <ChevronRight size={12} className="shrink-0" />
                <span className="truncate text-indigo-600">{leaf.label}</span>
              </>
            )}
          </nav>
          <span className="hidden lg:inline text-[10px] text-slate-400 font-medium ml-2">
            Scroll: zoom · Arrastar: mover · Clique: focar · Duplo clique: aproximar · Esc: voltar
          </span>
          <div className="ml-auto flex items-center gap-2">
            <div className="flex flex-wrap justify-end items-center gap-1" title="Destacar caixas com sistemas desta classificação">
              {[{ id: "", name: "Todas" }, ...data.tags].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTagId(t.id)}
                  aria-pressed={tagId === t.id}
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors",
                    tagId === t.id ? "bg-blue-600 text-white shadow" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                >
                  {t.name}
                </button>
              ))}
            </div>
            <button
              onClick={() => setFullscreen((f) => !f)}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
              title={fullscreen ? "Sair da tela cheia" : "Tela cheia"}
            >
              {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
          </div>
        </div>

        <div
          className="relative flex-1 min-h-0"
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            const id = (e.target as HTMLElement).getAttribute?.("data-id");
            if (!id || !e2eModel.blocks.some((b) => b.id === id)) return;
            e.preventDefault();
            setSelectedBlockId(id);
            setSelectedLeafId(null);
            focusBlock(id);
          }}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            nodeTypes={nodeTypes as any}
            edgeTypes={edgeTypes as any}
            fitView
            minZoom={0.2}
            maxZoom={8}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            zoomOnDoubleClick={false}
            onNodeClick={(_, n) => {
              setSelectedBlockId(n.id);
              setSelectedLeafId(null);
              focusBlock(n.id);
            }}
          >
            <Background gap={26} size={1.4} color="#cbd5e1" />
            <Controls showInteractive={false} position="top-left" className="!rounded-xl !overflow-hidden !shadow-lg !border !border-slate-200" />
            <MiniMap pannable zoomable position="bottom-left" nodeColor={(n) => `hsl(${hueOf(n.id)} 75% 70%)`} nodeStrokeColor={(n) => `hsl(${hueOf(n.id)} 75% 45%)`} nodeBorderRadius={8} className="!rounded-xl !overflow-hidden !shadow-lg !border !border-slate-200" />
          </ReactFlow>

          {block && (
            <aside
              style={{ "--h": block.hue ?? 220 } as React.CSSProperties}
              className="absolute top-3 right-3 bottom-3 w-72 max-w-[80%] bg-white/95 backdrop-blur border border-slate-200 border-t-4 border-t-[hsl(var(--h)_75%_48%)] rounded-2xl shadow-[0_20px_40px_-16px_rgba(15,23,42,0.35)] flex flex-col text-xs overflow-hidden"
            >
              <div className="flex items-start gap-2 p-3 border-b border-slate-100">
                <div className="min-w-0 flex-1">
                  <div className="text-[9px] font-black uppercase tracking-widest text-slate-400">{leaf ? "Componente" : "Camada"}</div>
                  <div className="font-black text-slate-900 uppercase leading-tight">{(leaf || block).label}</div>
                </div>
                <button onClick={goUp} className="p-1 rounded hover:bg-slate-100 text-slate-500" title="Voltar (Esc)">
                  <X size={14} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {!leaf && (
                  <>
                    {group?.description && <p className="text-slate-600 leading-relaxed">{group.description}</p>}
                    <div>
                      <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">Relações</div>
                      <ul className="space-y-1">
                        {e2eModel.relations
                          .filter((r) => r.from === block.id || r.to === block.id)
                          .map((r, i) => {
                            const other = r.from === block.id ? r.to : r.from;
                            const arrow = r.both ? "↔" : r.from === block.id ? "→" : "←";
                            return (
                              <li key={i}>
                                <button
                                  className="text-left hover:text-indigo-600"
                                  onClick={() => {
                                    setSelectedBlockId(other);
                                    setSelectedLeafId(null);
                                    focusBlock(other);
                                  }}
                                >
                                  <span className="font-bold">{arrow} {blockLabel(other)}</span>
                                  {r.label && <span className="block text-[10px] text-slate-500">{r.label}</span>}
                                </button>
                              </li>
                            );
                          })}
                      </ul>
                    </div>
                    <div>
                      <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">Componentes</div>
                      <ul className="space-y-0.5">
                        {leavesOf(block).map((l) => (
                          <li key={l.id}>
                            <button className="w-full flex justify-between gap-2 text-left hover:text-indigo-600" onClick={() => selectLeaf(block.id, l.id)}>
                              <span className="truncate">{l.label}</span>
                              <span className="font-mono text-slate-400">{toolsOf(l).length}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
                {leaf && (
                  <>
                    {leafCategories.length === 0 && (
                      <p className="text-slate-500 leading-relaxed">
                        Esta caixa existe apenas no desenho: não há categoria correspondente no portal.
                      </p>
                    )}
                    {leafCategories.map((c) => (
                      <div key={c.id}>
                        <div className="font-bold text-slate-800">{c.title}</div>
                        {c.description && <p className="text-slate-500 leading-relaxed">{c.description}</p>}
                      </div>
                    ))}
                    {leafCategories.length > 0 && (
                      <div>
                        <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                          Sistemas ({toolsOf(leaf).length}){tagId && ` · ${tagName(tagId)}`}
                        </div>
                        {toolsOf(leaf).length === 0 && <p className="text-slate-400">Nenhum sistema cadastrado.</p>}
                        <ul className="space-y-2">
                          {toolsOf(leaf).map((t) => (
                            <li key={t.id} className="border border-slate-200 rounded-lg p-2">
                              <div className="font-bold text-slate-800">{t.name}</div>
                              {t.description && <p className="text-[10px] text-slate-500 leading-snug line-clamp-3">{t.description}</p>}
                              <div className="flex flex-wrap gap-1 mt-1">
                                {(t.tagIds || []).map((id) => (
                                  <span key={id} className="px-1.5 py-px rounded bg-slate-100 text-[9px] font-semibold text-slate-600">{tagName(id)}</span>
                                ))}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </MapContext.Provider>
  );
};

export const E2EArchitectureMap: React.FC<{ data: LandscapeData }> = ({ data }) => (
  <ReactFlowProvider>
    <MapInner data={data} />
  </ReactFlowProvider>
);
