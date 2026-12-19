import * as THREE from 'three';
import { seededRand, makeMat, makeFlatMat, isClearSightline } from './helpers.js';

// BattleArenaEnvironment: per-biome scene builders.
// Installed onto BattleArenaEnvironment.prototype by ../battleArenaEnv.js (non-enumerable).
export const biomeMethods = {
  _buildMeadowBiome() {
    const g = this._newBiomeGroup('meadow');

    // Distant rolling horizon hills
    const hillMat = this._trackMat(makeFlatMat({ color: 0x5d9c52, roughness: 0.92 }));
    const hillMatFar = this._trackMat(makeFlatMat({ color: 0x4c8a4a, roughness: 0.95 }));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 19.5 + (i % 2) * 3.5;
      const hillGeo = this._getGeo(
        `meadow_hill_${i % 3}`,
        () => new THREE.SphereGeometry(5.2 + (i % 3) * 1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)
      );
      const hill = new THREE.Mesh(hillGeo, i % 2 === 0 ? hillMat : hillMatFar);
      hill.position.set(this.origin.x + Math.cos(a) * r, this.origin.y - 0.1, this.origin.z + Math.sin(a) * r);
      hill.scale.set(1.3, 0.48 + (i % 3) * 0.12, 1.0);
      hill.rotation.y = -a;
      g.add(hill);
    }

    // Classic wooden Route fences framing the back & flanks
    const postGeo = this._trackGeo(new THREE.BoxGeometry(0.18, 0.85, 0.18));
    const railGeo = this._trackGeo(new THREE.BoxGeometry(1.9, 0.11, 0.09));
    const woodMat = this._trackMat(makeFlatMat({ color: 0x8d5b32 }));
    const fenceAngles = [-2.55, -2.18, -1.8, -1.42, -0.58, -0.2, 0.18, 0.56];
    for (const ang of fenceAngles) {
      const r = 9.2;
      const fx = this.origin.x + Math.cos(ang) * r;
      const fz = this.origin.z + Math.sin(ang) * r;
      const fg = new THREE.Group();
      fg.position.set(fx, this.origin.y, fz);
      fg.rotation.y = -ang + Math.PI / 2;
      for (const px of [-0.85, 0.85]) {
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(px, 0.42, 0);
        fg.add(post);
      }
      for (const ry of [0.3, 0.62]) {
        const rail = new THREE.Mesh(railGeo, woodMat);
        rail.position.set(0, ry, 0);
        fg.add(rail);
      }
      g.add(fg);
    }

    // Route wooden signpost behind opponent flank
    const signGroup = new THREE.Group();
    signGroup.position.set(this.origin.x - 4.8, this.origin.y, this.origin.z - 6.8);
    signGroup.rotation.y = 0.42;
    const signPost = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.16, 1.15, 0.16)), woodMat);
    signPost.position.y = 0.57;
    const signBoard = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(1.15, 0.68, 0.12)),
      this._trackMat(makeFlatMat({ color: 0xb67b45 }))
    );
    signBoard.position.y = 1.05;
    signGroup.add(signPost, signBoard);
    g.add(signGroup);

    // Perimeter trees (all outside clear radius & SW sightline)
    const treeCoords = [
      [-8.5, -6.2, 1.15, 'oak'],
      [-5.2, -9.4, 1.35, 'pine'],
      [-1.0, -10.8, 1.2, 'oak'],
      [3.8, -9.8, 1.3, 'pine'],
      [7.8, -7.2, 1.15, 'oak'],
      [10.2, -2.5, 1.25, 'pine'],
      [9.8, 2.8, 1.1, 'oak'],
      [-10.4, -1.8, 1.22, 'pine'],
      [-9.5, 3.2, 1.05, 'oak'],
      [6.4, 7.6, 1.25, 'pine'],
    ];
    for (const [x, z, sc, kind] of treeCoords) {
      this._addTree(g, x, z, sc, kind);
    }

    // Wildflower clusters & swaying tall grass
    const flowerColors = [0xe8b923, 0xe57373, 0x90caf9, 0xd9a7ec];
    const petalGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.12, 0));
    const rand = seededRand(101);
    for (let i = 0; i < 36; i++) {
      const a = rand() * Math.PI * 2;
      const r = 7.4 + rand() * 5.2;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      this._addGrassTuft(g, px - this.origin.x, pz - this.origin.z, i % 2 === 0 ? 0x4ca64a : 0x62b850, 0.9 + rand() * 0.45);
      if (i % 3 === 0) {
        const fMat = this._trackMat(makeFlatMat({ color: flowerColors[i % flowerColors.length] }));
        const fl = new THREE.Mesh(petalGeo, fMat);
        fl.position.set(px + 0.16, this.origin.y + 0.24, pz - 0.1);
        g.add(fl);
      }
    }

    this._addBoulder(g, -6.8, -7.2, 1.1, 0.72, 0.9, 0x7b7872);
    this._addBoulder(g, 8.2, 1.4, 0.9, 0.6, 0.85, 0x73706a);
    this._addClouds(g, 0xdbe6f0, 7, 8.4);
  },

  _buildForestBiome() {
    const g = this._newBiomeGroup('forest');

    // Dense Viridian Forest canopy ring
    const rand = seededRand(202);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const r = 8.4 + (i % 3) * 2.1;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      this._addTree(g, px - this.origin.x, pz - this.origin.z, 1.2 + rand() * 0.55, i % 2 === 0 ? 'pine' : 'oak');
    }

    // Mossy fallen log & boulders
    const logMat = this._trackMat(makeFlatMat({ color: 0x563922 }));
    const mossMat = this._trackMat(makeFlatMat({ color: 0x457d3b }));
    const logGeo = this._trackGeo(new THREE.CylinderGeometry(0.38, 0.42, 3.2, 8));
    logGeo.rotateZ(Math.PI / 2);
    const log = new THREE.Mesh(logGeo, logMat);
    log.position.set(this.origin.x - 4.5, this.origin.y + 0.35, this.origin.z - 7.8);
    log.rotation.y = 0.45;
    g.add(log);

    const patchGeo = this._trackGeo(new THREE.BoxGeometry(1.4, 0.2, 0.55));
    const moss = new THREE.Mesh(patchGeo, mossMat);
    moss.position.set(this.origin.x - 4.5, this.origin.y + 0.68, this.origin.z - 7.8);
    moss.rotation.y = 0.45;
    g.add(moss);

    // Forest grass tufts & mushrooms
    const capGeo = this._trackGeo(new THREE.ConeGeometry(0.22, 0.16, 7));
    const capMat = this._trackMat(makeFlatMat({ color: 0xd14d42 }));
    for (let i = 0; i < 34; i++) {
      const a = rand() * Math.PI * 2;
      const r = 7.4 + rand() * 4.5;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      this._addGrassTuft(g, px - this.origin.x, pz - this.origin.z, 0x3b7f3e, 1.0 + rand() * 0.5);
      if (i % 6 === 0) {
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(px + 0.2, this.origin.y + 0.22, pz + 0.1);
        g.add(cap);
      }
    }

    this._addBoulder(g, 7.6, -5.6, 1.2, 0.85, 1.0, 0x5f6358);
  },

  _buildLabBiome() {
    const g = this._newBiomeGroup('lab');

    const wallMat = this._trackMat(makeMat({ color: 0xcbd5df, roughness: 0.82 }));
    const wainscotMat = this._trackMat(makeMat({ color: 0x52738c, roughness: 0.72 }));
    const trimMat = this._trackMat(makeMat({ color: 0x7c5738, roughness: 0.75 }));
    const woodMat = this._trackMat(makeMat({ color: 0x8b5a34, roughness: 0.72 }));
    const darkMetalMat = this._trackMat(makeMat({ color: 0x3b4754, roughness: 0.45, metalness: 0.45 }));

    // U-shaped Lab walls framing back and sides (kept well open toward SW camera)
    const backWall = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(20.5, 6.2, 0.4)), wallMat);
    backWall.position.set(this.origin.x + 1.0, this.origin.y + 3.1, this.origin.z - 8.8);
    g.add(backWall);

    const backBase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(20.5, 1.45, 0.46)), wainscotMat);
    backBase.position.set(this.origin.x + 1.0, this.origin.y + 0.72, this.origin.z - 8.78);
    g.add(backBase);

    const backRail = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(20.5, 0.14, 0.52)), trimMat);
    backRail.position.set(this.origin.x + 1.0, this.origin.y + 1.46, this.origin.z - 8.76);
    g.add(backRail);

    // Side walls
    const sideWallGeo = this._getGeo('lab_side_wall', () => new THREE.BoxGeometry(0.4, 6.2, 16.0));
    const sideBaseGeo = this._getGeo('lab_side_base', () => new THREE.BoxGeometry(0.46, 1.45, 16.0));
    for (const [sx, rotY] of [
      [-9.0, 0],
      [11.0, 0],
    ]) {
      const sideWall = new THREE.Mesh(sideWallGeo, wallMat);
      sideWall.position.set(this.origin.x + sx, this.origin.y + 3.1, this.origin.z - 1.0);
      sideWall.rotation.y = rotY;
      g.add(sideWall);

      const sideBase = new THREE.Mesh(sideBaseGeo, wainscotMat);
      sideBase.position.set(this.origin.x + sx, this.origin.y + 0.72, this.origin.z - 1.0);
      g.add(sideBase);
    }

    // Large sunlit lab window on back wall looking outside
    const winSkyMat = this._trackMat(
      new THREE.MeshBasicMaterial({ color: 0x7cb9e8 })
    );
    const winGlass = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(4.4, 2.3)), winSkyMat);
    winGlass.position.set(this.origin.x + 0.6, this.origin.y + 3.65, this.origin.z - 8.54);
    g.add(winGlass);

    // Window frame & mullions
    const frameParts = [
      [0, 1.2, 4.6, 0.16],
      [0, -1.2, 4.6, 0.16],
      [-2.25, 0, 0.16, 2.5],
      [2.25, 0, 0.16, 2.5],
      [0, 0, 0.1, 2.3],
    ];
    for (const [fx, fy, fw, fh] of frameParts) {
      const bar = new THREE.Mesh(
        this._getGeo(`lab_win_bar_${fw}_${fh}`, () => new THREE.BoxGeometry(fw, fh, 0.14)),
        trimMat
      );
      bar.position.set(this.origin.x + 0.6 + fx, this.origin.y + 3.65 + fy, this.origin.z - 8.5);
      g.add(bar);
    }

    // Iconic Starter Selection Table behind back-left
    const tableGroup = new THREE.Group();
    tableGroup.position.set(this.origin.x - 2.6, this.origin.y, this.origin.z - 7.1);
    tableGroup.rotation.y = 0.24;
    const tableTop = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.2, 0.18, 1.25)), woodMat);
    tableTop.position.y = 0.95;
    tableGroup.add(tableTop);
    const tableCloth = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(2.8, 0.04, 0.95)),
      this._trackMat(makeMat({ color: 0x2c6e78 }))
    );
    tableCloth.position.y = 1.05;
    tableGroup.add(tableCloth);
    const tableLegGeo = this._getGeo('lab_table_leg', () => new THREE.BoxGeometry(0.14, 0.92, 0.14));
    for (const lx of [-1.35, 1.35]) {
      for (const lz of [-0.46, 0.46]) {
        const leg = new THREE.Mesh(tableLegGeo, woodMat);
        leg.position.set(lx, 0.46, lz);
        tableGroup.add(leg);
      }
    }
    // 3 Joeballs resting on display cushions
    const topHemGeo = this._trackGeo(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2));
    const botHemGeo = this._trackGeo(
      new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
    );
    const redMat = this._trackMat(makeMat({ color: 0xc92a2a, roughness: 0.35 }));
    const whiteBallMat = this._trackMat(makeMat({ color: 0xd0d7de, roughness: 0.4 }));
    for (const bx of [-0.85, 0, 0.85]) {
      const top = new THREE.Mesh(topHemGeo, redMat);
      top.position.set(bx, 1.22, 0);
      const bot = new THREE.Mesh(botHemGeo, whiteBallMat);
      bot.position.set(bx, 1.22, 0);
      tableGroup.add(top, bot);
    }
    g.add(tableGroup);

    // Tall Research Bookshelves on back-left and side wall
    const shelfBookColors = [0xb93838, 0x2f6fa8, 0x3b8c52, 0xc7922c, 0x6b4c9a];
    const shelfFrameGeo = this._getGeo('lab_shelf_frame', () => new THREE.BoxGeometry(2.4, 3.6, 0.72));
    for (const [bx, bz, rotY] of [
      [-6.5, -7.8, 0.08],
      [-8.3, -4.5, Math.PI / 2],
      [6.8, -7.8, -0.08],
    ]) {
      const shelf = new THREE.Group();
      shelf.position.set(this.origin.x + bx, this.origin.y, this.origin.z + bz);
      shelf.rotation.y = rotY;
      const frame = new THREE.Mesh(shelfFrameGeo, woodMat);
      frame.position.y = 1.8;
      shelf.add(frame);
      for (let row = 0; row < 3; row++) {
        for (let b = 0; b < 6; b++) {
          const book = new THREE.Mesh(
            this._getGeo(`lab_book_${b % 2}`, () => new THREE.BoxGeometry(0.28, 0.52 + (b % 2) * 0.1, 0.5)),
            this._trackMat(makeMat({ color: shelfBookColors[(row * 6 + b) % shelfBookColors.length] }))
          );
          book.position.set(-0.82 + b * 0.33, 0.82 + row * 0.95, 0.18);
          shelf.add(book);
        }
      }
      g.add(shelf);
    }

    // Lab Computer Workstation with glowing cyan monitor
    const deskGroup = new THREE.Group();
    deskGroup.position.set(this.origin.x + 4.3, this.origin.y, this.origin.z - 7.15);
    deskGroup.rotation.y = -0.32;
    const deskTop = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.4, 0.14, 1.1)), darkMetalMat);
    deskTop.position.y = 0.95;
    deskGroup.add(deskTop);
    const deskLegGeo = this._getGeo('lab_desk_leg', () => new THREE.BoxGeometry(0.12, 0.92, 0.85));
    for (const lx of [-1.0, 1.0]) {
      const leg = new THREE.Mesh(deskLegGeo, darkMetalMat);
      leg.position.set(lx, 0.46, 0);
      deskGroup.add(leg);
    }
    const screenMat = this._trackMat(
      makeMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75, roughness: 0.25 })
    );
    const monCase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.15, 0.76, 0.14)), darkMetalMat);
    monCase.position.set(0, 1.48, -0.15);
    const monScreen = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(0.98, 0.58)), screenMat);
    monScreen.position.set(0, 1.48, -0.07);
    deskGroup.add(monCase, monScreen);
    this._pulseEmissives.push({ mat: screenMat, parent: g, base: 0.75, amp: 0.18, speed: 1.8 });
    g.add(deskGroup);

    // Overhead ceiling beams & pendant lamps
    const beamGeo = this._getGeo('lab_ceiling_beam', () => new THREE.BoxGeometry(20.5, 0.28, 0.36));
    for (const bz of [-3.5, -7.2]) {
      const beam = new THREE.Mesh(beamGeo, trimMat);
      beam.position.set(this.origin.x + 1.0, this.origin.y + 6.1, this.origin.z + bz);
      g.add(beam);
    }

    // Subtle indoor League & Arena wall banners (framed cleanly above shelves/window)
    this._addStadiumBanner(g, -4.6, 4.75, -8.52, 0, 'COPOLLA JOE LEAGUE', 3.7, 0.92, {
      bgHex: '#1b3554',
      accentHex: '#254a73',
      trimHex: '#d9a834',
      textHex: '#fef3c7',
      frameHex: 0x7c5c26,
    });
    this._addStadiumBanner(g, 5.8, 4.75, -8.52, 0, 'COPOLLAMON ARENA', 3.7, 0.92, {
      bgHex: '#1b3554',
      accentHex: '#254a73',
      trimHex: '#d9a834',
      textHex: '#fef3c7',
      frameHex: 0x7c5c26,
    });
    this._addStadiumBanner(g, 10.72, 3.85, -4.0, -Math.PI / 2, 'JOE CHAMPIONSHIP', 4.1, 1.02, {
      bgHex: '#5b1d2e',
      accentHex: '#7e2236',
      trimHex: '#d9a834',
      textHex: '#fef3c7',
      frameHex: 0x7c5c26,
    });
  },

  _buildGymBiome() {
    const g = this._newBiomeGroup('gym');

    const stoneMat = this._trackMat(makeMat({ color: 0x475569, roughness: 0.85 }));
    const seatMat = this._trackMat(makeMat({ color: 0x334155, roughness: 0.82 }));
    const colMat = this._trackMat(makeMat({ color: 0x94a3b8, roughness: 0.72 }));
    const steelMat = this._trackMat(makeMat({ color: 0x3b4454, metalness: 0.5, roughness: 0.45 }));

    // Curved spectator bleachers along the back & sides
    const stepGeo = this._getGeo('gym_bleacher_step', () => new THREE.BoxGeometry(3.2, 0.75, 1.35));
    for (let seg = 0; seg < 11; seg++) {
      const ang = -Math.PI * 0.92 + (seg / 10) * Math.PI * 1.1;
      for (let tier = 0; tier < 3; tier++) {
        const r = 10.6 + tier * 1.45;
        const step = new THREE.Mesh(stepGeo, tier % 2 === 0 ? stoneMat : seatMat);
        step.position.set(this.origin.x + Math.cos(ang) * r, this.origin.y + 0.38 + tier * 0.68, this.origin.z + Math.sin(ang) * r);
        step.rotation.y = -ang + Math.PI / 2;
        g.add(step);
      }
    }

    // Fluted stadium pillars + swaying crimson/gold Gym Banners
    const colGeo = this._trackGeo(new THREE.CylinderGeometry(0.46, 0.54, 6.8, 12));
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI * 0.88 + (i / 5) * Math.PI * 1.02;
      const r = 9.4;
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(this.origin.x + px, this.origin.y + 3.4, this.origin.z + pz);
      g.add(col);
      this._addBanner(g, px * 0.93, 4.6, pz * 0.93, -ang + Math.PI / 2, i % 2 === 0 ? 0xb91c1c : 0x1d4ed8, 0xd4a338);
    }

    // Overhead steel floodlight rig & corner pylons
    const lampMat = this._trackMat(
      makeMat({ color: 0xdbeafe, emissive: 0x60a5fa, emissiveIntensity: 0.72, roughness: 0.3 })
    );
    const truss = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(9.4, 0.14, 8, 40, Math.PI * 1.15)), steelMat);
    truss.rotation.x = Math.PI / 2;
    truss.rotation.z = -Math.PI * 0.95;
    truss.position.set(this.origin.x, this.origin.y + 6.9, this.origin.z);
    g.add(truss);

    const lampGeo = this._getGeo('gym_lamp', () => new THREE.BoxGeometry(1.1, 0.35, 0.45));
    for (const [lx, lz] of [
      [-6.5, -6.5],
      [0, -9.2],
      [6.5, -6.5],
    ]) {
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(this.origin.x + lx, this.origin.y + 6.75, this.origin.z + lz);
      lamp.lookAt(this.origin.x, this.origin.y, this.origin.z);
      g.add(lamp);
    }

    // Corner arena pylons
    const pylonGeo = this._trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 1.35, 8));
    for (const [px, pz] of [
      [-5.6, -5.8],
      [6.2, -5.8],
      [6.8, 3.6],
    ]) {
      const pylon = new THREE.Mesh(pylonGeo, steelMat);
      pylon.position.set(this.origin.x + px, this.origin.y + 0.67, this.origin.z + pz);
      g.add(pylon);
    }

    // Perimeter stadium banners centered in open bays between pillars (clear of vertical drapes)
    const gymBannerSpecs = [
      [-Math.PI * 0.574, 'COPOLLA JOE LEAGUE', '#5c1824', '#991b1b'],
      [-Math.PI * 0.37, 'COPOLLAMON ARENA', '#102a4e', '#1d4ed8'],
      [-Math.PI * 0.166, 'JOE CHAMPIONSHIP', '#5c1824', '#991b1b'],
    ];
    for (const [ang, label, bgHex, accentHex] of gymBannerSpecs) {
      const r = 9.15;
      this._addStadiumBanner(
        g,
        Math.cos(ang) * r,
        3.55,
        Math.sin(ang) * r,
        -ang - Math.PI / 2,
        label,
        3.85,
        0.96,
        { bgHex, accentHex, trimHex: '#d9a834', textHex: '#fef3c7', frameHex: 0x3b4454 }
      );
    }
  },

  _buildCaveBiome() {
    const g = this._newBiomeGroup('cave');
    const rockMat = this._trackMat(makeFlatMat({ color: 0x45413e, roughness: 0.94 }));
    const spireMat = this._trackMat(makeFlatMat({ color: 0x57534e, roughness: 0.9 }));

    // Jagged cavern walls & stalagmites
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 10.0 + (i % 3) * 2.2;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      const h = 3.5 + (i % 4) * 1.4;
      const col = new THREE.Mesh(
        this._getGeo(`cave_stalagmite_${i % 4}`, () => new THREE.ConeGeometry(1.75 + (i % 2) * 0.6, h, 6)),
        i % 2 === 0 ? rockMat : spireMat
      );
      col.position.set(px, this.origin.y + h * 0.45, pz);
      col.rotation.y = a;
      g.add(col);
    }

    // Glowing amethyst & cyan crystal clusters
    const crystalGeo = this._trackGeo(new THREE.ConeGeometry(0.28, 1.35, 5));
    const crystalColors = [
      [0xa855f7, 0x7e22ce],
      [0x38bdf8, 0x0284c7],
    ];
    for (const [idx, [cx, cz]] of [
      [-6.5, -5.8],
      [-2.2, -8.5],
      [4.5, -7.2],
      [7.8, -3.2],
      [7.2, 4.4],
      [-8.0, 0.2],
    ].entries()) {
      const [col, em] = crystalColors[idx % crystalColors.length];
      const mat = this._trackMat(
        makeFlatMat({ color: col, emissive: em, emissiveIntensity: 0.85, roughness: 0.28 })
      );
      const cluster = new THREE.Group();
      cluster.position.set(this.origin.x + cx, this.origin.y, this.origin.z + cz);
      for (let k = 0; k < 3; k++) {
        const cr = new THREE.Mesh(crystalGeo, mat);
        cr.position.set((k - 1) * 0.25, 0.48 + (k === 1 ? 0.25 : 0), (k % 2) * 0.16);
        cr.rotation.z = (k - 1) * 0.28;
        cr.scale.setScalar(k === 1 ? 1.15 : 0.78);
        cluster.add(cr);
      }
      g.add(cluster);
      this._pulseEmissives.push({ mat, parent: g, base: 0.82, amp: 0.26, speed: 1.9 + idx * 0.2 });
    }
  },

  _buildRockBiome() {
    const g = this._newBiomeGroup('rock');
    const mesaMat = this._trackMat(makeFlatMat({ color: 0x9c7b59, roughness: 0.92 }));
    const spireMat = this._trackMat(makeFlatMat({ color: 0xb58f67, roughness: 0.9 }));

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 11.2 + (i % 3) * 2.5;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      const h = 2.8 + (i % 4) * 1.15;
      const mesa = new THREE.Mesh(
        this._getGeo(
          `rock_mesa_${i % 2}_${i % 3}_${i % 4}`,
          () => new THREE.CylinderGeometry(1.1 + (i % 2) * 0.5, 2.1 + (i % 3) * 0.4, h, 7)
        ),
        i % 2 === 0 ? mesaMat : spireMat
      );
      mesa.position.set(px, this.origin.y + h * 0.48, pz);
      mesa.rotation.y = a;
      g.add(mesa);
    }

    for (const [bx, bz, s] of [
      [-6.8, -5.8, 1.15],
      [3.5, -8.2, 1.3],
      [7.8, -1.8, 1.05],
      [-8.5, -1.2, 0.95],
    ]) {
      this._addBoulder(g, bx, bz, s, s * 0.72, s, 0x8f7458);
    }
    this._addClouds(g, 0xdfcdb5, 6, 8.6);
  },

  _buildEmberBiome() {
    const g = this._newBiomeGroup('ember');
    const basaltMat = this._trackMat(makeFlatMat({ color: 0x2c2220, roughness: 0.94 }));
    const magmaMat = this._trackMat(
      makeMat({ color: 0xea580c, emissive: 0xf97316, emissiveIntensity: 0.92, roughness: 0.38 })
    );
    this._pulseEmissives.push({ mat: magmaMat, parent: g, base: 0.85, amp: 0.32, speed: 2.3 });

    // Basalt spires
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 10.8 + (i % 3) * 2.4;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      const h = 3.2 + (i % 4) * 1.4;
      const spire = new THREE.Mesh(
        this._getGeo(`ember_spire_${i % 4}`, () => new THREE.ConeGeometry(1.5, h, 6)),
        basaltMat
      );
      spire.position.set(px, this.origin.y + h * 0.45, pz);
      spire.rotation.y = a;
      g.add(spire);
    }

    // Glowing magma pools outside arena clear radius
    const poolGeo = this._trackGeo(new THREE.CylinderGeometry(1.5, 1.6, 0.05, 14));
    for (const [lx, lz, sx, sz] of [
      [-6.2, -7.2, 1.4, 0.9],
      [2.6, -8.5, 1.6, 1.0],
      [8.2, -4.2, 1.2, 1.3],
      [-8.5, -1.6, 1.1, 1.2],
    ]) {
      const pool = new THREE.Mesh(poolGeo, magmaMat);
      pool.position.set(this.origin.x + lx, this.origin.y + 0.02, this.origin.z + lz);
      pool.scale.set(sx, 1, sz);
      g.add(pool);
    }
  },

  _buildWaterBiome() {
    const g = this._newBiomeGroup('water');
    const rockMat = this._trackMat(makeFlatMat({ color: 0x5c6873, roughness: 0.9 }));
    const woodMat = this._trackMat(makeFlatMat({ color: 0x735238, roughness: 0.88 }));

    // Coastal sea stacks / reef rocks
    for (const [rx, rz, sx, sy] of [
      [-7.4, -6.5, 1.5, 2.2],
      [-2.2, -9.8, 2.2, 3.1],
      [5.5, -8.4, 1.9, 2.6],
      [9.4, -2.2, 1.6, 1.8],
      [-9.4, -0.5, 1.4, 1.5],
    ]) {
      const stack = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(sx, sy, 7)), rockMat);
      stack.position.set(this.origin.x + rx, this.origin.y + sy * 0.44, this.origin.z + rz);
      g.add(stack);
    }

    // Weathered wooden pier posts
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 1.45, 8));
    for (const [px, pz] of [
      [-5.8, -5.2],
      [-4.2, -6.8],
      [7.4, 1.8],
      [8.0, 3.6],
    ]) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(this.origin.x + px, this.origin.y + 0.65, this.origin.z + pz);
      g.add(post);
    }

    // Gently pulsing water foam rings around both pads
    const foamGeo = this._trackGeo(new THREE.TorusGeometry(1.75, 0.035, 6, 36));
    foamGeo.rotateX(Math.PI / 2);
    for (const [idx, pos] of [this.playerPos, this.wildPos].entries()) {
      const foamMat = this._trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xd8f1ff,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        })
      );
      const ring = new THREE.Mesh(foamGeo, foamMat);
      ring.position.set(pos.x, this.origin.y + 0.025, pos.z);
      ring.scale.set(1.22, 1, 0.86);
      ring.rotation.y = -Math.PI / 4;
      g.add(ring);
      this._waterRings.push({ ring, mat: foamMat, phase: idx * Math.PI });
    }

    this._addClouds(g, 0xd8eaf8, 6, 8.2);
  },

  _buildFrostBiome() {
    const g = this._newBiomeGroup('frost');
    const iceMat = this._trackMat(
      makeFlatMat({ color: 0x99d6f2, emissive: 0x2278a8, emissiveIntensity: 0.25, roughness: 0.25 })
    );
    const snowMat = this._trackMat(makeFlatMat({ color: 0xc2d5e5, roughness: 0.92 }));

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 9.4 + (i % 3) * 2.1;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      if (i % 2 === 0) {
        const h = 2.6 + (i % 4) * 1.1;
        const spire = new THREE.Mesh(
          this._getGeo(`frost_spire_${i % 4}`, () => new THREE.ConeGeometry(0.85, h, 5)),
          iceMat
        );
        spire.position.set(px, this.origin.y + h * 0.48, pz);
        spire.rotation.y = a;
        g.add(spire);
      } else {
        this._addTree(g, px - this.origin.x, pz - this.origin.z, 1.05 + (i % 3) * 0.2, 'pine', true);
      }
    }

    const driftGeo = this._getGeo(
      'frost_drift',
      () => new THREE.SphereGeometry(2.1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5)
    );
    for (const [sx, sz] of [
      [-6.5, -7.2],
      [6.4, -7.2],
      [8.2, 2.4],
    ]) {
      const drift = new THREE.Mesh(driftGeo, snowMat);
      drift.position.set(this.origin.x + sx, this.origin.y - 0.05, this.origin.z + sz);
      drift.scale.set(1.4, 0.4, 1.0);
      g.add(drift);
    }
    this._addClouds(g, 0xcfdce8, 5, 8.6);
  },

  _buildSummitBiome() {
    const g = this._newBiomeGroup('summit');
    const marbleMat = this._trackMat(makeMat({ color: 0xbec0d6, roughness: 0.68 }));
    const goldMat = this._trackMat(makeMat({ color: 0xc99c2e, metalness: 0.58, roughness: 0.34 }));
    const pedestalMat = this._trackMat(makeMat({ color: 0x4c3c72, roughness: 0.78 }));

    // Grand marble colonnade & royal banners
    const colGeo = this._trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 6.6, 12));
    const capGeo = this._trackGeo(new THREE.BoxGeometry(1.15, 0.28, 1.15));
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI * 0.88 + (i / 5) * Math.PI * 1.02;
      const r = 9.2;
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;
      const col = new THREE.Mesh(colGeo, marbleMat);
      col.position.set(this.origin.x + px, this.origin.y + 3.3, this.origin.z + pz);
      const base = new THREE.Mesh(capGeo, goldMat);
      base.position.set(this.origin.x + px, this.origin.y + 0.14, this.origin.z + pz);
      const top = new THREE.Mesh(capGeo, goldMat);
      top.position.set(this.origin.x + px, this.origin.y + 6.6, this.origin.z + pz);
      g.add(col, base, top);
      this._addBanner(g, px * 0.92, 4.7, pz * 0.92, -ang + Math.PI / 2, 0x7e1d36, 0xc99c2e);
    }

    // Ceremonial Braziers flanking back of enemy platform
    const bowlGeo = this._trackGeo(new THREE.CylinderGeometry(0.55, 0.28, 0.45, 8));
    const pedGeo = this._trackGeo(new THREE.CylinderGeometry(0.3, 0.42, 0.9, 8));
    const flameGeo = this._trackGeo(new THREE.ConeGeometry(0.32, 0.82, 6));
    const flameMat = this._trackMat(
      makeMat({ color: 0xfbbf24, emissive: 0xf97316, emissiveIntensity: 1.05, roughness: 0.2 })
    );
    for (const [idx, [bx, bz]] of [
      [-3.8, -6.9],
      [6.4, -5.2],
    ].entries()) {
      const ped = new THREE.Mesh(pedGeo, pedestalMat);
      ped.position.set(this.origin.x + bx, this.origin.y + 0.45, this.origin.z + bz);
      const bowl = new THREE.Mesh(bowlGeo, goldMat);
      bowl.position.set(this.origin.x + bx, this.origin.y + 1.05, this.origin.z + bz);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(this.origin.x + bx, this.origin.y + 1.55, this.origin.z + bz);
      g.add(ped, bowl, flame);
      this._brazierFlames.push({ mesh: flame, baseY: this.origin.y + 1.55, phase: idx * 1.7 });
    }

    // Golden Champion ceiling crown ring
    const crownRing = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(6.8, 0.09, 8, 48)), goldMat);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.set(this.origin.x, this.origin.y + 6.75, this.origin.z - 1.2);
    g.add(crownRing);

    // Royal League & Championship perimeter banners centered in open bays between columns
    const leagueBannerSpecs = [
      [-Math.PI * 0.574, 'COPOLLA JOE LEAGUE', '#2e1d52', '#4c3280'],
      [-Math.PI * 0.37, 'JOE CHAMPIONSHIP', '#4a1428', '#7e1d36'],
      [-Math.PI * 0.166, 'COPOLLAMON ARENA', '#2e1d52', '#4c3280'],
    ];
    for (const [ang, label, bgHex, accentHex] of leagueBannerSpecs) {
      const r = 8.95;
      this._addStadiumBanner(
        g,
        Math.cos(ang) * r,
        3.65,
        Math.sin(ang) * r,
        -ang - Math.PI / 2,
        label,
        3.85,
        0.96,
        { bgHex, accentHex, trimHex: '#d9a834', textHex: '#fef3c7', frameHex: 0xa67c1e }
      );
    }
  },
};
