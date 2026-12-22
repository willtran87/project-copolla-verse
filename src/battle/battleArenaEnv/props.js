import * as THREE from 'three';
import { mergeStaticGroupMeshes } from '../../engine/mergeStaticMeshes.js';
import { createStadiumBannerTexture } from './helpers.js';

// BattleArenaEnvironment: reusable scenery props (trees, clouds, boulders, tufts, banners).
// Installed onto BattleArenaEnvironment.prototype by ../battleArenaEnv.js (non-enumerable).
export const propMethods = {
  _addTree(parent, x, z, scale = 1, kind = 'pine', snow = false) {
    const ox = this.origin.x + x;
    const oz = this.origin.z + z;
    const oy = this.origin.y;
    const group = new THREE.Group();
    group.position.set(ox, oy, oz);
    group.scale.setScalar(scale);

    const trunkGeo = this._getGeo('tree_trunk', () => new THREE.CylinderGeometry(0.22, 0.32, 1.5, 7));
    const trunkMat = this._getFlatMat({ color: 0x6b4423 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.75;
    group.add(trunk);

    if (kind === 'pine') {
      const leafColor = snow ? 0x2d5e4e : 0x2e7d32;
      const leafColorTop = snow ? 0x9fb8c7 : 0x4caf50;
      for (let i = 0; i < 3; i++) {
        const coneGeo = this._getGeo(
          `tree_pine_cone_${i}`,
          () => new THREE.ConeGeometry(1.25 - i * 0.28, 1.45 - i * 0.15, 7)
        );
        const coneMat = this._getFlatMat({ color: i === 2 && snow ? leafColorTop : leafColor });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.y = 1.65 + i * 0.88;
        group.add(cone);
      }
    } else {
      const crownGeo = this._getGeo('tree_oak_crown', () => new THREE.DodecahedronGeometry(1.15, 0));
      const crownMat = this._getFlatMat({ color: snow ? 0x8fb5a8 : 0x3b8c3f });
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 2.25;
      crown.scale.set(1.15, 0.92, 1.15);
      group.add(crown);
    }

    parent.add(group);
    return group;
  },

  _addClouds(parent, color = 0xdbe6f0, count = 6, height = 8.2) {
    const cloudMat = this._getFlatMat({ color, roughness: 0.95 });
    const puffGeo = this._getGeo('cloud_puff', () => new THREE.DodecahedronGeometry(0.95, 0));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.3;
      const radius = 16 + (i % 3) * 3.5;
      const cloud = new THREE.Group();
      for (const [px, py, pz, s] of [
        [-0.75, 0, 0.1, 0.72],
        [0, 0.28, 0, 1.0],
        [0.82, 0.04, -0.1, 0.78],
        [0.2, -0.05, 0.55, 0.62],
      ]) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(s * 1.2, s * 0.72, s);
        cloud.add(m);
      }
      mergeStaticGroupMeshes(cloud, { freezeStatic: true });
      cloud.position.set(
        this.origin.x + Math.cos(angle) * radius,
        this.origin.y + height + (i % 2) * 1.4,
        this.origin.z + Math.sin(angle) * radius
      );
      cloud.rotation.y = -angle;
      parent.add(cloud);
      this._clouds.push({
        group: cloud,
        biomeParent: parent,
        angle,
        radius,
        y: this.origin.y + height + (i % 2) * 1.4,
        speed: 0.018 + (i % 3) * 0.006,
      });
    }
  },

  _addBoulder(parent, x, z, sx = 1.0, sy = 0.8, sz = 1.0, color = 0x7c746b) {
    const geo = this._getGeo('boulder', () => new THREE.DodecahedronGeometry(0.85, 0));
    const mat = this._getFlatMat({ color, roughness: 0.92 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(this.origin.x + x, this.origin.y + sy * 0.35, this.origin.z + z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(x * 0.3, z * 0.5, 0);
    parent.add(mesh);
    return mesh;
  },

  _addGrassTuft(parent, x, z, color = 0x4ca64a, scale = 1) {
    const bladeGeo = this._getGeo('grass_blade', () => new THREE.ConeGeometry(0.11, 0.55, 4));
    const mat = this._getFlatMat({ color });
    const g = new THREE.Group();
    g.position.set(this.origin.x + x, this.origin.y, this.origin.z + z);
    g.scale.setScalar(scale);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(bladeGeo, mat);
      const a = (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.14, 0.25, Math.sin(a) * 0.14);
      m.rotation.set((Math.random() - 0.5) * 0.35, a, (Math.random() - 0.5) * 0.35);
      g.add(m);
    }
    parent.add(g);
    this._swayItems.push({ obj: g, parent, baseRotZ: 0, phase: x * 0.7 + z * 0.4, amp: 0.06, speed: 2.1 });
  },

  _addBanner(parent, x, y, z, rotY, colorHex = 0xb91c1c, trimHex = 0xd9a834) {
    const g = new THREE.Group();
    g.position.set(this.origin.x + x, this.origin.y + y, this.origin.z + z);
    g.rotation.y = rotY;

    const rodGeo = this._getGeo('banner_rod', () => {
      const geo = new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8);
      geo.rotateZ(Math.PI / 2);
      return geo;
    });
    const rodMat = this._getMat({ color: trimHex, metalness: 0.5, roughness: 0.35 });
    const rod = new THREE.Mesh(rodGeo, rodMat);
    g.add(rod);

    const clothGeo = this._getGeo('banner_cloth', () => {
      const geo = new THREE.BoxGeometry(0.88, 2.2, 0.05);
      geo.translate(0, -1.12, 0);
      return geo;
    });
    const clothMat = this._getMat({ color: colorHex, roughness: 0.78 });
    const cloth = new THREE.Mesh(clothGeo, clothMat);
    g.add(cloth);

    const emblemGeo = this._getGeo('banner_emblem', () => {
      const geo = new THREE.CylinderGeometry(0.22, 0.22, 0.07, 16);
      geo.rotateX(Math.PI / 2);
      geo.translate(0, -0.95, 0);
      return geo;
    });
    const emblem = new THREE.Mesh(emblemGeo, rodMat);
    g.add(emblem);

    parent.add(g);
    this._swayItems.push({
      obj: cloth,
      parent,
      baseRotX: 0,
      phase: x * 0.5 + z * 0.3,
      amp: 0.045,
      speed: 1.7,
      axis: 'x',
    });
  },

  _addStadiumBanner(
    parent,
    x,
    y,
    z,
    rotY,
    text,
    width = 4.6,
    height = 1.15,
    { bgHex = '#102a4e', trimHex = '#d9a834', textHex = '#fef3c7', accentHex = '#1e3a5f', frameHex = 0x9c7b2c } = {}
  ) {
    const texKey = `${text}|${bgHex}|${trimHex}|${textHex}|${accentHex}`;
    let tex = this._bannerTexCache.get(texKey);
    if (!tex) {
      tex = this._trackTex(createStadiumBannerTexture(text, bgHex, trimHex, textHex, accentHex));
      this._bannerTexCache.set(texKey, tex);
    }
    let faceMat = this._bannerMatCache.get(texKey);
    if (!faceMat) {
      faceMat = this._getMat({ map: tex, roughness: 0.72 });
      this._bannerMatCache.set(texKey, faceMat);
    }
    const frameKey = `banner_frame_${frameHex}`;
    let frameMat = this._bannerMatCache.get(frameKey);
    if (!frameMat) {
      frameMat = this._getMat({ color: frameHex, roughness: 0.42 });
      this._bannerMatCache.set(frameKey, frameMat);
    }

    const g = new THREE.Group();
    g.position.set(this.origin.x + x, this.origin.y + y, this.origin.z + z);
    g.rotation.y = rotY;

    const boardGeo = this._getGeo(`st_banner_board_${width}_${height}`, () => new THREE.PlaneGeometry(width, height));
    const backingGeo = this._getGeo(
      `st_banner_back_${width}_${height}`,
      () => new THREE.BoxGeometry(width + 0.18, height + 0.16, 0.08)
    );

    const backing = new THREE.Mesh(backingGeo, frameMat);
    backing.position.z = -0.05;
    const face = new THREE.Mesh(boardGeo, faceMat);
    g.add(backing, face);
    parent.add(g);
    return g;
  },
};
