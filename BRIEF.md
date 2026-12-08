# Brief

## Who uses it
Site owners and editors (the admin), and the public (the site).

## What it's for
A rewrite of WordPress core on Vantage, as a production app. No server-side rendering: the
public site is an arbitrary React frontend over an API. The admin is near-identical to
wp-admin, excluding plugins. The desktop app mirrors every CRUD for reviewing data.

## Data
WordPress-compatible MySQL: WordPress's own schema, unchanged. A local WordPress (source in
refs/wordpress) runs on the same database as the reference.

## Organisation and design guide
None (personal email domain). The admin follows wp-admin's look closely, without WordPress's
logo or name.

## Look and feel
Admin: Professional and compact. Public site: Basic and readable.

## Defaults taken
- Look and feel styles above.
- Reference WordPress version: latest (7.1.5).
