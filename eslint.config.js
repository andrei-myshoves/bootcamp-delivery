import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import storybook from 'eslint-plugin-storybook'
import formatjs from 'eslint-plugin-formatjs'
import prettier from 'eslint-config-prettier'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
    globalIgnores(['dist', 'node_modules', 'storybook-static', 'coverage']),

    {
        files: ['**/*.{ts,tsx}'],

        extends: [
            js.configs.recommended,
            ...tseslint.configs.recommended,
            reactHooks.configs.flat.recommended,
            reactRefresh.configs.vite,
            ...storybook.configs['flat/recommended'],
            prettier,
        ],

        rules: {
            'react-refresh/only-export-components': [
                'warn',
                {
                    allowConstantExport: true,
                },
            ],
        },

        languageOptions: {
            ecmaVersion: 2020,
            globals: globals.browser,
        },
    },

    {
        files: ['src/**/*.tsx'],
        ignores: ['**/*.test.tsx', '**/*.stories.tsx'],

        plugins: {
            formatjs,
        },

        rules: {
            'formatjs/no-literal-string-in-jsx': [
                'error',
                {
                    props: {
                        include: [
                            [
                                '*',
                                '{alt,label,placeholder,title,subtitle,description,heading,caption,tooltip,text,message,*Title,*Label,*Text,*Message,aria-valuetext,aria-roledescription}',
                            ],
                        ],
                    },
                },
            ],
        },
    },
])
