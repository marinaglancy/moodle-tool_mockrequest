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

namespace tool_mockrequest\local;

use core_admin\setting\setting\enablemobileservice;
use core_external\util;
use moodle_exception;
use stdClass;

/**
 * Checks that web services can be called with a token, and fixes the setup for administrators
 *
 * @package    tool_mockrequest
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class webservice_setup {
    /** @var string short name of the service with all functions */
    public const SERVICE = 'tool_mockrequest';

    /** @var string capability that allows to use the REST protocol */
    protected const RESTCAPABILITY = 'webservice/rest:use';

    /** @var string check result: everything is fine */
    public const STATUS_OK = 'ok';

    /** @var string check result: web service calls fail */
    public const STATUS_PROBLEM = 'problem';

    /** @var string check result: web service calls may fail for some users */
    public const STATUS_WARNING = 'warning';

    /**
     * Returns the service with all functions.
     *
     * @return stdClass|null
     */
    public static function get_service(): ?stdClass {
        global $DB;
        return $DB->get_record('external_services', ['shortname' => self::SERVICE]) ?: null;
    }

    /**
     * Returns the names of the functions that are not in the service.
     *
     * @param int $serviceid
     * @return string[]
     */
    protected static function get_missing_functions(int $serviceid): array {
        global $DB;
        return $DB->get_fieldset_sql(
            "SELECT f.name
               FROM {external_functions} f
          LEFT JOIN {external_services_functions} sf ON sf.functionname = f.name AND sf.externalserviceid = :serviceid
              WHERE sf.id IS NULL
           ORDER BY f.name",
            ['serviceid' => $serviceid]
        );
    }

    /**
     * Whether the service exists, is enabled, is available to all users and has all functions.
     *
     * @return bool
     */
    public static function is_service_ready(): bool {
        $service = self::get_service();
        return $service && $service->enabled && !$service->restrictedusers && !self::get_missing_functions($service->id);
    }

    /**
     * Whether the default role of all users allows to use the REST protocol.
     *
     * @return bool
     */
    protected static function is_rest_allowed(): bool {
        global $CFG, $DB;
        return $DB->record_exists('role_capabilities', [
            'roleid' => $CFG->defaultuserroleid,
            'contextid' => SYSCONTEXTID,
            'capability' => self::RESTCAPABILITY,
            'permission' => CAP_ALLOW,
        ]);
    }

    /**
     * Returns the result of a check.
     *
     * @param bool $ok
     * @param string $message HTML
     * @param string $action action that fixes it
     * @param string $actionlabel string identifier of the label of the action
     * @param string $failstatus status when the check fails
     * @return array ['status' => STATUS_*, 'message' => HTML, 'action' => action that fixes it or null,
     *     'actionlabel' => label of the action or null]
     */
    protected static function check(
        bool $ok,
        string $message,
        string $action,
        string $actionlabel,
        string $failstatus = self::STATUS_PROBLEM
    ): array {
        return [
            'status' => $ok ? self::STATUS_OK : $failstatus,
            'message' => $message,
            'action' => $ok ? null : $action,
            'actionlabel' => $ok ? null : get_string($actionlabel, 'tool_mockrequest'),
        ];
    }

    /**
     * Whether the REST protocol is enabled.
     *
     * @return bool
     */
    protected static function is_rest_enabled(): bool {
        return array_key_exists('rest', \core\plugininfo\webservice::get_enabled_plugins());
    }

    /**
     * Returns the result of each check of the Web service tab.
     *
     * @return array list of results of check()
     */
    public static function get_checks(): array {
        global $CFG, $DB;
        $str = fn(string $identifier, $a = null) => get_string($identifier, 'tool_mockrequest', $a);
        $checks = [];

        $enabled = !empty($CFG->enablewebservices);
        $checks[] = self::check(
            $enabled,
            $str($enabled ? 'checkwsenabled' : 'checkwsdisabled'),
            'enablewebservices',
            'actionenable'
        );

        $enabled = self::is_rest_enabled();
        $checks[] = self::check($enabled, $str($enabled ? 'checkrestenabled' : 'checkrestdisabled'), 'enablerest', 'actionenable');

        $service = self::get_service();
        $name = s(get_string('pluginname', 'tool_mockrequest'));
        if (!$service) {
            $checks[] = self::check(false, $str('checkservicemissing', $name), 'updateservice', 'actioncreateservice');
        } else if (!$service->enabled || $service->restrictedusers) {
            $checks[] = self::check(false, $str('checkservicedisabled', s($service->name)), 'updateservice', 'actionupdateservice');
        } else {
            $missing = count(self::get_missing_functions($service->id));
            $message = $missing
                ? $str('checkservicefunctions', (object)['name' => s($service->name), 'count' => $missing])
                : $str('checkserviceok', s($service->name));
            $checks[] = self::check(!$missing, $message, 'updateservice', 'actionupdateservice');
        }

        $role = $DB->get_record('role', ['id' => $CFG->defaultuserroleid]);
        $rolename = $role ? role_get_name($role, \context_system::instance(), ROLENAME_ORIGINAL) : '';
        $allowed = self::is_rest_allowed();
        $checks[] = self::check(
            $allowed,
            $str($allowed ? 'checkrestuseok' : 'checkrestusemissing', s($rolename)),
            'allowrest',
            'actionallow',
            self::STATUS_WARNING
        );

        return $checks;
    }

    /**
     * Returns the result of each check of the MobileApp WS tab.
     *
     * Web services for mobile devices are enabled when the core setting says so, and also the REST protocol is enabled.
     *
     * @return array list of results of check()
     */
    public static function get_mobile_checks(): array {
        $enabled = (bool)self::get_mobile_setting()->get_setting() && self::is_rest_enabled();
        $message = get_string($enabled ? 'checkmobileenabled' : 'checkmobiledisabled', 'tool_mockrequest');
        return [self::check($enabled, $message, 'enablemobile', 'actionenable')];
    }

    /**
     * Returns the core setting that enables web services for mobile devices.
     *
     * @return enablemobileservice
     */
    protected static function get_mobile_setting(): enablemobileservice {
        return new enablemobileservice('enablemobilewebservice', '', '', 0);
    }

    /**
     * Returns the names of the functions in the mobile app service.
     *
     * @return string[]
     */
    public static function get_mobile_functions(): array {
        global $DB;
        return $DB->get_fieldset_sql(
            "SELECT f.name
               FROM {external_functions} f
               JOIN {external_services_functions} sf ON sf.functionname = f.name
               JOIN {external_services} s ON s.id = sf.externalserviceid
              WHERE s.shortname = :shortname
           ORDER BY f.name",
            ['shortname' => MOODLE_OFFICIAL_MOBILE_SERVICE]
        );
    }

    /**
     * Makes sure that the current user is a site administrator.
     */
    protected static function require_admin(): void {
        if (!is_siteadmin()) {
            throw new \required_capability_exception(\context_system::instance(), 'moodle/site:config', 'nopermissions', '');
        }
    }

    /**
     * Fixes the setup.
     *
     * Only for site administrators.
     *
     * @param string $action one of the actions from get_checks()
     */
    public static function perform(string $action): void {
        global $CFG;
        self::require_admin();
        switch ($action) {
            case 'enablewebservices':
                add_to_config_log('enablewebservices', $CFG->enablewebservices ?? '', '1', 'core');
                set_config('enablewebservices', 1);
                return;
            case 'enablerest':
                \core\plugininfo\webservice::enable_plugin('rest', 1);
                return;
            case 'updateservice':
                self::update_service();
                return;
            case 'allowrest':
                assign_capability(self::RESTCAPABILITY, CAP_ALLOW, $CFG->defaultuserroleid, \context_system::instance()->id, true);
                return;
            case 'enablemobile':
                // Does what saving the core setting does: also enables web services, REST and the capability.
                self::get_mobile_setting()->write_setting('1');
                return;
        }
        throw new \coding_exception('Unknown action ' . $action);
    }

    /**
     * Creates the service, or makes sure that it is enabled, available to all users and has all functions.
     */
    protected static function update_service(): void {
        global $DB;
        $service = self::get_service();
        if (!$service) {
            $service = (object)[
                'name' => get_string('pluginname', 'tool_mockrequest'),
                'shortname' => self::SERVICE,
                'enabled' => 1,
                'restrictedusers' => 0,
                'requiredcapability' => '',
                'downloadfiles' => 1,
                'uploadfiles' => 1,
                'timecreated' => time(),
            ];
            $service->id = $DB->insert_record('external_services', $service);
            $event = \core\event\webservice_service_created::create(['objectid' => $service->id]);
        } else {
            $DB->update_record('external_services', (object)[
                'id' => $service->id,
                'enabled' => 1,
                'restrictedusers' => 0,
                'timemodified' => time(),
            ]);
            $event = \core\event\webservice_service_updated::create(['objectid' => $service->id]);
        }
        $DB->insert_records('external_services_functions', array_map(
            fn(string $name) => ['externalserviceid' => $service->id, 'functionname' => $name],
            self::get_missing_functions($service->id)
        ));
        $event->trigger();
    }

    /**
     * Creates a permanent token for the service.
     *
     * Only for site administrators.
     *
     * @param int $userid
     * @return string
     */
    public static function create_token(int $userid): string {
        global $SESSION;
        self::require_admin();
        if (!$userid) {
            throw new moodle_exception('errornouser', 'tool_mockrequest');
        }
        if (!self::is_service_ready()) {
            throw new moodle_exception('tokenneedsservice', 'tool_mockrequest');
        }
        $user = \core_user::get_user($userid, '*', MUST_EXIST);
        \core_user::require_active_user($user, true, true);
        $token = util::generate_token(
            EXTERNAL_TOKEN_PERMANENT,
            self::get_service(),
            $user->id,
            \context_system::instance(),
            0,
            '',
            get_string('pluginname', 'tool_mockrequest')
        );
        // The token is shown on this page, it does not need to be shown again on the token management page.
        unset($SESSION->webservicenewlycreatedtoken);
        return $token;
    }
}
