# 10 Dashboard widgets: features

Extends chunk 01's minimal Dashboard (At a Glance, Quick Draft form). Site Health Status and
WordPress Events and News are out ("Around the request").

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Activity: Publishing Soon (next 5 scheduled posts) | /, Activity | dashboard.php:wp_dashboard_recent_posts (future, ASC) | read only | built | (display) | activity-widget.md |
| Activity: Recently Published (latest 5) with Today / Tomorrow / "Mar 5th" dates | /, Activity | wp_dashboard_recent_posts (publish, DESC) | read only | partly: titles always link to the editor (WordPress links the public post for people who can't edit it; the editor refuses them instead) | (display) | activity-widget.md |
| Activity: Recent Comments (5, approved and pending, any type but notes) with "From X on Post [Pending]" and excerpt | /, Activity | wp_dashboard_recent_comments, _wp_dashboard_recent_comments_row | read only | built | (display) | activity-widget.md |
| Comment moderation links: Approve / Unapprove, Reply (inline), Edit, Spam, Trash, View, with Undo | /, Activity | comment.php actions, wp_comment_reply, wp_comment_trashnotice | wp_comments (through chunk 04's actions) | built | (04's scenarios) | activity-widget.md |
| Comment views line: All (n) \| Mine (n) \| Pending (n) \| Approved (n) \| Spam (n) \| Trash (n) | /, Activity | WP_Comments_List_Table::views | read only | built | (display) | activity-widget.md |
| "No activity yet!" | /, Activity | wp_dashboard_site_activity | read only | built | (display) | activity-widget.md |
| Quick Draft: Your Recent Drafts (3 of the user's drafts, "View all drafts" when more) | /, Quick Draft | wp_dashboard_recent_drafts | read only | built | (display) | recent-drafts.md |
| Welcome panel with Dismiss, shown per `show_welcome_panel` | /, top | index.php, wp_welcome_panel, ajax update-welcome-panel | wp_usermeta `show_welcome_panel` | built | 10-dashboard.yaml#welcome | welcome-panel.md |
| Screen Options: show/hide At a Glance, Activity, Quick Draft, Welcome | /, Screen Options tab | class-wp-screen.php, ajax closed-postboxes | wp_usermeta `metaboxhidden_dashboard` (serialized) | built | 10-dashboard.yaml#hide | screen-options.md |
| Collapse / expand a widget | /, widget header | ajax closed-postboxes | wp_usermeta `closedpostboxes_dashboard` | built | 10-dashboard.yaml#collapse | screen-options.md |
| Move a widget up / down (and between columns by drag) | /, widget header arrows | ajax meta-box-order | wp_usermeta `meta-box-order_dashboard` | built | 10-dashboard.yaml#order | screen-options.md |
