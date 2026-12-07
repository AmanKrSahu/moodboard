/**
 * Commitlint configuration file
 * Enforces conventional commit message format
 * @see https://commitlint.js.org/
 */
const config = {
  extends: ['@commitlint/config-conventional'],

  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat',
        'fix',
        'docs',
        'style',
        'refactor',
        'perf',
        'test',
        'chore',
        'ci',
        'build',
        'revert',
        'hotfix',
        'security',
        'wip',
        'dx',
        'a11y',
        'ops',
        'merge',
        'config',
        'vendor',
        'experiment',
      ],
    ],

    'scope-enum': [
      2,
      'always',
      [
        'app',
        'api',
        'db',
        'auth',
        'ui',
        'ux',
        'layout',
        'component',
        'constants',
        'util',
        'proxy',
        'validation',
        'error',
        'config',
        'deps',
        'types',
        'tests',
        'e2e',
        'unit',
        'integration',
        'ci',
        'cd',
        'security',
        'collections',
        'reels',
        'notes',
        'tasks',
        'search',
        'dashboard',
        'settings',
        'favorites',
      ],
    ],

    'subject-case': [2, 'always', 'lower-case'],
    'header-max-length': [2, 'always', 72],
    'footer-max-line-length': [2, 'always', 100],
    'body-max-line-length': [2, 'always', 100],

    'type-empty': [2, 'never'],
    'scope-empty': [1, 'never'],
    'subject-empty': [2, 'never'],
    'subject-full-stop': [2, 'never', '.'],

    'body-leading-blank': [2, 'always'],
    'footer-leading-blank': [2, 'always'],
  },
};

export default config;
