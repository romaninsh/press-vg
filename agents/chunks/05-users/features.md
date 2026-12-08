# 05 Users, profile and roles: features

Studied 2026-12-08 on WordPress 7.1.5 (refs/wordpress, http://localhost:8080). Scenarios in
`tests/scenarios/users.yaml` and `tests/scenarios/users-roles.yaml`, fixture
`tests/fixtures/users.json`.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Users list: columns Username, Name, Email, Role, Posts; sort by username/email; 20 per page | users.php | class-wp-users-list-table.php | wp_users, wp_usermeta, wp_posts | done | | users-list.md |
| Role views with counts (All, per role, No role) | users.php views | user.php:count_users | wp_usermeta wp_capabilities | done | | users-list.md |
| Search users (email / number / URL / text columns) | users.php search | class-wp-user-query.php | wp_users | done | | users-list.md |
| Row actions Edit, Delete, View | users.php rows | single_row | | done | | users-list.md |
| Screen Options (per page, hidden columns) | users.php | get_items_per_page | users_per_page, manageuserscolumnshidden meta | done | | users-list.md |
| Bulk "Change role to…" | users.php changeit | users.php promote, WP_User::set_role | wp_capabilities, wp_user_level | done | users.yaml#change-role | change-role.md |
| Delete users: confirm screen, Delete all content / Attribute all content to | users.php?action=delete | wp_delete_user | wp_posts, wp_links, wp_usermeta, wp_users | done | users.yaml#delete-reassign, #delete-content | delete-users.md |
| Add User (username, email, names, website, role) | user-new.php | edit_user, wp_insert_user | wp_users + 15 usermeta | done | users.yaml#add-user | add-user.md |
| New users' password value (WordPress's hash of the empty password) | user-new.php | wp_insert_user, wp_check_password | wp_users.user_pass | done | users.yaml#add-user | add-user.md |
| Edit User: names, nickname, display name as, email, website, bio, role | user-edit.php | edit_user, wp_update_user | wp_users, wp_usermeta | done | users.yaml#edit-user | edit-user-and-profile.md |
| Profile (own record, every role) | profile.php | edit_user | wp_users, wp_usermeta | done | users.yaml#own-profile | edit-user-and-profile.md |
| "Display name publicly as" choices | user-edit.php | user-edit.php public_display | display_name | done | users.yaml#edit-user | edit-user-and-profile.md |
| Own email change without confirmation e-mail | profile.php | send_confirmation_on_profile_email | _new_email meta | done | users.yaml#own-profile | edit-user-and-profile.md, Q-A3 |
| Toolbar flag "Show Toolbar when viewing site" | user-edit.php | edit_user | show_admin_bar_front | done | users.yaml#own-profile | edit-user-and-profile.md |
| Admin colour scheme: default only, value kept | user-edit.php | edit_user | admin_color | done | users.yaml#add-user | edit-user-and-profile.md |
| Profile picture as initials | user-edit.php | get_avatar | | done | | edit-user-and-profile.md (Answers: no Gravatar) |
| Sessions: Log Out Everywhere Else / Log Out Everywhere | user-edit.php, profile.php | wp_ajax_destroy_sessions | session_tokens meta, our session table | partly | | sessions.md |
| Roles and capabilities read from wp_user_roles and wp_capabilities | | class-wp-user.php, class-wp-roles.php | wp_options, wp_usermeta | done | users-roles.yaml | roles-and-capabilities.md |
| Who may sign in to the admin (every role with `read`; no role refused) | wp-login.php | | wp_capabilities | partly | | roles-and-capabilities.md (access test) |
| Menus per role in the admin shell | wp-admin menu | menu.php caps | | done | | roles-and-capabilities.md |
| Posts/pages lists per role (others' private posts hidden) | edit.php | wp_edit_posts_query, WP_Query perm | wp_posts | partly | | roles-and-capabilities.md (access test) |
| Edit/trash/delete only what the role allows (authors own posts) | edit.php, post.php | map_meta_cap | wp_posts | done | users-roles.yaml#author-trash | roles-and-capabilities.md |
| Contributors submit for review (Publish -> pending) | post.php | _wp_translate_postdata | wp_posts.post_status | done | users-roles.yaml (named what-if until 01's save action) | roles-and-capabilities.md |
| Subscribers reach only Dashboard and Profile | wp-admin | caps | | partly | | roles-and-capabilities.md (access test) |
| Comments and media per role | edit-comments.php, upload.php | class-wp-comments-list-table.php:single_row, map_meta_cap | | partly | | roles-and-capabilities.md (applied by 03, 04) |
| Role change takes effect at once (sessions ended) | | | our session table | done | users.yaml#change-role | change-role.md |
| Send password reset (bulk, row, Edit User) | users.php, user-edit.php | retrieve_password | user_activation_key | postponed | | postponed-user-features.md (e-mails) |
| Password on Add User, Generate password, Set New Password | user-new.php, user-edit.php | wp_hash_password | user_pass | postponed | | postponed-user-features.md, FEEDBACK.md |
| Send User Notification | user-new.php | wp_send_new_user_notifications | | postponed | | postponed-user-features.md (e-mails) |
| Keyboard Shortcuts, Infinite Scrolling, Language | user-edit.php | edit_user | comment_shortcuts, infinite_scrolling, locale | postponed | | postponed-user-features.md, Q-A5 |
| Administration colour schemes (9) | user-edit.php | | admin_color | postponed | | Answers: default scheme only |
| Application Passwords | user-edit.php | class-wp-application-passwords.php | _application_passwords | won't | | user: Around the request left out |
| Desktop: users and user meta pages | desktop | | | done | | page/users.yaml, page/usermeta.yaml exist |
