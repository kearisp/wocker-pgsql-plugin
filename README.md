# @wocker/pgsql-plugin

###### Docker workspace for web projects

[![npm version](https://img.shields.io/npm/v/@wocker/pgsql-plugin.svg)](https://www.npmjs.com/package/@wocker/pgsql-plugin)
[![Publish](https://github.com/kearisp/wocker-pgsql-plugin/actions/workflows/publish-latest.yml/badge.svg?event=release)](https://github.com/kearisp/wocker-pgsql-plugin/actions/workflows/publish-latest.yml)
[![License](https://img.shields.io/npm/l/@wocker/pgsql-plugin)](https://github.com/kearisp/wocker-pgsql-plugin/blob/master/LICENSE)

[![npm total downloads](https://img.shields.io/npm/dt/@wocker/pgsql-plugin.svg)](https://www.npmjs.com/package/@wocker/pgsql-plugin)
[![Coverage](https://gist.githubusercontent.com/kearisp/f17f46c6332ea3bb043f27b0bddefa9f/raw/coverage-wocker-pgsql-plugin-latest.svg)](https://github.com/kearisp/wocker-pgsql-plugin/actions/workflows/publish-latest.yml)

> ⚠️ **This plugin is deprecated.** It is replaced by the [db plugin](https://www.npmjs.com/package/@wocker/db-plugin) (provider `pgsql`). It still works, but it gets no new features or fixes.
>
> To migrate your PostgreSQL services:
>
> ```shell
> ws plugin:install db
> ws db:migrate --provider pgsql
> ws plugin:remove pgsql
> ```
>
> The migration copies only the configs: the containers and the data stay where they are and are shared with the db plugin. After it, don't run `ws pgsql:destroy` — it removes the data the migrated instance uses.
>
> If you don't need the db plugin, run `ws pgsql:destroy <name>` for each PostgreSQL service before `ws plugin:remove pgsql`: removing the plugin leaves the containers and the data in place.

## Installation

**Note:** It is recommended to install Wocker globally to ensure accessibility from any directory in your terminal.

```shell
npm i -g @wocker/ws
```

```shell
ws plugin:install pgsql
```


### Completion

Wocker comes with shell completion support to enhance your development workflow. To enable shell completion, run the following command:

```bash
source <(ws completion script)
```

This will enable tab completion for `ws` commands, providing a more convenient and efficient way to interact with the tool.


## Documentation

Wocker is a powerful tool for managing your web project's Docker workspace. It provides a convenient and efficient way to set up and manage your Docker containers.

For more information and detailed usage, please refer to the [documentation](https://kearisp.github.io/wocker).
