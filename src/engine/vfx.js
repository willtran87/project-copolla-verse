import * as THREE from 'three';

const VFX_COLORS = {
  Fire: [0xff551a, 0xffb703],
  Grass: [0x22c55e, 0xa3e635],
  Water: [0x0ea5e9, 0xbae6fd],
  Electric: [0xfacc15, 0xffffff],
  Rock: [0x78716c, 0xf59e0b],
  Flying: [0x60a5fa, 0xe0e7ff],
  Normal: [0xf8fafc, 0xcbd5e1],
  Catch: [0xfbbf24, 0xfef08a],
  Heal: [0xf472b6, 0x4ade80],
};

export class VfxManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.geo = new THREE.OctahedronGeometry(0.11, 0);
  }

  spawnBurst(origin, style = 'Normal', count = 24, speed = 4.2, life = 0.65) {
    const palette = VFX_COLORS[style] || VFX_COLORS.Normal;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.copy(origin);
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vel = new THREE.Vector3(
        Math.cos(theta) * Math.cos(phi) * spd,
        Math.sin(phi) * spd + 1.4,
        Math.sin(theta) * Math.cos(phi) * spd
      );
      const s = 0.7 + Math.random() * 0.9;
      mesh.scale.setScalar(s);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life,
        maxLife: life,
        gravity: style === 'Rock' ? 9.5 : 3.2,
      });
    }
  }

  spawnStream(fromPos, toPos, style = 'Fire', duration = 0.38) {
    const palette = VFX_COLORS[style] || VFX_COLORS.Normal;
    const count = 18;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.copy(fromPos);
      const frac = i / count;
      const jitter = new THREE.Vector3(
        (Math.random() - 0.5) * 0.55,
        (Math.random() - 0.5) * 0.45,
        (Math.random() - 0.5) * 0.55
      );
      const target = toPos.clone().add(jitter);
      const vel = target.sub(fromPos).divideScalar(duration);
      mesh.position.addScaledVector(vel, -frac * 0.14);
      mesh.scale.setScalar(0.9 + Math.random() * 0.8);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: duration + 0.18,
        maxLife: duration + 0.18,
        gravity: 0,
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 9;
      const ratio = p.life / p.maxLife;
      p.mesh.material.opacity = Math.min(1, ratio * 1.4);
      p.mesh.scale.setScalar(Math.max(0.05, ratio * 1.15));
    }
  }
}
