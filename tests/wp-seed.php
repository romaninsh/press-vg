<?php
// Sample data for the reference WordPress, written through WordPress's own functions so the
// rows are exactly what WordPress writes. Run inside the `wordpress` service:
//   docker compose -p <project> -f composer.yaml exec -T wordpress php < tests/wp-seed.php
// Idempotent enough for a fresh install: skips if the marker option exists.

require '/var/www/html/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/taxonomy.php';

if ( get_option( 'press_seeded' ) ) { echo "already seeded\n"; exit; }

$users = [
	[ 'maria',  'Maria Lopez',   'editor' ],
	[ 'tom',    'Tom Becker',    'author' ],
	[ 'aisha',  'Aisha Khan',    'author' ],
	[ 'leo',    'Leo Novak',     'contributor' ],
	[ 'sam',    'Sam Reader',    'subscriber' ],
];
$uid = [ 'demo' => 1 ];
foreach ( $users as [ $login, $name, $role ] ) {
	$uid[ $login ] = wp_insert_user( [
		'user_login' => $login, 'user_pass' => 'demo', 'user_email' => "$login@example.com",
		'display_name' => $name, 'first_name' => explode( ' ', $name )[0],
		'last_name' => explode( ' ', $name )[1], 'role' => $role,
	] );
}

$cats = [];
foreach ( [ 'News', 'Travel', 'Food', 'Technology', 'Culture' ] as $c ) {
	$cats[ $c ] = wp_create_category( $c );
}
$cats['Recipes'] = wp_insert_category( [ 'cat_name' => 'Recipes', 'category_parent' => $cats['Food'],
	'category_description' => 'Things we cooked and liked.' ] );
$cats['Europe']  = wp_insert_category( [ 'cat_name' => 'Europe', 'category_parent' => $cats['Travel'] ] );

$lorem = [
	'The morning started slowly, with coffee and a long list of things that could wait.',
	'We tried three different approaches before one of them finally stuck.',
	'Nobody expected the small change to make such a big difference.',
	'Here is what we learned, in the order we learned it.',
	'If you only read one paragraph of this post, make it this one.',
	'There is a lot more to say, but that will have to wait for another day.',
];
function para( $lorem, $n ) {
	$out = '';
	for ( $i = 0; $i < $n; $i++ ) { $out .= '<p>' . $lorem[ ( $i * 7 + $n ) % count( $lorem ) ] . ' ' . $lorem[ ( $i + 2 ) % count( $lorem ) ] . "</p>\n"; }
	return $out;
}

$posts = [
	// title, author, categories, tags, status, days ago (negative = future), comments open
	[ 'A weekend in Lisbon',               'tom',   [ 'Travel', 'Europe' ], [ 'city break', 'photos' ], 'publish', 2 ],
	[ 'Our new office is open',            'maria', [ 'News' ],             [ 'team' ],                 'publish', 4 ],
	[ 'Sourdough for beginners',           'aisha', [ 'Food', 'Recipes' ],  [ 'baking', 'how-to' ],     'publish', 6 ],
	[ 'Why we moved to a static site',     'demo',  [ 'Technology' ],       [ 'web', 'performance' ],   'publish', 9 ],
	[ 'Five museums worth the queue',      'tom',   [ 'Culture', 'Travel' ],[ 'museums', 'city break' ],'publish', 12 ],
	[ 'Quarterly update',                  'maria', [ 'News' ],             [ 'team', 'numbers' ],      'publish', 15 ],
	[ 'The best tomato soup',              'aisha', [ 'Recipes' ],          [ 'soup', 'how-to' ],       'publish', 19 ],
	[ 'Keyboard shortcuts we use daily',   'demo',  [ 'Technology' ],       [ 'productivity' ],         'publish', 23 ],
	[ 'Night trains across Europe',        'tom',   [ 'Europe' ],           [ 'trains' ],               'publish', 31 ],
	[ 'A short history of the bicycle',    'leo',   [ 'Culture' ],          [ 'history' ],              'publish', 38 ],
	[ 'Hiring: front-end developer',       'maria', [ 'News' ],             [ 'jobs', 'team' ],         'publish', 45 ],
	[ 'Street food in Porto',              'tom',   [ 'Food', 'Europe' ],   [ 'street food', 'photos' ],'publish', 52 ],
	[ 'Backups you will thank yourself for','demo', [ 'Technology' ],       [ 'how-to', 'web' ],        'publish', 64 ],
	[ 'Reading list for the winter',       'aisha', [ 'Culture' ],          [ 'books' ],                'publish', 77 ],
	[ 'Fermenting at home',                'aisha', [ 'Recipes' ],          [ 'how-to' ],               'publish', 95 ],
	[ 'What we got wrong last year',       'maria', [ 'News' ],             [ 'numbers' ],              'publish', 130 ],
	[ 'Members-only: the roadmap',         'demo',  [ 'News' ],             [ 'team' ],                 'private', 10 ],
	[ 'Draft: a guide to coffee',          'aisha', [ 'Food' ],             [],                         'draft',   1 ],
	[ 'Draft: conference notes',           'demo',  [ 'Technology' ],       [ 'web' ],                  'draft',   3 ],
	[ 'My first post (needs review)',      'leo',   [ 'Culture' ],          [ 'history' ],              'pending', 1 ],
	[ 'Coming soon: spring timetable',     'tom',   [ 'Travel' ],           [ 'trains' ],               'future', -5 ],
	[ 'An old idea we dropped',            'demo',  [ 'Technology' ],       [],                         'trash',   40 ],
];
$ids = [];
foreach ( $posts as $i => [ $title, $author, $pcats, $tags, $status, $ago ] ) {
	$date = gmdate( 'Y-m-d H:i:s', time() - $ago * DAY_IN_SECONDS - ( $i * 3571 ) % 36000 );
	$id = wp_insert_post( [
		'post_title' => $title, 'post_content' => para( $lorem, 3 + $i % 4 ),
		'post_excerpt' => $i % 3 === 0 ? 'A short summary of “' . $title . '”.' : '',
		'post_status' => $status === 'trash' ? 'publish' : $status,
		'post_author' => $uid[ $author ], 'post_date' => get_date_from_gmt( $date ), 'post_date_gmt' => $date,
		'post_category' => array_map( fn( $c ) => $cats[ $c ], $pcats ), 'tags_input' => $tags,
	] );
	if ( $status === 'trash' ) { wp_trash_post( $id ); }
	$ids[ $title ] = $id;
}
stick_post( $ids['Our new office is open'] );
wp_insert_post( [ 'post_title' => 'Password protected notes', 'post_content' => para( $lorem, 2 ),
	'post_status' => 'publish', 'post_password' => 'demo', 'post_author' => 1, 'post_category' => [ $cats['News'] ] ] );

// Pages, with a hierarchy and menu order.
$about = wp_insert_post( [ 'post_type' => 'page', 'post_title' => 'About', 'post_content' => para( $lorem, 3 ), 'post_status' => 'publish', 'menu_order' => 1 ] );
wp_insert_post( [ 'post_type' => 'page', 'post_title' => 'Our team', 'post_parent' => $about, 'post_content' => para( $lorem, 2 ), 'post_status' => 'publish' ] );
wp_insert_post( [ 'post_type' => 'page', 'post_title' => 'History', 'post_parent' => $about, 'post_content' => para( $lorem, 2 ), 'post_status' => 'publish' ] );
wp_insert_post( [ 'post_type' => 'page', 'post_title' => 'Contact', 'post_content' => para( $lorem, 1 ), 'post_status' => 'publish', 'menu_order' => 3 ] );
wp_insert_post( [ 'post_type' => 'page', 'post_title' => 'Careers (draft)', 'post_content' => para( $lorem, 1 ), 'post_status' => 'draft' ] );

// Comments: approved, pending, spam, replies, from visitors and users.
$visitors = [ [ 'Jane Doe', 'jane@example.org' ], [ 'Pierre M.', 'pierre@example.net' ], [ 'Kenji', 'kenji@example.jp' ] ];
$n = 0;
foreach ( array_slice( $ids, 0, 10, true ) as $title => $pid ) {
	for ( $k = 0; $k < 1 + $n % 3; $k++, $n++ ) {
		[ $name, $email ] = $visitors[ $n % 3 ];
		$cid = wp_insert_comment( [
			'comment_post_ID' => $pid, 'comment_author' => $name, 'comment_author_email' => $email,
			'comment_content' => [ 'Great post, thanks!', 'I tried this and it worked.', 'Could you write more about this?', 'Not sure I agree, but interesting.' ][ $n % 4 ],
			'comment_approved' => [ 1, 1, 1, 0, 1, 'spam' ][ $n % 6 ],
			'comment_date' => current_time( 'mysql' ), 'comment_date_gmt' => current_time( 'mysql', 1 ),
		] );
		if ( $k === 0 && $n % 2 === 0 ) {
			$u = get_userdata( 1 );
			wp_insert_comment( [ 'comment_post_ID' => $pid, 'comment_parent' => $cid, 'user_id' => 1,
				'comment_author' => $u->display_name, 'comment_author_email' => $u->user_email,
				'comment_content' => 'Thank you, glad it helped.', 'comment_approved' => 1 ] );
		}
	}
}

update_option( 'press_seeded', 1 );
echo "seeded\n";
