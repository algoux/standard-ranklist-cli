import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

export default defineConfig({
  root: 'src/web-template',
  resolve: { dedupe: ['svelte'] },
  plugins: [patchRendererCoreCaniuse(), svelte({ emitCss: false })],
  build: {
    outDir: '../../dist/.preview-template-build',
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        manualChunks: undefined,
      },
    },
  },
});

// Vite 2 hoists the circular semver Range/Comparator imports. In the inline bundle
// satisfies() then silently returns false. Use the renderer's actual release bounds.
function patchRendererCoreCaniuse(): Plugin {
  return {
    name: 'patch-renderer-core-caniuse',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      if (!id.endsWith('/standard-ranklist-renderer-component-core/dist/index.js') &&
          !id.endsWith('/packages/core/dist/index.js')) return null;
      const range = code.match(/const srkSupportedVersions = ["']>=(\d+\.\d+\.\d+) (<|<=)(\d+\.\d+\.\d+)["']/);
      const check = 'semver.satisfies(version, srkSupportedVersions)';
      if (!range || !code.includes(check)) this.error('Unexpected SRK renderer version check');
      const [, minimum, operator, maximum] = range;
      const upper = operator === '<' ? 'lt' : 'lte';
      const replacement = [
        'Boolean(semver.valid(version))',
        '!semver.prerelease(version)',
        'semver.gte(version, "' + minimum + '")',
        'semver.' + upper + '(version, "' + maximum + '")',
      ].join(' && ');
      return { code: code.replace(check, replacement), map: null };
    },
  };
}
