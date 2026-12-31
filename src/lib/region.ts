/** The part of a source file between `// #region name` and `// #endregion`, to print in an article. */
export function region(source: string, name: string): string {
	const [, after] = source.split(`// #region ${name}\n`);
	if (!after) throw new Error(`No region "${name}" in this file`);
	return after.split('// #endregion')[0].trimEnd().replaceAll('\t', '  ');
}
