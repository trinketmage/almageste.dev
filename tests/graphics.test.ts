import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSoftware } from '../src/lib/graphics.ts';

test('a processor that draws in place of a graphics card is recognised', () => {
	for (const name of [
		'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
		'llvmpipe (LLVM 15.0.7, 256 bits)',
		'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)',
		'Apple Software Renderer',
	])
		assert.ok(isSoftware(name), name);
});

test('a graphics card is not', () => {
	for (const name of [
		'ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro, Unspecified Version)',
		'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
		'Adreno (TM) 640',
		'Mali-G78',
		'Apple GPU',
		'apple metal-3 ',
	])
		assert.ok(!isSoftware(name), name);
});
