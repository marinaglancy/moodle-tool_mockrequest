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

use core\output\renderer_base;
use moodle_url;
use tool_mockrequest\local\webservice_setup;

/**
 * The Web service tab: the setup checks, the token and the form to call a function
 *
 * @package    tool_mockrequest
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class webservice extends wsform {
    #[\Override]
    protected function get_tab(): string {
        return 'webservice';
    }

    #[\Override]
    protected function get_checks(): array {
        return webservice_setup::get_checks();
    }

    #[\Override]
    protected function get_functions(): array {
        global $DB;
        return $DB->get_fieldset_sql('SELECT name FROM {external_functions} ORDER BY name');
    }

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
        return parent::export_for_template($output) + [
            'serviceready' => webservice_setup::is_service_ready(),
            'createtokenurl' => (new moodle_url('/admin/tool/mockrequest/createtoken.php'))->out(false),
            'managetokensurl' => (new moodle_url('/admin/webservice/tokens.php'))->out(false),
            'tokenhelp' => $this->get_token_help(),
        ];
    }
}
