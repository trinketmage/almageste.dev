/** What a browser calls its graphics when the processor draws in place of a graphics card */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export const isSoftware = (renderer: string) => SOFTWARE.test(renderer);

/** Whether a graphics card draws here. Without one a scene takes seconds a frame, and the page stops answering. */
export async function hasGraphicsCard(): Promise<boolean> {
	const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
	// Older browsers say nothing about it: WebGL then tells
	if (adapter?.info && !adapter.info.isFallbackAdapter) return !isSoftware(`${adapter.info.vendor} ${adapter.info.architecture} ${adapter.info.description}`);

	const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
	if (!gl) return false;
	// Some browsers only give the real name through the extension, others only without it
	const names = [gl.RENDERER, gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL];
	const software = names.some((name) => name && isSoftware(String(gl.getParameter(name))));
	gl.getExtension('WEBGL_lose_context')?.loseContext(); // a page can only have a few
	return !software;
}
