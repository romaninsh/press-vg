# Users list (views with counts, search, columns, row actions, paging)

## What the user sees
`/wp-admin/users.php` (administrators only: `list_users`). Heading "Users" with an "Add User"
button (`create_users`). "Search results for: <q>" after the heading while searching.

- **Views**: `All (6) | Administrator (1) | Editor (1) | Author (2) | Contributor (1) |
  Subscriber (1)`, then `No role (n)` only when someone has no role. A role with 0 people is
  not shown. Links `users.php?role=<key>`, `role=none`.
- **Search box** "Search Users" (button "Search Users").
- **Bulk actions** select: "Bulk actions", "Delete", "Send password reset"; Apply.
  **Change role to…** select (Subscriber, Contributor, Author, Editor, Administrator,
  "— No role for this site —") and a "Change" button (change-role.md).
- **Columns**: checkbox, Username (32 px avatar, login in bold linking to Edit User; your own
  row links to Profile), Name ("First Last", or first, or last, or "—"), Email (mailto link),
  Role (comma list of role names, "None" without a role), Posts (count linking to
  `edit.php?author=<id>`, `0` unlinked). Sortable: Username (default, ascending, caption
  "Table ordered by Username. Ascending."), Email.
- **Row actions** under the username: Edit | Delete (not on your own row) | View (the author's
  archive on the public site, `?author=<id>`) | Send password reset (not on your own row).
- **Paging**: "6 items", 20 per page (Screen Options `users_per_page`), first/prev/next/last.
  Hide columns in Screen Options (`manageuserscolumnshidden`).
- Notices after actions: "User deleted." / "%s users deleted.", "New user created. Edit user",
  "Changed roles.", errors listed in change-role.md and delete-users.md.

## What the original's code does
- `wp-admin/includes/class-wp-users-list-table.php:prepare_items`: `WP_User_Query` with
  `role`, `search = *<q>*`, `orderby` `login` / `email`, `fields = all_with_meta`;
  `role=none` lists `wp_get_users_with_no_role()`.
- `wp-includes/class-wp-user-query.php:prepare_query`: search columns by the text: contains `@`
  -> `user_email`; numeric -> `user_login`, `ID`; starts with `http(s)://` -> `user_url`;
  otherwise `user_login, user_url, user_email, user_nicename, display_name`; `LIKE %q%`.
- `get_views`: counts from `wp-includes/user.php:count_users` ('time' strategy): over the
  `wp_capabilities` rows joined to `wp_users`, `meta_value LIKE '%"<role>"%'` per role, `No role`
  = `meta_value = 'a:0:{}'`, All = number of users that have a `wp_capabilities` row.
- `single_row`: Name from first/last name meta; Posts from `count_many_users_posts`
  (`post_type = 'post'`, status `publish` or `private` for people with `read_private_posts`).
- `get_role_list`: role names from `wp_user_roles`, "None" when empty.

## What the database shows
Reading writes nothing. Seed: 6 users, roles as in roles-and-capabilities.md; Posts column demo
8, aisha 4, maria 4, tom 4, leo 1, sam 0.

## Anti-patterns
- Counting roles with `LIKE '%"editor"%'` over serialized text: we keep the same source of
  truth but compute the person's role once per row in the query table (first role key in
  `wp_capabilities` that is a role in `wp_user_roles`), and count views with a grouped query.
  The LIKE would also count `"editor"` appearing as a capability name; ours doesn't.

## What Vantage already does
- Listing, search, sort, paging and counts over an API entity: `filter:`, `sortable:`,
  `useCount`; nothing to build.
- Desktop: `page/users.yaml` and `page/usermeta.yaml` binder pages over `user` and `usermeta`
  exist; nothing to build.
- Reads per person: the table rule in roles-and-capabilities.md.

## Our design
- **Query table `admin_user`** (`table/admin_user.yaml`, datasource `wp`, read-only, id `ID`),
  one row per `wp_users` row. Columns: `ID, user_login, user_nicename, user_email, user_url,
  user_registered, display_name, first_name, last_name, nickname, description, role, role_name,
  caps_meta, show_admin_bar_front, admin_color, posts, has_content, name, haystack`.
  - meta columns by correlated subqueries on `wp_usermeta` (`first_name`, `last_name`,
    `nickname`, `description`, `show_admin_bar_front`, `admin_color`, `wp_capabilities` as
    `caps_meta`);
  - `role`: the first key of `caps_meta` whose value is `b:1` (`REGEXP_SUBSTR` on
    `s:[0-9]+:"[a-z0-9_-]+";b:1;`, then the quoted key), kept only when the `wp_user_roles`
    option text contains it as a role (`"<key>";a:2:{s:4:"name"`), else `''`. WordPress always
    writes the role first (`WP_User::set_role`), so the first key is the role. No role names are
    hard-coded. `role_name`: that role's `name` from the option (`''` -> the web app shows
    "None");
  - `posts`: `COUNT(*)` of `wp_posts` with `post_type = 'post'` and status `publish` or
    `private`, `post_author = ID`;
  - `has_content`: `EXISTS` a `wp_posts` row of any type or a `wp_links` row owned by the user
    (delete-users.md);
  - `name`: `TRIM(CONCAT(first_name, ' ', last_name))`;
  - `haystack`: `CONCAT_WS(' ', user_login, user_url, user_email, user_nicename, display_name)`.
  Never selects `user_pass` or `user_activation_key`.
- **Query table `admin_user_role_count`** (id `role`): `role`, `role_name`, `users`, one row per
  role with at least one user, plus `none` when `caps_meta = 'a:0:{}'`; `all` comes from
  counting `admin_user` rows that have `caps_meta`. Same rule as `admin_user` (no `list_users`:
  no rows: `invariants: role: { script: }` returning nothing).
- **API** `api/admin.yaml`: entity `users` over `admin_user`, deny writes,
  `filter: [role, user_email, user_login, ID, haystack]`, `default_sort: user_login`,
  `sortable: [user_login, user_email]`; entity `user_role_counts` over `admin_user_role_count`.
- **Search**: the web app sends the WordPress column choice: text with `@` filters
  `user_email` contains; digits filter `user_login` contains or `ID` equals; `http(s)://`
  filters `user_url`... (`user_url` is in `haystack`, so the last two reduce to `haystack`
  contains); otherwise `haystack` contains. Case-insensitive (MySQL collation).
- **Web screen `/users`** (`web/admin/src/pages/UserList.tsx`) on chunk 01's generalised list
  table component (columns, views, row actions, bulk actions, paging), not a copy:
  - views from `user_role_counts`; columns and links as above; avatar = initials of
    `display_name` (Answers: no Gravatar);
  - own row: no checkbox action Delete, title links to `/profile`;
  - row actions Edit (`/users/:id`), Delete (`/users/delete?ids=<id>`, delete-users.md), View
    (the public site's author URL, chunk 07; `?author=<id>` until then). "Send password reset"
    not shown (postponed);
  - bulk Delete opens the confirm screen; "Change role to…" + Change calls `user_set_role`;
  - Screen Options: per page into `users_per_page`, hidden columns into
    `manageuserscolumnshidden`, as chunk 01's Posts list does for its options.
- **Menu**: Users -> All Users (`/users`), Add User (`/users/new`), Profile (`/profile`), shown
  with `list_users`; otherwise a top-level Profile.

## How it is checked
Reads, no scenario: `run_data_script` on `admin_user` returns the 6 seed users with roles
administrator, editor, author, author, contributor, subscriber and posts 8, 4, 4, 4, 1, 0;
`user_role_counts` gives administrator 1, editor 1, author 2, contributor 1, subscriber 1;
access tests in roles-and-capabilities.md (tom lists only himself); side by side with
`users.php`.
