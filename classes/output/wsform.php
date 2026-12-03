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
 * Base of the tabs that call a function over REST with a token: the setup checks and the form to call a function
 *
 * @package    tool_mockrequest
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
abstract class wsform implements renderable, templatable {
    /**
     * Returns the name of the tab.
     *
     * @return string
     */
    abstract protected function get_tab(): string;

    /**
     * Returns the result of each setup check.
     *
     * @return array list of results of webservice_setup::check()
     */
    abstract protected function get_checks(): array;

    /**
     * Returns the names of the functions that can be called.
     *
     * @return string[]
     */
    abstract protected function get_functions(): array;

    #[\Override]
    public function export_for_template(renderer_base $output): array {
        $checks = array_map(fn(array $check) => [
            'ok' => $check['status'] === webservice_setup::STATUS_OK,
            'problem' => $check['status'] === webservice_setup::STATUS_PROBLEM,
            'warning' => $check['status'] === webservice_setup::STATUS_WARNING,
        ] + $check, $this->get_checks());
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
            'actionurl' => (new moodle_url('/admin/tool/mockrequest/index.php', ['tab' => $this->get_tab()]))->out(false),
            'sesskey' => sesskey(),
            'functions' => array_map(fn(string $name) => ['name' => $name], $this->get_functions()),
            'functionurl' => (new moodle_url('/admin/tool/mockrequest/function.php'))->out(false),
        ];
    }
}
