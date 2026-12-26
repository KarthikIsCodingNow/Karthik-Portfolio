import type { PlayerBodyState } from '../world/physics/physicsWorld';

export interface ShieldControlState {
  active: boolean;
  raisedAtMs: number;
  lastParryWindowUsedAtMs: number;
}

export interface JumpControlState {
  coyoteTimer: number;
  jumpBufferTimer: number;
  landTimer: number;
  airTime: number;
  prevGrounded: boolean;
}

export function createInitialShieldState(): ShieldControlState {
  return {
    active: false,
    raisedAtMs: 0,
    lastParryWindowUsedAtMs: -1,
  };
}

/**
 * Left-Click Shield Toggle state machine:
 * SHIELD OFF -> LEFT CLICK -> SHIELD ON -> LEFT CLICK -> SHIELD OFF.
 * Does NOT auto-expire on a timer; records transition timestamp for Perfect Parry.
 */
export function toggleShieldState(
  prev: ShieldControlState,
  nowMs: number,
  forceValue?: boolean
): ShieldControlState {
  const nextActive = forceValue !== undefined ? forceValue : !prev.active;
  if (nextActive === prev.active) return prev;
  if (nextActive) {
    return {
      active: true,
      raisedAtMs: nowMs,
      lastParryWindowUsedAtMs: prev.lastParryWindowUsedAtMs,
    };
  }
  return {
    ...prev,
    active: false,
  };
}

/**
 * Evaluates projectile defense when player shield is raised.
 * Perfect Parry activates ONLY within the initial transition window and cannot be re-triggered
 * continuously while keeping shield toggled on.
 */
export function evaluateShieldDefense(
  state: ShieldControlState,
  impactMs: number,
  parryWindowMs = 420
): { blocked: boolean; perfect: boolean; nextState: ShieldControlState } {
  if (!state.active) {
    return { blocked: false, perfect: false, nextState: state };
  }
  const withinWindow = impactMs - state.raisedAtMs <= parryWindowMs;
  const freshActivation = state.lastParryWindowUsedAtMs < state.raisedAtMs;
  const perfect = withinWindow && freshActivation;
  if (perfect) {
    return {
      blocked: true,
      perfect: true,
      nextState: {
        ...state,
        lastParryWindowUsedAtMs: impactMs,
      },
    };
  }
  return { blocked: true, perfect: false, nextState: state };
}

export function createInitialJumpState(): JumpControlState {
  return {
    coyoteTimer: 0.13,
    jumpBufferTimer: 0,
    landTimer: 0,
    airTime: 0,
    prevGrounded: true,
  };
}

export function requestJump(jump: JumpControlState): void {
  jump.jumpBufferTimer = 0.13;
}

/**
 * Updates coyote time, jump buffering, single-jump enforcement (no mid-air double jump),
 * and landing detection cleanly in sync with PhysicsWorld.
 */
export function stepJumpState(
  jump: JumpControlState,
  player: PlayerBodyState,
  dt: number,
  jumpImpulse = 8.9
): { jumped: boolean; landed: boolean } {
  if (jump.jumpBufferTimer > 0) jump.jumpBufferTimer = Math.max(0, jump.jumpBufferTimer - dt);
  if (jump.landTimer > 0) jump.landTimer = Math.max(0, jump.landTimer - dt);

  if (player.grounded && player.vy <= 0.15) {
    jump.coyoteTimer = 0.13;
  } else {
    jump.coyoteTimer = Math.max(0, jump.coyoteTimer - dt);
  }

  let jumped = false;
  if (jump.jumpBufferTimer > 0 && jump.coyoteTimer > 0) {
    player.vy = jumpImpulse;
    player.grounded = false;
    jump.coyoteTimer = 0;
    jump.jumpBufferTimer = 0;
    jump.airTime = 0;
    jumped = true;
  }

  let landed = false;
  if (!player.grounded) {
    jump.airTime += dt;
  } else {
    if (!jump.prevGrounded && jump.airTime > 0.08) {
      jump.landTimer = 0.18;
      landed = true;
    }
    jump.airTime = 0;
  }
  jump.prevGrounded = player.grounded;

  return { jumped, landed };
}
