import {
  spriteToRects, CHAR_IDLE, CHAR_PHONE, CHAR_SLEEP, furnitureFor, paletteFor,
  FLOOR_COLOR, FLOOR_SEAM, WALL_COLOR, WALL_STRIPE, WALL_BASE,
} from "@/lib/pixels";
import { hashSeed } from "@/lib/rng";
import type { Activity } from "@/lib/types";

function Sprite({ rows, palette, ox, oy, anim, delay }: { rows: string[]; palette: Record<string, string>; ox: number; oy: number; anim?: string; delay?: number }) {
  const rects = spriteToRects(rows, palette).map((r, i) => (
    <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} />
  ));
  // outer <g> positions; inner <g> carries the CSS animation transform so the two don't collide
  return (
    <g transform={`translate(${ox} ${oy})`}>
      {anim ? <g className={anim} style={delay ? { animationDelay: `${delay}ms` } : undefined}>{rects}</g> : rects}
    </g>
  );
}

/** A small window on the back wall — daylit or moonlit to match the hour. */
function Window({ night }: { night: boolean }) {
  const sky = night ? "#181109" : "#caa86a";
  const frame = "#5b4a3a";
  return (
    <g>
      <rect x={42} y={3} width={16} height={13} fill={frame} />
      <rect x={43} y={4} width={14} height={10} fill={sky} />
      {night ? (
        <>
          <rect x={52} y={5} width={3} height={3} fill="#e8dcc0" />
          <rect x={53} y={5} width={1} height={1} fill={sky} />
          <rect x={45} y={10} width={1} height={1} fill="#e8dcc0" />
          <rect x={48} y={6} width={1} height={1} fill="#e8dcc0" />
        </>
      ) : (
        <>
          <rect x={45} y={5} width={3} height={3} fill="#f5e3a4" />
          <rect x={44} y={6} width={1} height={1} fill="#f5e3a4" />
          <rect x={48} y={6} width={1} height={1} fill="#f5e3a4" />
        </>
      )}
      <rect x={49} y={4} width={1} height={10} fill={frame} />
      <rect x={43} y={8} width={14} height={1} fill={frame} />
      <rect x={41} y={15} width={18} height={1} fill="#6f5a45" />
    </g>
  );
}

/** A woven rug to ground the scene and fill the floor. */
function Rug() {
  return (
    <g opacity={0.95}>
      <rect x={20} y={52} width={24} height={1} fill="#5a4226" />
      <rect x={18} y={53} width={28} height={6} fill="#7a5836" />
      <rect x={20} y={59} width={24} height={1} fill="#5a4226" />
      <rect x={23} y={55} width={18} height={2} fill="#a98552" />
    </g>
  );
}

/** A potted plant in the corner — a bit of life. */
function Plant() {
  return (
    <g>
      <rect x={4} y={46} width={2} height={3} fill="#4b692f" />
      <rect x={2} y={48} width={3} height={2} fill="#6abe30" />
      <rect x={6} y={48} width={2} height={3} fill="#4b692f" />
      <rect x={3} y={50} width={4} height={2} fill="#6abe30" />
      <rect x={3} y={54} width={5} height={4} fill="#a05a3c" />
      <rect x={3} y={54} width={5} height={1} fill="#c07a55" />
    </g>
  );
}

export function PixelRoom({ id, activity, opened, asleep, night }: { id: string; activity: Activity; opened: boolean; asleep: boolean; night?: boolean }) {
  const cpal = paletteFor(id);
  const fur = furnitureFor(activity);
  // furniture sits against the wall (upper); the character stands in front of it (lower)
  const fx = fur ? Math.round((64 - fur.w) / 2) : 0;
  const fy = 22;
  const delay = hashSeed(id) % 1600; // desync each agent's idle motion

  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" shapeRendering="crispEdges" preserveAspectRatio="xMidYMid slice" style={{ display: "block" }}>
      {/* wall */}
      <rect x={0} y={0} width={64} height={20} fill={WALL_COLOR} />
      {[8, 16, 24, 32, 40, 48, 56].map((x) => <rect key={x} x={x} y={0} width={1} height={18} fill={WALL_STRIPE} />)}
      <rect x={0} y={18} width={64} height={2} fill={WALL_BASE} />
      <Window night={!!night} />
      {/* floor */}
      <rect x={0} y={20} width={64} height={44} fill={FLOOR_COLOR} />
      {[28, 36, 44, 52, 60].map((y) => <rect key={"h" + y} x={0} y={y} width={64} height={1} fill={FLOOR_SEAM} opacity={0.45} />)}
      {[16, 32, 48].map((x) => <rect key={"v" + x} x={x} y={20} width={1} height={44} fill={FLOOR_SEAM} opacity={0.35} />)}
      <Rug />
      <Plant />
      {/* furniture */}
      {fur && <Sprite rows={fur.rows} palette={fur.palette} ox={fx} oy={fy} />}
      {/* character — asleep lies on the bed (slow breathe), otherwise stands and idly bobs */}
      {asleep
        ? <Sprite rows={CHAR_SLEEP} palette={cpal} ox={Math.round((64 - 16) / 2)} oy={fy + 4} anim="char-breathe" delay={delay} />
        : <Sprite rows={opened ? CHAR_PHONE : CHAR_IDLE} palette={cpal} ox={Math.round((64 - 12) / 2)} oy={45} anim="char-bob" delay={delay} />}
    </svg>
  );
}
