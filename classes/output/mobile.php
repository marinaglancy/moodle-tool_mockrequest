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
 * The MobileApp WS tab: the setup checks, the token request with username and password and the form to call a function
 *
 * @package    tool_mockrequest
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class mobile extends wsform {
    #[\Override]
    protected function get_tab(): string {
        return 'mobile';
    }

    #[\Override]
    protected function get_checks(): array {
        return webservice_setup::get_mobile_checks();
    }

    #[\Override]
    protected function get_functions(): array {
        return webservice_setup::get_mobile_functions();
    }

    #[\Override]
    public function export_for_template(renderer_base $output): array {
        return parent::export_for_template($output) + [
            'tokenurl' => (new moodle_url('/login/token.php'))->out(false),
            'service' => MOODLE_OFFICIAL_MOBILE_SERVICE,
        ];
    }
}
