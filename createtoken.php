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
 * Creates a token of the Mock request service for a user, called from the Web service tab with AJAX
 *
 * Only for site administrators, and only when developer debugging is on.
 *
 * Returns JSON: {token, message} on success, {error} otherwise.
 *
 * @package    tool_mockrequest
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

use tool_mockrequest\local\webservice_setup;

define('AJAX_SCRIPT', true);

require(__DIR__ . '/../../../config.php'); // phpcs:ignore moodle.Files.RequireLogin.Missing

$PAGE->set_context(context_system::instance());

if (empty($CFG->debugdeveloper)) {
    throw new moodle_exception('debuggingrequired', 'tool_mockrequest');
}
require_sesskey();
$userid = optional_param('userid', 0, PARAM_INT);

echo $OUTPUT->header();
try {
    $token = webservice_setup::create_token($userid);
    echo json_encode([
        'token' => $token,
        'message' => get_string('tokencreated', 'tool_mockrequest', [
            'user' => s(fullname(core_user::get_user($userid))),
            'token' => s($token),
        ]),
    ]);
} catch (moodle_exception $e) {
    echo json_encode(['error' => $e->getMessage()]);
}
