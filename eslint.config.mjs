import { FlatCompat } from '@eslint/eslintrc'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const compat = new FlatCompat({ baseDirectory: dirname })
const config = [
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'android/**',
      'public/**',
      'audio-review/**',
      'next-env.d.ts',
      'tsconfig.tsbuildinfo',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    rules: {
      // Existing game renderer uses deliberate canvas escape hatches and legacy
      // helper parameters; keep lint useful without rewriting unrelated systems.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-var-requires': 'off',
      '@typescript-eslint/no-this-alias': 'off',
      'prefer-const': 'off',
      'import/no-anonymous-default-export': 'off',
    },
  },
]

export default config
