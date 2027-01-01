/** A cone made of light, and a plane that cuts it. Every grain on the cut keeps to its own line of the cone. */
import * as THREE from 'three/webgpu';
import { abs, color, cos, exp, Fn, fract, fwidth, hash, If, instancedArray, instanceIndex, mix, positionWorld, screenUV, sign, sin, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl';
import { curve, eccentricity, LEAN, PIVOT } from '../../lib/conics';
import { openStage } from './stage';

const RAD = Math.PI / 180;
const [OUT, UP] = [Math.sin(LEAN * RAD), Math.cos(LEAN * RAD)]; // of one step along a line of the cone
const END = 2.9; // the lines are drawn this far from the tip
const LINES = 144;
const RIDERS = 70_000;
const DUST = 110_000;

type Value = ReturnType<typeof uniform<'float', number>>;
type Float = THREE.Node<'float'>;
const chance = (seed: number) => hash(instanceIndex.add(seed * 400_009));
const onCone = (along: Float, around: Float) =>
	vec3(along.mul(OUT).mul(cos(around)), along.mul(UP), along.mul(OUT).mul(sin(around)));
const points = () => new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, sizeAttenuation: false, blending: THREE.AdditiveBlending });
const round = smoothstep(0.5, 0.1, uv().sub(0.5).length());

function many(material: THREE.PointsNodeMaterial, count: number) {
	const sprite = new THREE.Sprite(material);
	sprite.count = count;
	sprite.frustumCulled = false;
	return sprite;
}

/** The cone: light that streams from its tip along straight lines, both ways */
function cone(count: number, now: Value, slope: Value) {
	const around = chance(1).mul(LINES).floor().div(LINES).mul(2 * Math.PI);
	const speed = chance(2).mul(0.05).add(0.015);
	const along = fract(chance(3).add(now.mul(speed))).sqrt().mul(END).mul(chance(4).lessThan(0.5).select(1, -1));
	const place = onCone(along, around);
	// How far from the plane, which goes through the fixed place
	const above = place.x.sub(PIVOT * Math.tan(LEAN * RAD)).mul(sin(slope)).add(place.y.sub(PIVOT).mul(cos(slope)));
	const close = exp(above.mul(above).mul(-90));
	const edge = smoothstep(END, END * 0.6, abs(along));
	const material = points();
	material.positionNode = place.add(vec3(chance(5), chance(6), chance(7)).sub(0.5).mul(0.012));
	material.sizeNode = mix(1.5, 2.2, close);
	material.colorNode = mix(mix(color('#5b3fb0'), color('#b06fd8'), chance(8)), color('#ffd3ea'), close);
	// What the plane cuts off is fainter
	material.opacityNode = round.mul(edge).mul(mix(0.34, 0.11, smoothstep(-0.02, 0.02, above)).add(close.mul(0.4)));
	return many(material, count);
}

/** The cut. A grain follows its line to the plane, out to where the line ends, and back in from the other side. */
function riders(count: number, now: Value, slope: Value, step: Value) {
	const state = instancedArray(count, 'vec2'); // how far along its line, and how fast
	// More lines on the far side, where the curve opens
	const spread = chance(11).sub(0.5).mul(2);
	const around = mix(spread, sign(spread).mul(abs(spread).pow(1.9)), chance(12).lessThan(0.6).select(1, 0)).add(1).mul(Math.PI);
	const loose = chance(13);

	const height = cos(slope).add(sin(slope).mul(Math.tan(LEAN * RAD))).mul(PIVOT);
	const facing = cos(slope).mul(UP).add(sin(slope).mul(OUT).mul(cos(around)));
	const meets = height.div(facing.abs().max(1e-4).mul(facing.lessThan(0).select(-1, 1)));

	const reset = Fn(() => {
		state.element(instanceIndex).assign(vec2(chance(14).mul(END), 0));
	})().compute(count);

	const advance = Fn(() => {
		const grain = state.element(instanceIndex);
		const along = grain.x.toVar();
		const other = along.mul(meets).lessThan(0);
		// On the wrong half of the cone, the way there is out through the end
		const goal = other.select(sign(along).mul(END * 1.3), meets.clamp(-END * 1.3, END * 1.3));
		const quick = loose.mul(loose).mul(9).add(2.2);
		const next = along.add(goal.sub(along).mul(exp(step.mul(quick).negate()).oneMinus())).toVar();
		If(other.and(abs(next).greaterThan(END * 1.05)), () => {
			next.assign(sign(along).mul(-END * 1.05));
			along.assign(next);
		});
		grain.assign(vec2(next, next.sub(along).div(step.max(1e-3))));
	})().compute(count);

	const along = state.toAttribute().x;
	const fast = smoothstep(0.1, 3, abs(state.toAttribute().y));
	const stray = chance(15).pow(10).mul(0.12).add(0.006);
	const material = points();
	material.positionNode = onCone(along, around).add(vec3(chance(16), chance(17), chance(18)).sub(0.5).mul(stray));
	material.sizeNode = mix(chance(19).pow(3).mul(1.6).add(1.3), 1.2, fast);
	const wave = sin(around.mul(3).sub(now.mul(1.7)).add(chance(20).mul(0.9))).mul(0.5).add(0.5);
	material.colorNode = mix(mix(color('#ff7fb6'), color('#ffe9d2'), wave.pow(2)), color('#8df0d2'), fast);
	material.opacityNode = round.mul(smoothstep(END, END * 0.72, abs(along))).mul(mix(0.5, 0.22, fast)).mul(wave.mul(0.6).add(0.5)).mul(abs(along).mul(0.55).clamp(0.12, 1.4)); // the lines are closer together near the tip
	return { sprite: many(material, count), reset, advance };
}

/** The plane: a faint grid, clearer inside the cone, with the curve itself as a fine line */
function plane() {
	const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
	const { x, y, z } = positionWorld;
	const inside = y.mul(y).mul(Math.tan(LEAN * RAD) ** 2).sub(x.mul(x)).sub(z.mul(z));
	const line = (value: Float, width: number) => smoothstep(width, 0, abs(value).div(fwidth(value).max(1e-5)));
	const grid = uv().sub(0.5).mul(40);
	const cell = abs(fract(grid.sub(0.5)).sub(0.5)).div(fwidth(grid));
	const mesh = smoothstep(1.1, 0, cell.x.min(cell.y));
	const near = smoothstep(2.9, 1.1, vec3(x, y.sub(0.45), z).length());
	const within = smoothstep(-0.002, 0.002, inside);
	material.colorNode = mix(color('#4b8f93'), color('#8df0d2'), within);
	material.opacityNode = mesh.mul(mix(0.1, 0.2, within)).add(within.mul(0.045)).add(line(inside, 1.6).mul(0.55)).mul(near);
	return new THREE.Mesh(new THREE.PlaneGeometry(10, 10), material);
}

export async function mount(host: HTMLElement): Promise<() => void> {
	const slider = host.querySelector<HTMLInputElement>('[name=tilt]')!;
	const face = host.querySelector<HTMLButtonElement>('[data-face]')!;
	const [name, number] = ['name', 'eccentricity'].map((key) => host.querySelector<HTMLElement>(`[data-out=${key}]`)!);
	const presets = [...host.querySelectorAll<HTMLButtonElement>('[data-tilt]')];

	const middle = new THREE.Vector3(0, 0.3, 0);
	const DISTANCE = 11;
	const stage = await openStage(host, {
		camera: { distance: DISTANCE, polar: 1.2, azimuth: 0.85, target: middle.toArray() },
		radius: 2.7,
		glow: { strength: 0.36, radius: 0.55, threshold: 0.1 },
	});
	const { renderer, scene, camera, controls, middle: centre, signal } = stage;
	scene.backgroundNode = mix(color('#2a1038'), color('#0a0410'), smoothstep(0, 0.7, screenUV.sub(centre).length()));

	const [now, slope, step] = [uniform(0), uniform(0), uniform(0)];
	const cut = riders(Math.round(RIDERS * stage.share), now, slope, step);
	const sheet = plane();
	scene.add(cone(Math.round(DUST * stage.share), now, slope), cut.sprite, sheet);
	renderer.compute(cut.reset);

	let tilt = 0;
	let facing = false;
	const normal = new THREE.Vector3();
	const wanted = new THREE.Spherical();
	const current = new THREE.Spherical();

	function frame(seconds: number, playing: boolean) {
		const calm = !playing && matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (playing) now.value += seconds;
		const goal = slider.valueAsNumber;
		tilt = calm || Math.abs(goal - tilt) < 0.02 ? goal : tilt + (goal - tilt) * (1 - Math.exp(-seconds * 3.2));
		slope.value = tilt * RAD;
		normal.set(Math.sin(slope.value), Math.cos(slope.value), 0);
		sheet.position.set(PIVOT * Math.tan(LEAN * RAD), PIVOT, 0);
		sheet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
		step.value = calm ? 10 : seconds;
		renderer.compute(cut.advance);

		if (!facing) return;
		controls.autoRotate = false;
		wanted.setFromVector3(normal);
		wanted.phi = Math.max(0.02, wanted.phi);
		wanted.theta = Math.PI / 2;
		current.setFromVector3(camera.position.clone().sub(middle));
		const ease = calm ? 1 : 1 - Math.exp(-seconds * 3);
		const round = THREE.MathUtils.euclideanModulo(wanted.theta - current.theta + Math.PI, 2 * Math.PI) - Math.PI;
		camera.position.setFromSphericalCoords(DISTANCE, current.phi + (wanted.phi - current.phi) * ease, current.theta + round * ease).add(middle);
		camera.lookAt(middle);
	}

	function show() {
		const value = slider.valueAsNumber;
		name.textContent = curve(value);
		number.textContent = eccentricity(value).toFixed(2);
		slider.setAttribute('aria-valuetext', `${Math.round(value)} degrees: ${name.textContent}, eccentricity ${number.textContent}`);
		for (const preset of presets) preset.setAttribute('aria-pressed', String(preset.textContent === name.textContent));
		stage.wake(3);
	}
	function look(on: boolean) {
		facing = on;
		face.setAttribute('aria-pressed', String(on));
		stage.wake(2.5);
	}
	slider.addEventListener('input', show, { signal });
	for (const preset of presets) {
		preset.addEventListener(
			'click',
			() => {
				slider.value = preset.dataset.tilt!;
				show();
			},
			{ signal }
		);
	}
	face.addEventListener('click', () => look(!facing), { signal });
	controls.addEventListener('start', () => facing && look(false));

	stage.start(frame);
	show();
	return stage.close;
}
