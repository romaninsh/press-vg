<?php
// One-time generator (build time, never at run time): Twenty Twenty-Five's eight full style
// variations as WordPress stores them in the user's wp_global_styles post, plus "Default".
// Runs inside the reference WordPress container:
//   docker compose -p <project> -f composer.yaml exec -T wordpress php < tests/tt5-style-variations.php > tests/tt5-style-variations.sql
//   docker compose -p <project> -f composer.yaml exec -T wordpress php -- ts < tests/tt5-style-variations.php > web/site/src/styles/variations.ts
// The SQL goes into the local SQLite table style_variation (ingress.sh). The theme's style data
// is GPL (Twenty Twenty-Five); see NOTICE.
// Spec: agents/chunks/11-appearance/notes/style-variations.md.

require '/var/www/html/wp-load.php';
wp_set_current_user(1);

$mode = $argv[1] ?? 'sql';
$stylesheet = get_stylesheet();

$res = rest_do_request(new WP_REST_Request('GET', "/wp/v2/global-styles/themes/$stylesheet/variations"));
$variations = rest_get_server()->response_to_data($res, false);
if (!is_array($variations)) { fwrite(STDERR, "no variations\n"); exit(1); }

// Top-level styles/*.json files, in file order: their titles name the full variations.
$files = glob(get_stylesheet_directory() . '/styles/*.json');
sort($files);

$theme = WP_Theme_JSON_Resolver::get_theme_data([], ['with_supports' => false]);
$theme_settings = $theme->get_settings();
$theme_raw = $theme->get_raw_data();
$theme_styles = $theme_raw['styles'] ?? [];

function by_slug($list) {
    $out = [];
    foreach ((array) $list as $p) { if (isset($p['slug'])) { $out[$p['slug']] = $p; } }
    return $out;
}

function font_slug($value) {
    if (!is_string($value)) return null;
    if (preg_match('/^var:preset\|font-family\|([a-z0-9-]+)$/', $value, $m)) return $m[1];
    if (preg_match('/^var\(--wp--preset--font-family--([a-z0-9-]+)\)$/', $value, $m)) return $m[1];
    return null;
}

function color_slug($value) {
    if (!is_string($value)) return null;
    if (preg_match('/^var:preset\|color\|([a-z0-9-]+)$/', $value, $m)) return $m[1];
    if (preg_match('/^var\(--wp--preset--color--([a-z0-9-]+)\)$/', $value, $m)) return $m[1];
    return null;
}

// Preview data of one variation (settings/styles as the REST route gives them) over the theme.
function preview($v_settings, $v_styles, $theme_settings, $theme_styles) {
    $palette = by_slug($theme_settings['color']['palette']['theme'] ?? []);
    foreach (by_slug($v_settings['color']['palette']['theme'] ?? []) as $slug => $p) { $palette[$slug] = $p; }
    $fonts = by_slug($v_settings['typography']['fontFamilies']['theme'] ?? ($theme_settings['typography']['fontFamilies']['theme'] ?? []));
    $body = font_slug($v_styles['typography']['fontFamily'] ?? null) ?? font_slug($theme_styles['typography']['fontFamily'] ?? null);
    $heading = font_slug($v_styles['elements']['heading']['typography']['fontFamily'] ?? null)
        ?? font_slug($theme_styles['elements']['heading']['typography']['fontFamily'] ?? null) ?? $body;
    $text = color_slug($v_styles['color']['text'] ?? null) ?? color_slug($theme_styles['color']['text'] ?? null);
    $background = color_slug($v_styles['color']['background'] ?? null) ?? color_slug($theme_styles['color']['background'] ?? null);
    $colors = [];
    foreach (['base', 'contrast', 'accent-1', 'accent-2', 'accent-3', 'accent-4', 'accent-5', 'accent-6'] as $s) {
        $colors[$s] = $palette[$s]['color'] ?? '';
    }
    return [
        'colors' => $colors,
        'text' => $text, 'background' => $background,
        'body' => $body ? ['name' => $fonts[$body]['name'] ?? $body, 'family' => $fonts[$body]['fontFamily'] ?? ''] : null,
        'heading' => $heading ? ['name' => $fonts[$heading]['name'] ?? $heading, 'family' => $fonts[$heading]['fontFamily'] ?? ''] : null,
    ];
}

$rows = [];
$rows[] = [
    'slug' => 'default', 'title' => 'Default', 'sort' => 0,
    'content' => '{"styles":[],"settings":[],"isGlobalStylesUserThemeJSON":true,"version":3}',
    'preview' => preview([], [], $theme_settings, $theme_styles),
];
$sort = 1;
foreach ($files as $f) {
    $j = json_decode(file_get_contents($f), true);
    $title = $j['title'] ?? '';
    $found = null;
    foreach ($variations as $v) { if (($v['title'] ?? '') === $title) { $found = $v; break; } }
    if (!$found) { fwrite(STDERR, "no REST variation for $title\n"); continue; }
    $styles = $found['styles'] ?? [];
    $settings = $found['settings'] ?? [];
    $content = wp_json_encode(
        ['styles' => $styles, 'settings' => $settings, 'isGlobalStylesUserThemeJSON' => true, 'version' => 3],
        JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP
    );
    $rows[] = [
        'slug' => preg_replace('/^\d+-/', '', basename($f, '.json')), 'title' => $title, 'sort' => $sort++,
        'content' => $content, 'preview' => preview($settings, $styles, $theme_settings, $theme_styles),
    ];
}

if ($mode === 'ts') {
    $out = [];
    foreach ($rows as $r) {
        $p = $r['preview'];
        $out[$r['slug']] = [
            'title' => $r['title'], 'colors' => $p['colors'], 'text' => $p['text'], 'background' => $p['background'],
            'body' => $p['body'], 'heading' => $p['heading'],
        ];
    }
    echo "// Generated by tests/tt5-style-variations.php from Twenty Twenty-Five (GPL, see NOTICE).\n";
    echo "// Do not edit by hand. Spec: agents/chunks/11-appearance/notes/style-variations.md.\n";
    echo "export interface VariationLook {\n  title: string;\n  colors: Record<string, string>;\n  text: string | null;\n  background: string | null;\n  body: { name: string; family: string } | null;\n  heading: { name: string; family: string } | null;\n}\n\n";
    echo "export const VARIATIONS: Record<string, VariationLook> = " . json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . ";\n";
    exit(0);
}

$q = function ($s) { return "'" . str_replace("'", "''", (string) $s) . "'"; };
echo "-- Generated by tests/tt5-style-variations.php from Twenty Twenty-Five (GPL, see NOTICE).\n";
echo "-- The exact post_content WordPress stores for each style. Do not edit by hand.\n";
echo "DELETE FROM style_variation;\n";
foreach ($rows as $r) {
    $p = $r['preview'];
    $colors = implode(',', array_values($p['colors']));
    printf("INSERT INTO style_variation (slug, title, sort, colors, heading_font, body_font, content) VALUES (%s, %s, %d, %s, %s, %s, %s);\n",
        $q($r['slug']), $q($r['title']), $r['sort'], $q($colors),
        $q($p['heading']['name'] ?? ''), $q($p['body']['name'] ?? ''), $q($r['content']));
}
