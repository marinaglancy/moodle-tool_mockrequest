<?php
// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * Documentation of one web service function
 *
 * Available to anyone, including users who are not logged in, but only when developer debugging is on.
 *
 * @package    tool_mockrequest
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

use core_external\external_api;

require(__DIR__ . '/../../../config.php'); // phpcs:ignore moodle.Files.RequireLogin.Missing

$name = required_param('name', PARAM_ALPHANUMEXT);

$PAGE->set_url(new moodle_url('/admin/tool/mockrequest/function.php', ['name' => $name]));
$PAGE->set_context(context_system::instance());
$PAGE->set_pagelayout('report');
$PAGE->set_secondary_navigation(false);

if (empty($CFG->debugdeveloper)) {
    throw new moodle_exception('debuggingrequired', 'tool_mockrequest');
}

$PAGE->set_title($name);
$PAGE->set_heading(get_string('pluginname', 'tool_mockrequest'));

$function = external_api::external_function_info($name, IGNORE_MISSING);

echo $OUTPUT->header();
if ($function) {
    $renderer = $PAGE->get_renderer('core', 'webservice');
    echo $renderer->documentation_html([$function->name => $function], true, ['rest' => true], [], $PAGE->url);
} else {
    echo $OUTPUT->notification(get_string('functionnotfound', 'tool_mockrequest', s($name)));
}
echo $OUTPUT->footer();
