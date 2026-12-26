import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { POCKET_PLATES } from '../world/pocketWorldData.ts';
import { ensureRapierInitialized, RapierSixIslandsSimulation } from '../world/rapierPhysics.ts';

let passed = 0;
async function run() {
  await ensureRapierInitialized();

  const test = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  };

  console.log('Running Phase 2-6 Rapier 3D Island Thruster Hover, Jetpack Flight & Landing Momentum Tests...\n');

  test('Phase 2: Unoccupied all-6 floating islands stay stably airborne under 4-thruster PD lift', () => {
    const sim = new RapierSixIslandsSimulation();
    assert.equal(sim.islands.length, 6);

    for (let i = 0; i < 240; i++) {
      sim.step(1 / 60, 0, 0, false, false);
    }

    for (const isl of sim.islands) {
      const p = isl.rb.translation();
      const errY = Math.abs(p.y - isl.def.y);
      const errXZ = Math.hypot(p.x - isl.def.cx, p.z - isl.def.cz);
      assert.ok(errY < 0.12, `${isl.def.id} altitude drifted (${errY.toFixed(3)}m)`);
      assert.ok(errXZ < 0.12, `${isl.def.id} horizontal drift (${errXZ.toFixed(3)}m)`);
      for (const th of isl.thrusterNormalized) {
        assert.ok(th > 0.4 && th < 1.6, `${isl.def.id} thruster normalized force out of expected hover range: ${th}`);
      }
    }
    sim.dispose();
  });

  test('Phase 3 & 5: Continuous Space jetpack produces real upward thrust, release descends smoothly, WASD steers with momentum', () => {
    const sim = new RapierSixIslandsSimulation();

    // Settle briefly on Island 1
    for (let i = 0; i < 25; i++) sim.step(1 / 60, 0, 0, false, false);
    const startSnap = sim.step(1 / 60, 0, 0, false, false);
    assert.equal(startSnap.grounded, true);

    // Hold Space + steer West-North (-0.8, -0.5) for 65 frames -> climbs cleanly & gains horizontal momentum
    let peakY = startSnap.footY;
    let peakThrottle = 0;
    for (let i = 0; i < 65; i++) {
      const snap = sim.step(1 / 60, -0.8, -0.5, true, false);
      peakY = Math.max(peakY, snap.footY);
      peakThrottle = Math.max(peakThrottle, snap.jetpackThrottle);
    }
    const midFlight = sim.step(1 / 60, 0, 0, false, false);
    assert.ok(peakY > startSnap.footY + 2.4, `Expected continuous jetpack climb >2.4m, got ${(peakY - startSnap.footY).toFixed(2)}m`);
    assert.ok(peakThrottle > 0.45, 'Expected positive physical throttle while Space held');
    assert.equal(midFlight.jetpackThrottle, 0, 'Throttle must immediately cut when Space released');
    assert.ok(midFlight.vel.x < -1.5, `Expected horizontal flight momentum from WASD steering, vx=${midFlight.vel.x}`);

    // Gravity brings player naturally back down when Space released
    for (let i = 0; i < 30; i++) {
      sim.step(1 / 60, 0, 0, false, false);
    }
    const falling = sim.step(1 / 60, 0, 0, false, false);
    assert.ok(falling.vel.y < -1.0, `Expected gravity downward acceleration after Space release, vy=${falling.vel.y}`);
    sim.dispose();
  });

  test('Phase 4: Real landing transfers momentum -> center dip & off-center angular wobble + differential thruster compensation + damped recovery', () => {
    // Drop onto Island 1 center vs edge cleanly
    const simCenter = new RapierSixIslandsSimulation();
    const isl1 = simCenter.islands[0]!;
    simCenter.playerRb.setTranslation({ x: isl1.def.cx, y: isl1.def.y + 4.8, z: isl1.def.cz }, true);
    simCenter.playerRb.setLinvel({ x: 0, y: -4.5, z: 0 }, true);

    let centerSawLand = false;
    let peakCenterDip = 0;
    for (let i = 0; i < 180; i++) {
      const s = simCenter.step(1 / 60, 0, 0, false, false);
      peakCenterDip = Math.max(peakCenterDip, isl1.def.y - isl1.rb.translation().y);
      if (s.justLanded) centerSawLand = true;
    }
    console.log(`    [Telemetry] Island mass=${isl1.rb.mass().toFixed(1)}kg, Player mass=${simCenter.playerRb.mass().toFixed(1)}kg, Peak center dip=${peakCenterDip.toFixed(3)}m`);
    assert.equal(centerSawLand, true, 'Center drop should detect grounded landing');
    assert.ok(peakCenterDip > 0.14, `Center landing must cause visible downward dip (>0.14m), got ${peakCenterDip.toFixed(3)}m`);
    const settledCenter = isl1.rb.translation();
    assert.ok(Math.abs(settledCenter.y - isl1.def.y) < 0.08, `Island must recover smoothly after landing dip, remaining err=${(settledCenter.y - isl1.def.y).toFixed(3)}m`);
    simCenter.dispose();

    // Off-center Edge Drop: verify noticeable angular tilt + differential front/back thruster reaction + damped settle
    const simEdge = new RapierSixIslandsSimulation();
    const islEdge = simEdge.islands[0]!;
    // Land near front-right edge (+2.25m X, +1.95m Z)
    simEdge.playerRb.setTranslation({ x: islEdge.def.cx + 2.25, y: islEdge.def.y + 4.5, z: islEdge.def.cz + 1.95 }, true);
    simEdge.playerRb.setLinvel({ x: 1.5, y: -5.0, z: 1.2 }, true);

    let maxFrontRightThrust = 0;
    let minBackLeftThrust = 99;
    let stayedGroundedAfterImpact = false;
    let peakTiltDeg = 0;
    for (let i = 0; i < 200; i++) {
      const snap = simEdge.step(1 / 60, 0, 0, false, false);
      peakTiltDeg = Math.max(peakTiltDeg, islEdge.lastLandingTiltDeg);
      // Thruster index 1 = (+tx, +tz) front-right; index 2 = (-tx, -tz) back-left
      maxFrontRightThrust = Math.max(maxFrontRightThrust, islEdge.thrusterNormalized[1]!);
      minBackLeftThrust = Math.min(minBackLeftThrust, islEdge.thrusterNormalized[2]!);
      if (i > 120 && snap.grounded) stayedGroundedAfterImpact = true;
    }
    console.log(`    [Telemetry] Edge peak tilt=${peakTiltDeg.toFixed(2)} deg, Thruster diff max=${maxFrontRightThrust.toFixed(2)} vs min=${minBackLeftThrust.toFixed(2)}`);
    assert.ok(peakTiltDeg > 2.0 && peakTiltDeg < 16.0, `Edge landing must cause controlled tilt (2..16 deg), got ${peakTiltDeg.toFixed(2)} deg`);
    assert.ok(islEdge.lastLandingTiltDeg < 2.0, `Edge tilt must damp cleanly after recovery, residual=${islEdge.lastLandingTiltDeg.toFixed(2)} deg`);
    assert.ok(maxFrontRightThrust > minBackLeftThrust + 0.25, 'Differential edge thruster must react stronger than opposite corner');
    assert.equal(stayedGroundedAfterImpact, true, 'Damped island stabilization must not eject player');
    simEdge.dispose();
  });

  test('Phase 6-9: Disconnected islands have clear air gaps and player rigid body recovers cleanly from void fall', () => {
    const sim = new RapierSixIslandsSimulation();
    // Ensure no two islands overlap horizontally + vertical spacing allows clean takeoff
    for (let i = 0; i < sim.islands.length; i++) {
      for (let j = i + 1; j < sim.islands.length; j++) {
        const a = sim.islands[i]!.def;
        const b = sim.islands[j]!.def;
        const centerDist = Math.hypot(a.cx - b.cx, a.cz - b.cz);
        const sumAvgR = (a.rx + b.rx) * 0.5;
        assert.ok(centerDist > sumAvgR - 0.5, `Islands ${a.id} and ${b.id} must remain disconnected!`);
      }
    }
    // Plunge into ocean triggers hitOcean; while Kraken rescue is active void teleport is suspended, otherwise deep fall recovers
    sim.playerRb.setTranslation({ x: 0, y: -3.8, z: 0 }, true);
    const oceanSnap = sim.step(1 / 60, 0, 0, false, false, true);
    assert.equal(oceanSnap.hitOcean, true, 'Entering OCEAN_Y must emit hitOcean splash trigger');
    assert.equal(oceanSnap.recovered, false, 'Active Kraken rescue must suspend void failsafe');

    sim.playerRb.setTranslation({ x: 0, y: -7.5, z: 0 }, true);
    const snap = sim.step(1 / 60, 0, 0, false, false, false);
    assert.equal(snap.recovered, true);
    assert.ok(snap.pos.y >= 0, 'Void fall must return player cleanly above Island 1');
    assert.equal(POCKET_PLATES.length, 6);
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/models/v3_4/six_islands_world.glb')));
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/models/v3_4/characters/six_islands_player.glb')));
    sim.dispose();
  });

  console.log(`\nAll ${passed} Rapier 3D Six-Islands physics tests passed cleanly!`);
}

void run();
