import * as THREE from 'three/webgpu';

/** A telescope along x, a body, and two solar panels along y */
export function spacecraft() {
	const group = new THREE.Group();
	const add = (geometry: THREE.BufferGeometry, color: string, x = 0, y = 0, turned = false) => {
		const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardNodeMaterial({ color, roughness: 0.6, metalness: 0.15 }));
		mesh.position.set(x, y, 0);
		if (turned) mesh.rotation.z = -Math.PI / 2;
		group.add(mesh);
	};
	add(new THREE.BoxGeometry(0.15, 0.11, 0.11), '#d9d2c0');
	add(new THREE.CylinderGeometry(0.042, 0.036, 0.14, 24), '#f3eee2', 0.14, 0, true);
	add(new THREE.BoxGeometry(0.1, 0.2, 0.006), '#35538f', 0, 0.165);
	add(new THREE.BoxGeometry(0.1, 0.2, 0.006), '#35538f', 0, -0.165);
	group.scale.setScalar(1.35);
	return group;
}
