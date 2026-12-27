# Tektite

A dark glass theme for Pelican. A soft light sits behind the panel, and every surface blurs and bends it like real glass. It covers the server pages, the admin area and the sign-in page.

Tektite is natural black glass, formed when a meteorite hits the ground.

## Settings

Open **Admin > Plugins** and click the gear next to Tektite. No code needed.

- **Light:** three backgrounds (Nova, Folds, Calm), any color, and how strongly it glows
- **Glass:** blur, curve, tint and corners
- **Layout:** sidebar on the left or right, comfortable or compact spacing

The settings are available in English and German and follow the language of the panel.

## Requirements

- Pelican 1.0.0 or newer
- Node.js 22.12 or newer and Yarn on the panel server, because Pelican rebuilds its assets when a theme is installed. The official Docker image already includes both.

The theme is dark only. The glass is drawn by the graphics card. Browsers that cannot do this show plain dark surfaces instead.

## Install

1. Open **Admin > Plugins**, click **Import from File** and upload `novaplex-tektite.zip`.
2. Open the menu (⋮) next to Tektite and click **Install**. Rebuilding the panel can take a few minutes.
3. Pick the theme. For yourself: choose Tektite in the user menu. For everyone: open the menu (⋮) again and click **Set as Default Theme**.

### If the install fails with "permission denied"

Some panel files belong to another user, often `root` after a manual update. Give them back to your web server user, then click **Install** again. On Debian and Ubuntu:

```
sudo chown -R www-data:www-data /var/www/pelican
```

On Rocky Linux the user is `nginx` or `apache`.

### If the install fails with "globSync" or "yarn: not found"

Node.js on the panel server is too old, or Yarn is missing. On Debian and Ubuntu:

```
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs
sudo npm install -g --force --prefix /usr yarn
```

Both must be installed for the whole system. A Node.js from fnm or nvm only works for your own account, the panel cannot use it. This shows what the panel sees:

```
env -i PATH=/usr/bin:/bin sh -c 'node -v; yarn -v'
```

Then click **Install** again.

## Update

Import the new ZIP file the same way. Your settings are kept.

### After an update of Pelican

An update of Pelican, or a new Docker container, removes the built files of every theme. Until they are built again, the panel shows without the glass. Run this in the panel folder as your web server user:

```
yarn install && yarn build
```

With Docker:

```
docker compose exec panel sh -c "yarn install && yarn build"
```

## Go back to the old look

- For yourself: choose **No Theme** in the user menu.
- For everyone: open the menu (⋮) next to Tektite and click **Disable**.
- If the panel does not load: add `PANEL_PLUGIN_SAFE_MODE=true` to the panel's `.env` file and run `php artisan config:clear`. Pelican then starts without plugins.

## License

Tektite is released under the MIT license, see `LICENSE`.

Mona Sans and JetBrains Mono are included, so the theme loads no fonts from other servers. The fonts are under the SIL Open Font License, see `resources/licenses/`.

## About

Tektite is made by [Novaplex](https://novaplex.xyz).
