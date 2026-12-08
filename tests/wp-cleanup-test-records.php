<?php
// Removes the records the analysts and implementers created while studying and checking
// features ("Test 0N: …", "Live test…"), through WordPress's own functions so every related row
// (meta, term links, counts, comments, files) goes the way WordPress removes it.
//   docker compose -p <project> -f composer.yaml exec -T wordpress php < tests/wp-cleanup-test-records.php

require '/var/www/html/wp-load.php';
wp_set_current_user( 1 );
global $wpdb;

// Posts, pages and attachments (revisions and comments go with their parent).
$ids = $wpdb->get_col( "SELECT ID FROM {$wpdb->posts}
	WHERE post_type IN ('post','page','attachment')
	AND (post_title LIKE 'Test 0%' OR post_title LIKE 'Test 1%' OR post_title LIKE 'Live test%')" );
foreach ( $ids as $id ) {
	$type = get_post_type( $id );
	$ok = $type === 'attachment' ? wp_delete_attachment( $id, true ) : wp_delete_post( $id, true );
	echo ( $ok ? 'deleted' : 'FAILED' ) . " $type $id\n";
}

// Test comments left on real posts.
$cids = $wpdb->get_col( "SELECT comment_ID FROM {$wpdb->comments}
	WHERE comment_author LIKE 'Test 0%' OR comment_content LIKE 'Test 0%'" );
foreach ( $cids as $cid ) { echo ( wp_delete_comment( $cid, true ) ? 'deleted' : 'FAILED' ) . " comment $cid\n"; }

// Test categories and tags.
foreach ( [ 'category', 'post_tag' ] as $tax ) {
	foreach ( get_terms( [ 'taxonomy' => $tax, 'hide_empty' => false ] ) as $t ) {
		if ( str_starts_with( $t->name, 'Test' ) ) {
			echo ( wp_delete_term( $t->term_id, $tax ) === true ? 'deleted' : 'FAILED' ) . " $tax {$t->term_id}\n";
		}
	}
}

// The header menu: drop the "Test 09 link" item, keep everything else as it is.
foreach ( get_posts( [ 'post_type' => 'wp_navigation', 'post_status' => 'any', 'numberposts' => -1 ] ) as $nav ) {
	if ( strpos( $nav->post_content, 'Test 09' ) === false ) { continue; }
	$blocks = array_values( array_filter( parse_blocks( $nav->post_content ), function ( $b ) {
		return ! ( $b['blockName'] === 'core/navigation-link' && ( $b['attrs']['label'] ?? '' ) === 'Test 09 link' );
	} ) );
	$content = trim( implode( "\n\n", array_map( 'serialize_block', array_filter( $blocks, fn( $b ) => $b['blockName'] !== null ) ) ) );
	wp_update_post( [ 'ID' => $nav->ID, 'post_content' => wp_slash( $content ) ] );
	echo "navigation {$nav->ID}: " . $content . "\n";
}
echo "done\n";
