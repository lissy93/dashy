# Contributing

Hey! Thanks for wanting to help out with Dashy 🙌

> [!IMPORTANT]
> Dashy is hand-coded. It's fine to use AI to help you, but slop is not welcome and submissions must be reviewed before you open a PR

## Getting Started

You'll need git, [yarn](https://classic.yarnpkg.com/) and a recent version of [Node](https://nodejs.org/) (22, 24 or 26+).

```bash
git clone https://github.com/Lissy93/dashy.git
cd dashy
yarn
yarn dev
```

Dashy should now be running at <http://localhost:8080>. For more info, see the [Developing](/docs/developing.md) docs.

## What to Contribute

Anything which makes Dashy better for users :) So bug fixes, translations, docs and new features are all welcome.
For anything big, please open an issue first so we can discuss it.
Please don't submit spam PRs (see [#2488](https://github.com/Lissy93/dashy/discussions/2488)).

## Submitting a PR

1. Create a branch, named like `feat/new-widget`, `fix/broken-thing` or `docs/small-update`
2. Make your changes. Keep them small, and reuse existing code where possible
3. Add tests only if the logic is complex, or likely to break again
4. Ensure all checks pass (like `yarn lint`, `yarn typecheck`, `yarn test` and `yarn build`)
5. Review your code and check your changes
6. Open your PR and fill in the template, with a screenshot of any visual changes

### Commit Messages

Start with a [gitmoji](https://gitmoji.dev/), followed by a short summary, and the issue number if there is one.
For example: `🐛 Fixes status checks re-running after search (#2457)`

The most common ones are:
- ✨ New feature
- 🐛 Bug fix
- 📝 Docs
- 🌐 Translations
- ⚡️ Performance

Please star the repo before submitting your PR :)

## PR Types

### Bugs
Found a bug? [Open an issue](https://github.com/Lissy93/dashy/issues/new/choose), and include the steps to reproduce it.

### Security
For anything which is actively exploitable, please instead see [SECURITY.md](/.github/SECURITY.md) for how to report them. We use private branches for security fixes and then publish advisories to notify users.

### Translations
Follow the guide on [Adding a translation](/docs/multi-language-support.md#adding-a-new-language).
All translations must be human-written by a native speaker.

### Other stuff
In our docs, we've got guides for other common tasks too:
- [Building a widget](/docs/development-guides.md#building-a-widget)
- [Creating a theme](/docs/development-guides.md#creating-a-new-theme)
- [Adding a config option](/docs/development-guides.md#adding-a-new-option-in-the-config-file)
- [Sharing your dashboard](/docs/showcase.md#submitting-your-dashboard)
- [Adding a translation](/docs/multi-language-support.md#adding-a-new-language)

## Code of Conduct

Be kind and respectful, and follow our [Code of Conduct](/.github/CODE_OF_CONDUCT.md).
By contributing, you agree that your work is licensed under Dashy's [MIT license](/LICENSE).
