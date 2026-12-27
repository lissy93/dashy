
# Developing

This article outlines how to get Dashy running in a development environment, and outlines the basics of the architecture.
If you're adding new features, you may want to check out the [Development Guides](./development-guides.md) docs, for tutorials covering basic tasks.

- [Setting up the Development Environment](#setting-up-the-dev-environment)
  - [Prerequisites](#prerequisites)
  - [Running the App](#running-the-project)
  - [Project Commands](#project-commands)
  - [Environmental Variables](#environmental-variables)
  - [Environment Modes](#environment-modes)
- [Git Strategy](#git-strategy)
  - [Flow](#git-flow)
  - [Branches](#git-branch-naming)
  - [Commit emojis](#commit-emojis)
  - [PR Guidelines](#pr-guidelines)
- [Resources for Beginners](#resources-for-beginners)
- [App Info](#app-info)
- [Code Style Guide](#style-guide)
- [Application Structure](#application-structure)
- [Development Tools](#development-tools)

## Setting up the Dev Environment

### Prerequisites

You will need a recent version of **[Node.js](https://nodejs.org/)** (22, 24 or 26+) to build and serve the application and **[Git](https://git-scm.com/downloads)** to easily fetch the code, and push any changes. If you plan on running or deploying the container, you'll also need **[Docker](https://docs.docker.com/get-docker/)**. You'll also need **[Yarn](https://classic.yarnpkg.com/en/docs/install/)** 1.22 (and you may find [NVM](https://github.com/nvm-sh/nvm) helpful for switching/ managing versions).

### Running the Project

1. Get Code: `git clone https://github.com/Lissy93/dashy.git`
2. Navigate into the directory: `cd dashy`
3. Install dependencies: `yarn`
4. Start dev server: `yarn dev`

Dashy should now be being served on <http://localhost:8080/>. Hot reload is enabled, so making changes to any of the files will trigger them to be rebuilt and the page refreshed.

### Project Commands

#### Basics

- **`yarn build`** - Builds the production bundle into `./dist`. Both the dev and production servers read `user-data/conf.yml` on each request, so a rebuild is only needed when source code or assets change, not when config changes
- **`yarn start`** - Starts the Node server, which serves the built site from `./dist` and the live config from `user-data/`. Run `yarn build` first

#### Development

- **`yarn dev`** - Starts the development server with hot reloading
- **`yarn lint`** - Lints code to ensure it follows a consistent, neat style
- **`yarn typecheck`** - Checks types, with `vue-tsc`
- **`yarn test`** - Runs tests, and outputs results

#### Utils and Checks

- **`yarn validate-config`** - If you have quite a long configuration file, you may wish to check that it's all good to go, before deploying the app. This can be done with `yarn validate-config` or `docker exec -it [container-id] yarn validate-config`. Your config file needs to be in `/user-data/conf.yml` (or within your Docker container at `/app/user-data/conf.yml`). This will first check that your YAML is valid, and then validates it against Dashy's [schema](https://github.com/Lissy93/dashy/blob/master/src/utils/config/ConfigSchema.json).
- **`yarn health-check`** - Checks that the application is up and running on it's specified port, and outputs current status and response times. Useful for integrating into your monitoring service, if you need to maintain high system availability
- **`yarn validate-locales`** - Checks that all the translation files are valid, and shows the coverage for each language

#### Alternate Start Commands

- **`yarn build && yarn start`** - Builds the app, then starts the production Node server. Use this for a manual production-style run on bare metal. With Vite, `conf.yml` is served from `user-data/` at runtime, so config changes only require a page refresh
- **`yarn pm2-start`** - Starts the Node server using [PM2](https://pm2.keymetrics.io/), a process manager for Node.js applications, that helps them stay alive. PM2 has some built-in basic monitoring features, and an optional [management solution](https://pm2.io/). If you are running the app on bare metal, it is recommended to use this start command

#### Notes

- If you are using NPM, replace `yarn` with `npm run`
- If you are using Docker, you can run `validate-config` and `health-check` by preceding them with `docker exec -it [container-id]`. Container ID can be found by running `docker ps`

### Environmental Variables

All environmental variables are optional. Currently there are not many environmental variables used, as most of the user preferences are stored under `appConfig` in the `conf.yml` file.

Set these in your environment, or under `environment` in your Docker compose file. The [`.env`](https://github.com/Lissy93/dashy/blob/master/.env) file is only read by Vite (in dev and at build), so it only works for the `VITE_APP_` variables.

- `NODE_ENV` - Current environment, can be either development, production or test
- `PORT` - The port to expose the running application on
- `HOST` - The address on which the HTTP and HTTPS servers listen. When unset, Node uses `::` if IPv6 is available, or `0.0.0.0` otherwise. On most systems `::` also accepts IPv4 connections (OpenBSD is the exception, so set `HOST=0.0.0.0` there). Set `HOST=0.0.0.0` to listen on IPv4 only, or a specific address to restrict the binding.
- `VITE_APP_DOMAIN` - The address of Dashy's server, if it's not the same as where the frontend is served from
- `VITE_APP_CONFIG_PATH` - Path or URL to your config file, defaults to `/conf.yml`
- `VITE_APP_ROUTING_MODE` - Either `history` (default) or `hash`
- `VITE_APP_BASIC_AUTH_USERNAME` / `VITE_APP_BASIC_AUTH_PASSWORD` - If you're using `BASIC_AUTH_USERNAME` and `BASIC_AUTH_PASSWORD`, set these to the same values to skip the browser's login prompt. They're visible in the frontend, so only use on trusted networks
- `IS_DOCKER` - Set automatically in the Docker image. Indicates if running in container
- `VITE_APP_VERSION` - Again, set automatically using package.json during build time
- `BACKUP_DIR` - Directory for conf.yml backups
- `DISABLE_CONFIG_BACKUPS` - Set to 'true' to skip the pre-save backup step (useful on read-only filesystems or where permissions don't allow it)

For the rest of the server variables (like auth, SSL and the API), see the [Management Docs](/docs/management.md#passing-in-environmental-variables).

### Environment Modes

You can set the environment using the `NODE_ENV` variable. By default, the correct environment should be selected based on the script you run to start the app. The following environments are supported: `production`, `development` and `test`. For more info, see [Vite Env Variables and Modes](https://vite.dev/guide/env-and-mode).

---

## Git Strategy

### Git Flow

Like most Git repos, we are following the [Github Flow](https://docs.github.com/en/get-started/using-github/github-flow) standard.

1. Create a branch (or fork if you don'd have write access)
2. Code some awesome stuff 🧑‍💻
3. Add, commit and push your changes to your branch/ fork
4. Head over to GitHub and create a Pull Request
5. Fill in the required sections in the template, and hit submit
6. Follow up with any reviews on your code
7. Merge 🎉

### Git Branch Naming

The format of your branch name should be something similar to: `[TYPE]/[TICKET]_[TITLE]`
For example, `FEATURE/420_Awesome-feature` or `FIX/690_login-server-error`

### Commit Emojis

Using a single emoji at the start of each commit message, to indicate the type task, makes the commit ledger easier to understand, plus it looks cool.

- 🎨 `:art:` - Improve structure / format of the code.
- ⚡️ `:zap:` - Improve performance.
- 🔥 `:fire:` - Remove code or files.
- 🐛 `:bug:` - Fix a bug.
- 🚑️ `:ambulance:` - Critical hotfix
- ✨ `:sparkles:` - Introduce new features.
- 📝 `:memo:` - Add or update documentation.
- 🚀 `:rocket:` - Deploy stuff.
- 💄 `:lipstick:` - Add or update the UI and style files.
- 🎉 `:tada:` - Begin a project.
- ✅ `:white_check_mark:` - Add, update, or pass tests.
- 🔒️ `:lock:` - Fix security issues.
- 🔖 `:bookmark:` - Make a Release or Version tag.
- 🚨 `:rotating_light:` - Fix compiler / linter warnings.
- 🚧 `:construction:` - Work in progress.
- ⬆️ `:arrow_up:` - Upgrade dependencies.
- 👷 `:construction_worker:` - Add or update CI build system.
- ♻️ `:recycle:` - Refactor code.
- 🩹 `:adhesive_bandage:` - Simple fix for a non-critical issue.
- 🔧 `:wrench:` - Add or update configuration files.
- 🍱 `:bento:` - Add or update assets.
- 🗃️ `:card_file_box:` - Perform database schema related changes.
- ✏️ `:pencil2:` - Fix typos.
- 🌐 `:globe_with_meridians:` - Internationalization and translations.

For a full list of options, see [gitmoji.dev](https://gitmoji.dev/)

### PR Guidelines

Once you've made your changes, and pushed them to your fork or branch, you're ready to open a pull request!

For a pull request to be merged, it must:

- Must be backwards compatible
- The build, lint and tests (run by GH actions) must pass
- There must not be any merge conflicts

When you submit your PR, include the required info, by filling out the PR template. Including:

- A brief description of your changes
- The issue, ticket or discussion number (if applicable)
- For UI relate updates include a screenshot
- If any dependencies were added, explain why it was needed, state the cost associated, and confirm it does not introduce any security issues
- Finally, check the checkboxes, to confirm that the standards are met, and hit submit!

---

## Resources for Beginners

New to Web Development? Glad you're here! Dashy is a pretty simple app, so it should make a good candidate for your first PR. Presuming that you already have a basic knowledge of JavaScript, the following articles should point you in the right direction for getting up to speed with the technologies used in this project:

- [Open Source for Beginners](https://opensource.guide/how-to-contribute/)
- [Introduction to Vue.js](https://vuejs.org/guide/introduction.html)
- [Vue.js Walkthrough](https://www.taniarascia.com/getting-started-with-vue/)
- [ES6 Features](https://github.com/lukehoban/es6features)
- [Definitive guide to SCSS](https://blog.logrocket.com/the-definitive-guide-to-scss/)
- [Complete beginners guide to Docker](https://docker-curriculum.com/)
- [Docker Classroom - Interactive Tutorials](https://training.play-with-docker.com/)
- [Git cheat sheet](https://git-scm.com/cheat-sheet)
- [Basics of using NPM](https://www.freecodecamp.org/news/what-is-npm-a-node-package-manager-tutorial-for-beginners/)

As well as Node, Git and Docker- you'll also need an IDE (e.g. [VS Code](https://code.visualstudio.com/) or [Vim](https://www.vim.org/)) and a terminal (Windows users may find [WSL](https://learn.microsoft.com/en-us/windows/wsl/) more convenient).

---

## App Info

### Style Guide

Linting is done using [ESLint](https://eslint.org/), with the recommended JavaScript and [Vue](https://eslint.vuejs.org/) rules. You can run `yarn lint` to report issues, or `yarn lint --fix` to also fix them. Note that all lint checks must pass before any PR can be merged.

The most significant things to note are:

- Indentation should be done with two spaces
- Strings should use single quotes
- All statements must end in a semi-colon
- The final element in all objects must be preceded with a comma
- Maximum line length is 100
- There must be exactly one blank line between sections, before function names, and at the end of the file
- With conditionals, put else on the same line as your if block's closing brace
- All multiline blocks must use braces
- Avoid console statements in the frontend

Styleguides:

- Vue: [Vue styleguide](https://vuejs.org/style-guide/)
- JavaScript: [github.com/airbnb/javascript](https://github.com/airbnb/javascript)

---

### Application Structure

#### Files in the Root: `./`

```text
╮
├── package.json        # Project meta-data, dependencies and paths to scripts
├── src/                # Project front-end source code
├── server.js           # A Node.js server to serve up the /dist directory
├── services/           # All server-side endpoints and utilities
├── public/             # Static files, copied to /dist as they are
├── user-data/          # Your config file(s), and any other assets
├── tests/              # Unit tests, and other checks
├── index.html          # The page which the app is loaded into
├── vite.config.mjs     # Vite (build tool) configuration
├── Dockerfile          # The blueprint for building the Docker container
├── docker-compose.yml  # A Docker run command
├── .env                # Location for any environmental variables
├── yarn.lock           # Auto-generated list of current packages and version numbers
├── docs/               # Markdown documentation
├── README.md           # Readme, basic info for getting started
├── LICENSE             # License for use
╯
```

#### Frontend Source: `./src/`

```text
./src
├── App.vue                       # Vue.js starting file
├── main.js                       # Main front-end entry point
├── router.js                     # Defines all available application routes
├── store.js                      # Vuex store, manages the config and app state
├── assets                        # Static non-compiled assets
│  ├── fonts                      # .ttf font files
│  ├── locales                    # All app text, each language in a separate JSON file
│  ╰── interface-icons            # SVG icons used in the app
├── components                    # All front-end Vue web components
│  ├── Charts                     # Charting components for dynamically displaying widget data
│  ├── Configuration              # Components relating to the user config pop-up
│  ├── FormElements               # Basic form elements used throughout the app
│  ├── InteractiveEditor          # Components for the interactive UI config editor
│  ├── LinkItems                  # Components for Sections and Link Items
│  ├── MinimalView                # Components used for the startpage / minimal alternative view
│  ├── PageStrcture               # Components relating the main structure of the page
│  ├── Settings                   # Components relating to the quick-settings, in the top-right
│  ├── Widgets                    # All the widgets, see widget docs for a full list
│  ╰── Workspace                  # Components used for the multi-tasking/ Workspace view
├── directives                    # Custom Vue directives, like tooltips and click outside
├── mixins                        # Reusable component bases, extended by other views / components
├── plugins                       # Vue plugins, for showing modals
├── styles                        # Directory of all globally used common SCSS styles
│  ├── color-palette.scss         # All color variable names and default values
│  ├── color-themes.scss          # Imports each of the built-in themes
│  ├── themes                     # Styles for each of the built-in themes
│  ├── dimensions.scss            # Dimensions and sizes as variables
│  ├── global-styles.scss         # Basics and style resets used globally
│  ├── media-queries.scss         # Screen sizes and media queries
│  ├── style-helpers.scss         # SCSS functions used for modifying values
│  ├── typography.scss            # Font and text styles used globally
│  ╰── user-defined-themes.scss   # Empty, put any custom styles or themes here
├── utils                         # Directory of re-used helper functions
│  ├── auth                       # Handles all authentication related actions
│  ├── config                     # The config schema, default values and config helpers
│  ╰── logging                    # Error handling, and printing messages to the console
╰── views                         # Directory of available pages, corresponding to available routes
```

---

## Development Tools

### Performance - Lighthouse

The easiest method of checking performance is to use Chromium's build in auditing tool, Lighthouse. To run the test, open Developer Tools (usually F12) --> Lighthouse and click on the 'Generate Report' button at the bottom.

### Dependencies - BundlePhobia

[BundlePhobia](https://bundlephobia.com/) is a really useful app that lets you analyze the cost of adding any particular dependency to an application
