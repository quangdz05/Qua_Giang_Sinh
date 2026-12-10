import * as THREE from 'three';

/** Original needle-and-branch tree, preserved separately from the greeting cards. */
export function buildPineTree(tree: THREE.Group, random: () => number) {
  const range = (a: number, b: number) => a + random() * (b - a);
  const dummy = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.12, .26, 7.7, 9), new THREE.MeshStandardMaterial({ color: 0x493323, roughness: .95 }));
  trunk.position.y = 3.9; tree.add(trunk);
  const needleData: { position: THREE.Vector3; direction: THREE.Vector3; length: number; color: THREE.Color }[] = [];
  const branchMaterial = new THREE.MeshStandardMaterial({ color: 0x183e2a, roughness: .9 });
  const branches: { start: THREE.Vector3; end: THREE.Vector3; radius: number }[] = [];
  const greens = [0x164431, 0x245d3e, 0x326448, 0x0c3527, 0x3f6e48, 0x1a4e36];
  const addSpray = (start: THREE.Vector3, direction: THREE.Vector3, length: number, snowy: boolean) => {
    const side = new THREE.Vector3(-direction.z, 0, direction.x).normalize();
    const count = 7;
    for (let s = 0; s < count; s++) {
      const t = s / count, base = start.clone().addScaledVector(direction, t * length);
      for (let n = 0; n < 5; n++) {
        const angle = n / 5 * Math.PI * 2 + random() * .5;
        const dir = direction.clone().multiplyScalar(.42 + t * .4).addScaledVector(side, Math.cos(angle) * .8).add(new THREE.Vector3(0, Math.sin(angle) * .5 + .3, 0)).normalize();
        const isSnow = snowy && n === 1 && random() > .38;
        needleData.push({ position: base, direction: dir, length: range(.18, .35) * (1 - t * .28), color: new THREE.Color(isSnow ? 0xb7cabc : greens[Math.floor(random() * greens.length)]) });
      }
    }
  };
  for (let tier = 0; tier < 15; tier++) {
    const y = .85 + tier * .445;
    const radius = 3.05 * Math.pow(1 - (y - .5) / 7.5, .87);
    const branchCount = Math.round(19 - tier * .55);
    for (let b = 0; b < branchCount; b++) {
      const angle = b / branchCount * Math.PI * 2 + tier * 1.72 + range(-.12, .12);
      const dir = new THREE.Vector3(Math.cos(angle), .11 + tier * .006, Math.sin(angle)).normalize();
      const root = new THREE.Vector3(0, y + range(-.11, .11), 0);
      const end = root.clone().addScaledVector(dir, radius * range(.86, 1.07));
      branches.push({ start: root, end, radius: .016 * (1 - tier / 20) });
      for (let s = 1; s <= 10; s++) {
        const t = s / 10, mid = root.clone().lerp(end, t); mid.y += Math.sin(t * Math.PI) * -.17;
        const side = new THREE.Vector3(-dir.z, 0, dir.x);
        for (const sign of [-1, 1]) {
          const twigDir = dir.clone().multiplyScalar(.65).addScaledVector(side, sign * .78).add(new THREE.Vector3(0, .16, 0)).normalize();
          addSpray(mid, twigDir, (.13 + (1 - t) * .44) * (1 - tier * .027), s > 5 && tier % 2 === 0);
        }
        addSpray(mid, dir, .17, s > 7 && tier % 3 === 0);
      }
    }
  }
  for (let i = 0; i < 85; i++) {
    const y = 6.85 + i / 85 * 1.03, a = i * 2.4;
    addSpray(new THREE.Vector3(0, y, 0), new THREE.Vector3(Math.cos(a) * .6, .65, Math.sin(a) * .6).normalize(), (7.95 - y) * .34, false);
  }
  const branchMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.7, 1, 5), branchMaterial, branches.length);
  branches.forEach((branch, i) => {
    const dir = branch.end.clone().sub(branch.start);
    dummy.position.copy(branch.start).add(branch.end).multiplyScalar(.5); dummy.quaternion.setFromUnitVectors(up, dir.clone().normalize()); dummy.scale.set(branch.radius, dir.length(), branch.radius); dummy.updateMatrix(); branchMesh.setMatrixAt(i, dummy.matrix);
  });
  tree.add(branchMesh);
  const needleGeometry = new THREE.ConeGeometry(.017, 1, 3); needleGeometry.translate(0, .5, 0);
  const needles = new THREE.InstancedMesh(needleGeometry, new THREE.MeshStandardMaterial({ roughness: .78, metalness: .04 }), needleData.length);
  needleData.forEach((needle, i) => {
    dummy.position.copy(needle.position); dummy.quaternion.setFromUnitVectors(up, needle.direction); dummy.scale.set(range(.8, 1.35), needle.length, range(.8, 1.35)); dummy.updateMatrix(); needles.setMatrixAt(i, dummy.matrix); needles.setColorAt(i, needle.color);
  });
  needles.computeBoundingSphere(); tree.add(needles);
  const baubleGeo = new THREE.SphereGeometry(1, 18, 14);
  const mats = [new THREE.MeshStandardMaterial({ color: 0x8f182e, metalness: .76, roughness: .21 }), new THREE.MeshStandardMaterial({ color: 0xe7bf72, metalness: .83, roughness: .22 }), new THREE.MeshStandardMaterial({ color: 0xdacdb0, metalness: .58, roughness: .26 })];
  for (let i = 0; i < 66; i++) {
    const y = range(1.1, 7.15), angle = i * 2.399;
    const r = 3.12 * Math.pow(1 - (y - .5) / 7.5, .87) + .04;
    const ball = new THREE.Mesh(baubleGeo, mats[i % 3]); const size = range(.09, .17);
    ball.scale.setScalar(size); ball.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r); tree.add(ball);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .055, 7), mats[1]); cap.position.copy(ball.position); cap.position.y += size; tree.add(cap);
  }
}
