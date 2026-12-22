import React from "react";
import { Cam, V3 } from "../../lib/three/core";
import { Cabin, Floaters, Raft, ROOM, WATER } from "./cabin";
import { Cook } from "./people";
import { Caustics, Motes, Pool, SeaCanvas, Spot, WaterFace, C } from "./kit";

type CookProps = React.ComponentProps<typeof Cook>;
export type CabinSceneProps = {
  cam: Cam;
  t: number;
  /** torch in his hand 0–1; without it only a faint blue rest light keeps the shapes readable */
  lamp?: number;
  rest?: number;
  water?: number;
  cook?: Partial<CookProps> | null;
  raft?: boolean;
  raftX?: number;
  crates?: boolean;
  front?: boolean;
  bg?: string;
  floaters?: boolean;
  pool?: number;
  dof?: { at: number; range: number; k: number };
  children?: React.ReactNode;
};
/** The cabin with the air pocket: he sits on the mattress, a torch in the room, the sea below him. */
export const CabinScene: React.FC<CabinSceneProps> = ({ cam, t, lamp = 1, rest = 1, water = WATER, cook = {}, raft = true, raftX = 0, crates = true, front = true, bg = "#020d12", floaters = true, pool = 0.4, dof, children }) => {
  const flick = lamp;
  return (
    <SeaCanvas cam={cam} bg={bg} fogColor="#04222a" fog={0.05} env={0.04 + 0.06 * lamp} ao={2} aoR={0.35} bloom={0.6} dof={dof}>
      <hemisphereLight args={["#5fb3b8", "#0a2a30", 0.18 * rest + 0.36 * lamp]} />
      <pointLight position={[0.25, 2.05, 0.85]} intensity={2.4 * flick} color="#ffb463" distance={6} decay={1.7} />
      <Spot p={[0.75, 1.5, 0.95]} to={[-0.35, 1.75, -0.1]} i={9 * flick} color="#ffd2a0" angle={0.62} pen={0.9} shadow />
      <pointLight position={[-0.9, 1.75, 0.7]} intensity={0.55 * rest} color="#3f9fc4" distance={3.2} />
      <pointLight position={[-0.4, 0.6, 0.6]} intensity={1.0 * rest} color="#37b7b4" distance={3} />
      <Cabin />
      {raft ? <Raft y={water - 0.08 + 0.008 * Math.sin(t * 1.6)} p={[raftX, 0.12]} boxes={crates} /> : null}
      {cook ? <Cook clip="Sitting_Idle_Loop" t={t} p={[0, water - 0.55 + 0.008 * Math.sin(t * 1.6), 0.02]} {...cook} /> : null}
      <Pool y={water} s={[ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0]} c={[0, (ROOM.z0 + ROOM.z1) / 2]} t={t} gi={pool * (0.25 + 0.75 * lamp)} glowAt={[-0.6, 0.2]} />
      {front ? <WaterFace x={[ROOM.x0, ROOM.x1]} y={[0, water]} z={ROOM.z1} /> : null}
      <Caustics p={[0, ROOM.h - 0.006, 0]} rot={[Math.PI / 2, 0, 0]} s={[3.2, 2.4]} t={t} o={0.5 * lamp + 0.05} color="#ffcf94" />
      <Caustics p={[0, 1.8, ROOM.z0 + 0.1]} s={[3.2, 1.2]} t={t} o={0.35 * lamp + 0.04} color="#ffcf94" />
      {floaters ? <Floaters y={water} t={t} /> : null}
      <Motes c={[0, 0.6, 0.2]} box={[3.2, 1.2, 2.4]} n={420} t={t} size={0.007} amb={0.3} />
      {children}
    </SeaCanvas>
  );
};
export const WIDE: Cam = { pos: [0.1, 1.55, 5.4], look: [0, 1.25, 0], fov: 46 };
export type { V3 };
export { C };
