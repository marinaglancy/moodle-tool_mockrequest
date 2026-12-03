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

namespace tool_mockrequest\output;

use core\output\renderable;
use core\output\renderer_base;
use core\output\templatable;
use moodle_url;
use tool_mockrequest\local\webservice_setup;

/**
 * The Web service tab: the setup checks, the token and the form to call a function
 *
 * @package    tool_mockrequest
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class webservice implements renderable, templatable {
    /**
     * Explains to a user who is not a site administrator how to get a token.
     *
     * @return string HTML
     */
    protected function get_token_help(): string {
        if (!isloggedin() || isguestuser()) {
            return get_string('tokenaskadmin', 'tool_mockrequest');
        }
        if (has_capability('moodle/webservice:createtoken', \context_system::instance())) {
            return get_string('tokensecuritykeys', 'tool_mockrequest', (new moodle_url('/user/managetoken.php'))->out());
        }
        return get_string('tokenaskcapability', 'tool_mockrequest');
    }

    #[\Override]
    public function export_for_template(renderer_base $output): array {
        global $DB;
        $checks = array_map(fn(array $check) => [
            'ok' => $check['status'] === webservice_setup::STATUS_OK,
            'problem' => $check['status'] === webservice_setup::STATUS_PROBLEM,
            'warning' => $check['status'] === webservice_setup::STATUS_WARNING,
        ] + $check, webservice_setup::get_checks());
        $problems = count(array_filter($checks, fn(array $check) => $check['problem']));
        $warnings = count(array_filter($checks, fn(array $check) => $check['warning']));

        return [
            'checks' => $checks,
            'allset' => !$problems && !$warnings,
            'problems' => $problems
                ? get_string($problems > 1 ? 'setupproblems' : 'setupproblem', 'tool_mockrequest', $problems)
                : null,
            'warnings' => $warnings
                ? get_string($warnings > 1 ? 'setupwarnings' : 'setupwarning', 'tool_mockrequest', $warnings)
                : null,
            'isadmin' => is_siteadmin(),
            'actionurl' => (new moodle_url('/admin/tool/mockrequest/index.php', ['tab' => 'webservice']))->out(false),
            'sesskey' => sesskey(),
            'serviceready' => webservice_setup::is_service_ready(),
            'createtokenurl' => (new moodle_url('/admin/tool/mockrequest/createtoken.php'))->out(false),
            'managetokensurl' => (new moodle_url('/admin/webservice/tokens.php'))->out(false),
            'tokenhelp' => $this->get_token_help(),
            'functions' => array_map(
                fn(string $name) => ['name' => $name],
                $DB->get_fieldset_sql('SELECT name FROM {external_functions} ORDER BY name')
            ),
            'functionurl' => (new moodle_url('/admin/tool/mockrequest/function.php'))->out(false),
        ];
    }
}
