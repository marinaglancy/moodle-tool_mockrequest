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
 * Strings for component 'tool_mockrequest', language 'en'
 *
 * @package    tool_mockrequest
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['actionallow'] = 'Allow';
$string['actioncreateservice'] = 'Create service';
$string['actionenable'] = 'Enable';
$string['actionupdateservice'] = 'Update service';
$string['addplaceholder'] = 'Add placeholder';
$string['askadmin'] = 'Ask an administrator';
$string['body'] = 'Request body';
$string['bodyhintjson'] = 'You can use JSON5 (single quotes, unquoted keys, trailing commas, comments). The body is converted to JSON in the request.';
$string['bodyhintpost'] = 'The body is sent as it is, as application/x-www-form-urlencoded.';
$string['callfunction'] = 'Call a function';
$string['checkmobiledisabled'] = 'Web services for mobile devices are not enabled';
$string['checkmobileenabled'] = 'Web services for mobile devices are enabled';
$string['checkrestdisabled'] = 'The REST protocol is disabled';
$string['checkrestenabled'] = 'The REST protocol is enabled';
$string['checkrestusemissing'] = 'The {$a} role does not have <code>webservice/rest:use</code>, so only users with another role that has it can use tokens';
$string['checkrestuseok'] = 'The {$a} role has <code>webservice/rest:use</code>';
$string['checkservicedisabled'] = 'The service <strong>{$a}</strong> is disabled or restricted to authorised users';
$string['checkservicefunctions'] = 'The service <strong>{$a->name}</strong> does not include {$a->count} functions';
$string['checkservicemissing'] = 'The service <strong>{$a}</strong> with all functions does not exist';
$string['checkserviceok'] = 'The service <strong>{$a}</strong> includes all functions';
$string['checkwsdisabled'] = 'Web services are disabled';
$string['checkwsenabled'] = 'Web services are enabled';
$string['copywithplaceholders'] = 'Copy with placeholders';
$string['copywithvalues'] = 'Copy with values';
$string['createtoken'] = 'Create token';
$string['createtokenfor'] = 'Create a token for';
$string['debuggingrequired'] = 'This page is only available when developer debugging is enabled.';
$string['documentation'] = 'Documentation';
$string['errorcurl'] = 'The command does not contain any parameters.';
$string['errorjson'] = 'The request body is not valid JSON5.';
$string['errornouser'] = 'Select a user to create a token for.';
$string['errorparams'] = 'The parameters must be a JSON5 object.';
$string['errorurl'] = 'The URL must start with "/".';
$string['function'] = 'Function';
$string['functionnotfound'] = 'The function {$a} does not exist.';
$string['gettoken'] = 'Get token';
$string['gettokenas'] = 'Get a token as';
$string['htmlpreview'] = 'HTML preview (scripts do not run)';
$string['importcurl'] = 'Import a curl command';
$string['intro'] = 'Sends requests from the current user\'s session with the specified parameters. Use it for security testing, for example of IDOR (insecure direct object reference) vulnerabilities.';
$string['invalidjson'] = 'Invalid JSON5:';
$string['managetokens'] = 'Manage tokens';
$string['method'] = 'Request method';
$string['missingplaceholders'] = 'Are you missing {$a}?';
$string['mobileintro'] = 'Calls functions of the mobile app service over REST with a token from <code>login/token.php</code>, without the session cookie, the way the mobile app does.';
$string['parameters'] = 'Parameters';
$string['parametersformat'] = 'Parameters format';
$string['paramshintjson5'] = 'You can use JSON5. The object is flattened into name[0][key]=value parameters.';
$string['paramshintplain'] = 'One name=value per line, or joined with &, encoded as for curl -d.';
$string['placeholdername'] = 'Placeholder';
$string['placeholders'] = 'Placeholders';
$string['placeholdershint'] = 'Each placeholder is replaced with its value in the URL and in the request body before the request is sent.';
$string['placeholdershintwebservice'] = 'Each placeholder is replaced with its value in the function and the parameters before the request is sent.';
$string['placeholdervalue'] = 'Value';
$string['pluginname'] = 'Mock request';
$string['privacy:metadata'] = 'The Mock request plugin does not store any personal data.';
$string['removeplaceholder'] = 'Remove placeholder';
$string['request'] = 'Request';
$string['resetform'] = 'Reset form';
$string['response'] = 'Response';
$string['send'] = 'Send request';
$string['setup'] = 'Setup';
$string['setupallset'] = 'All set';
$string['setupproblem'] = '1 problem';
$string['setupproblems'] = '{$a} problems';
$string['setupwarning'] = '1 warning';
$string['setupwarnings'] = '{$a} warnings';
$string['tabmobile'] = 'MobileApp WS';
$string['tabsession'] = 'Session';
$string['tabwebservice'] = 'Web service';
$string['tokenaskadmin'] = 'Ask an administrator to create a token for you.';
$string['tokenaskcapability'] = 'To create your own tokens, ask an administrator to add the capability <code>moodle/webservice:createtoken</code> to your role, or to create a token for you.';
$string['tokencreated'] = 'Created a token for {$a->user}: <code>{$a->token}</code>. It is now the value of &lt;TOKEN&gt;.';
$string['tokenneedsservice'] = 'Fix the service above to create tokens.';
$string['tokenreceived'] = 'Received a token for {$a->user}: <code>{$a->token}</code>. It is now the value of &lt;TOKEN&gt;.';
$string['tokensecuritykeys'] = 'You can create your own tokens in <a href="{$a}">Security keys</a>, or ask an administrator to create one for you.';
$string['url'] = 'Local URL';
$string['webserviceintro'] = 'Calls web service functions over REST with a token, without the session cookie, the way an external system would.';
